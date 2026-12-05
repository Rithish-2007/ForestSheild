"""Sentinel-2 STAC observation discovery with resilient offline fallback."""

from __future__ import annotations

import hashlib
import json
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta
from typing import Any

EARTH_SEARCH_STAC_URL = "https://earth-search.aws.element84.com/v1/search"


@dataclass
class SentinelScene:
    product_id: str
    capture_date: str
    cloud_cover: float
    processing_level: str
    source: str
    bbox: list[float]
    red_href: str | None = None
    nir_href: str | None = None
    scl_href: str | None = None
    is_simulated: bool = False

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _deterministic_scenes(
    bbox: list[float],
    start_date: str,
    end_date: str,
    max_cloud_cover: float,
) -> list[SentinelScene]:
    start = datetime.fromisoformat(start_date[:10])
    end = datetime.fromisoformat(end_date[:10])
    if end <= start:
        end = start + timedelta(days=30)

    span_days = max((end - start).days, 5)
    seed_hex = hashlib.sha256(
        f"{bbox}:{start_date}:{end_date}".encode("utf-8")
    ).hexdigest()

    # Generate 4 periodic Sentinel-2 observations across the date window (5-day revisit cadence)
    offsets = [0, max(1, span_days // 3), max(2, (2 * span_days) // 3), span_days]
    scenes: list[SentinelScene] = []
    for idx, day_offset in enumerate(offsets):
        obs_dt = start + timedelta(days=day_offset)
        cloud_raw = int(seed_hex[idx * 2 : idx * 2 + 2], 16) % 35
        cloud_cover = round(min(float(cloud_raw), max_cloud_cover * 0.85), 2)
        tile_code = f"T{int(seed_hex[8:10], 16) % 60:02d}M{chr(65 + (int(seed_hex[10:12], 16) % 20))}{chr(65 + (int(seed_hex[12:14], 16) % 20))}"
        product_id = (
            f"S2{'A' if idx % 2 == 0 else 'B'}_MSIL2A_"
            f"{obs_dt.strftime('%Y%m%d')}T103021_N0510_R108_{tile_code}"
        )
        scenes.append(
            SentinelScene(
                product_id=product_id,
                capture_date=obs_dt.strftime("%Y-%m-%d"),
                cloud_cover=cloud_cover,
                processing_level="L2A",
                source="Copernicus Sentinel-2 (Simulated L2A Fallback)",
                bbox=bbox,
                is_simulated=True,
            )
        )
    return scenes


def discover_sentinel2_scenes(
    bbox: list[float],
    start_date: str,
    end_date: str,
    max_cloud_cover: float = 25.0,
    allow_network: bool = True,
    timeout_seconds: float = 6.0,
) -> list[SentinelScene]:
    """Discover Sentinel-2 L2A scenes intersecting bbox and date range.

    Attempts live STAC discovery against Copernicus/Element84 Earth Search v1.
    Falls back cleanly to deterministic L2A scene metadata if offline or no
    qualifying scenes are returned within timeout.
    """
    if allow_network:
        payload = {
            "collections": ["sentinel-2-l2a"],
            "bbox": bbox,
            "datetime": f"{start_date[:10]}T00:00:00Z/{end_date[:10]}T23:59:59Z",
            "query": {"eo:cloud_cover": {"lte": max_cloud_cover}},
            "limit": 8,
        }
        req = urllib.request.Request(
            EARTH_SEARCH_STAC_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "Accept": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout_seconds) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                features = data.get("features", [])
                if len(features) >= 2:
                    parsed: list[SentinelScene] = []
                    for feat in features:
                        props = feat.get("properties", {})
                        assets = feat.get("assets", {})
                        parsed.append(
                            SentinelScene(
                                product_id=feat.get("id", "S2_UNKNOWN"),
                                capture_date=str(props.get("datetime", start_date))[:10],
                                cloud_cover=round(float(props.get("eo:cloud_cover", 0.0)), 2),
                                processing_level=str(
                                    props.get("processing:level", "L2A")
                                ),
                                source="Copernicus Sentinel-2 (Earth Search STAC L2A)",
                                bbox=feat.get("bbox", bbox),
                                red_href=(assets.get("red") or {}).get("href"),
                                nir_href=(assets.get("nir") or {}).get("href"),
                                scl_href=(assets.get("scl") or {}).get("href"),
                                is_simulated=False,
                            )
                        )
                    parsed.sort(key=lambda s: s.capture_date)
                    return parsed
        except (urllib.error.URLError, TimeoutError, ValueError, OSError):
            pass

    return _deterministic_scenes(bbox, start_date, end_date, max_cloud_cover)
