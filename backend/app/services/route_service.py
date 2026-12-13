import asyncio
import math
from typing import Any, Dict, List, Tuple
import httpx

OSRM_BASE_URL = "https://router.project-osrm.org"

# Pemetaan mode transportasi agar sesuai dengan profil OSRM
MODE_MAPPING = {
    "driving": "driving",
    "cycling": "cycling",
    "walking": "walking",
}


def _haversine_distance_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Fallback jarak garis lurus (meter) jika server OSRM timeout/limit."""
    R = 6371000  # Radius bumi dalam meter
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)

    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _estimate_fallback_duration(distance_meters: float, mode: str = "driving") -> float:
    """Estimasi durasi (detik) berbasis kecepatan rata-rata jika OSRM gagal."""
    speeds_mps = {
        "driving": 8.33,  # ~30 km/jam (rata-rata dalam kota)
        "cycling": 4.16,  # ~15 km/jam
        "walking": 1.38,  # ~5 km/jam
    }
    speed = speeds_mps.get(mode, 8.33)
    # Faktor 1.3 untuk estimasi belokan jalan raya
    return (distance_meters * 1.3) / speed


class RouteService:
    def __init__(self, timeout: float = 6.0):
        self.timeout = timeout
        self._client: httpx.AsyncClient | None = None

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                timeout=self.timeout,
                limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
            )
        return self._client

    async def close(self) -> None:
        if self._client is not None and not self._client.is_closed:
            await self._client.aclose()
            self._client = None

    async def get_route(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        mode: str = "driving",
    ) -> Dict[str, Any]:
        """
        Mengambil rute jalan raya riil dari OSRM.
        Mengembalikan: distance (meter), duration (detik), dan polyline [[lat, lng], ...].
        """
        profile = MODE_MAPPING.get(mode, "driving")
        # Perhatian: OSRM menggunakan format {lng},{lat} (longitude dulu!)
        url = (
            f"{OSRM_BASE_URL}/route/v1/{profile}/"
            f"{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
            "?overview=full&geometries=geojson"
        )

        try:
            client = self._get_client()
            response = await client.get(url, timeout=max(self.timeout, 8.0))
            response.raise_for_status()
            data = response.json()

            if data.get("code") == "Ok" and data.get("routes"):
                route = data["routes"][0]
                # GeoJSON mengembalikan [lng, lat], sedangkan Leaflet butuh [lat, lng]
                raw_coords = route["geometry"]["coordinates"]
                polyline = [[coord[1], coord[0]] for coord in raw_coords]

                return {
                    "distance": route["distance"],
                    "duration": route["duration"],
                    "polyline": polyline,
                }
        except Exception as e:
            print(f"[RouteService] OSRM get_route error, pakai fallback: {e}")

        # Fallback jika OSRM gagal dihubungi
        dist = _haversine_distance_meters(origin_lat, origin_lng, dest_lat, dest_lng)
        dur = _estimate_fallback_duration(dist, profile)
        return {
            "distance": dist,
            "duration": dur,
            "polyline": [[origin_lat, origin_lng], [dest_lat, dest_lng]],
        }

    async def get_table_matrix(
        self,
        coordinates_list: List[Tuple[float, float]],
        mode: str = "driving",
    ) -> List[List[float]]:
        """
        Mengambil matriks durasi perjalanan (detik) antar seluruh koordinat sekaligus.
        coordinates_list: [(lat, lng), ...]
        """
        profile = MODE_MAPPING.get(mode, "driving")
        coords_str = ";".join([f"{lng},{lat}" for lat, lng in coordinates_list])
        url = f"{OSRM_BASE_URL}/table/v1/{profile}/{coords_str}?annotations=duration"

        try:
            client = self._get_client()
            response = await client.get(url)
            response.raise_for_status()
            data = response.json()

            if data.get("code") == "Ok" and data.get("durations"):
                return data["durations"]
        except Exception as e:
            print(f"[RouteService] OSRM get_table_matrix error, pakai fallback: {e}")

        # Fallback matriks durasi menggunakan Haversine
        n = len(coordinates_list)
        matrix = [[0.0] * n for _ in range(n)]
        for i in range(n):
            for j in range(n):
                if i != j:
                    dist = _haversine_distance_meters(
                        coordinates_list[i][0],
                        coordinates_list[i][1],
                        coordinates_list[j][0],
                        coordinates_list[j][1],
                    )
                    matrix[i][j] = _estimate_fallback_duration(dist, profile)
        return matrix

    async def get_durations_to_targets_batch(
        self,
        participants_coords: List[Tuple[float, float]],
        target_coords: List[Tuple[float, float]],
        mode: str = "driving",
    ) -> List[List[float]]:
        """
        Menghitung durasi (detik) dari semua peserta ke banyak titik kandidat sekaligus
        dalam 1 HTTP request OSRM Table.
        Mengembalikan list berukuran len(target_coords), tiap elemen berisi durasi tiap peserta.
        """
        if not target_coords:
            return []

        profile = MODE_MAPPING.get(mode, "driving")
        num_participants = len(participants_coords)
        all_coords = list(participants_coords) + list(target_coords)
        coords_str = ";".join([f"{lng},{lat}" for lat, lng in all_coords])

        sources = ";".join(str(i) for i in range(num_participants))
        destinations = ";".join(str(num_participants + j) for j in range(len(target_coords)))

        url = (
            f"{OSRM_BASE_URL}/table/v1/{profile}/{coords_str}"
            f"?sources={sources}&destinations={destinations}&annotations=duration"
        )

        # Coba 2x: satu kegagalan sesaat (timeout/rate limit) tidak langsung membuat
        # sebagian titik dinilai pakai estimasi garis lurus sementara titik lain pakai OSRM.
        for attempt in range(2):
            try:
                client = self._get_client()
                response = await client.get(url, timeout=8.0)
                response.raise_for_status()
                data = response.json()

                if data.get("code") == "Ok" and data.get("durations"):
                    durations_matrix = data["durations"]
                    return [
                        [
                            float(durations_matrix[p_idx][t_idx])
                            if durations_matrix[p_idx][t_idx] is not None
                            else _estimate_fallback_duration(
                                _haversine_distance_meters(
                                    *participants_coords[p_idx], *target_coords[t_idx]
                                ),
                                profile,
                            )
                            for p_idx in range(num_participants)
                        ]
                        for t_idx in range(len(target_coords))
                    ]
                break
            except Exception as e:
                print(f"[RouteService] OSRM batch table error (percobaan {attempt + 1}): {e}")
                if attempt == 0:
                    await asyncio.sleep(0.5)

        # Fallback per target jika OSRM limit/timeout
        return [
            [
                _estimate_fallback_duration(
                    _haversine_distance_meters(lat, lng, t_lat, t_lng),
                    profile,
                )
                for lat, lng in participants_coords
            ]
            for t_lat, t_lng in target_coords
        ]

    async def get_durations_to_target(
        self,
        participants_coords: List[Tuple[float, float]],
        target_coord: Tuple[float, float],
        mode: str = "driving",
    ) -> List[float]:
        """
        Helper cepat (1x request OSRM Table) untuk menghitung durasi (detik)
        dari semua peserta ke 1 titik kandidat target.
        """
        batch_result = await self.get_durations_to_targets_batch(
            participants_coords=participants_coords,
            target_coords=[target_coord],
            mode=mode,
        )
        return batch_result[0]