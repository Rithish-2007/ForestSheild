"""Band alignment, cloud masking, safe NDVI calculation, and georeferenced raster rendering."""

from __future__ import annotations

import hashlib
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

# Sentinel-2 Scene Classification Layer (SCL) invalid/cloud classes:
# 0: NO_DATA, 1: SATURATED_DEFECTIVE, 3: CLOUD_SHADOWS, 8: CLOUD_MEDIUM,
# 9: CLOUD_HIGH, 10: THIN_CIRRUS, 11: SNOW
INVALID_SCL_CLASSES = frozenset({0, 1, 3, 8, 9, 10, 11})


@dataclass
class NDVISummary:
    mean_ndvi: float
    median_ndvi: float
    min_ndvi: float
    max_ndvi: float
    std_ndvi: float
    valid_pixel_pct: float
    cloud_masked_pct: float
    dense_forest_pct: float
    moderate_veg_pct: float
    sparse_or_bare_pct: float
    total_pixels: int

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def compute_ndvi(
    red: np.ndarray,
    nir: np.ndarray,
    scl: np.ndarray | None = None,
    nodata_value: float | None = None,
) -> tuple[np.ndarray, NDVISummary]:
    """Compute cloud-masked NDVI = (NIR - Red) / (NIR + Red) safely.

    Handles:
    - Zero denominators (|NIR + Red| < 1e-8)
    - Nodata values and non-finite inputs
    - Negative or out-of-range reflectance values
    - Sentinel-2 SCL cloud/shadow/invalid pixel masks
    """
    red_f = np.asarray(red, dtype=np.float64)
    nir_f = np.asarray(nir, dtype=np.float64)
    if red_f.shape != nir_f.shape:
        raise ValueError(
            f"Red band shape {red_f.shape} does not match NIR band shape {nir_f.shape}"
        )

    total_pixels = int(red_f.size)
    valid = np.isfinite(red_f) & np.isfinite(nir_f)
    if nodata_value is not None:
        valid &= (red_f != nodata_value) & (nir_f != nodata_value)

    # Reflectance sanity (supports 0..1 surface reflectance or 0..10000 scaled DN)
    max_val = float(np.nanmax([np.nanmax(red_f), np.nanmax(nir_f)])) if total_pixels else 1.0
    upper_bound = 10000.0 if max_val > 1.5 else 1.0
    valid &= (red_f >= 0.0) & (nir_f >= 0.0) & (red_f <= upper_bound) & (nir_f <= upper_bound)

    cloud_masked_count = 0
    if scl is not None:
        scl_arr = np.asarray(scl)
        if scl_arr.shape != red_f.shape:
            raise ValueError("SCL mask shape must match Red/NIR band dimensions")
        cloud_invalid = np.isin(scl_arr, list(INVALID_SCL_CLASSES))
        cloud_masked_count = int(np.sum(cloud_invalid))
        valid &= ~cloud_invalid

    denom = nir_f + red_f
    non_zero = np.abs(denom) > 1e-8
    valid &= non_zero

    ndvi = np.full(red_f.shape, np.nan, dtype=np.float64)
    ndvi[valid] = np.clip((nir_f[valid] - red_f[valid]) / denom[valid], -1.0, 1.0)

    valid_vals = ndvi[valid]
    if valid_vals.size == 0:
        summary = NDVISummary(
            mean_ndvi=0.0,
            median_ndvi=0.0,
            min_ndvi=0.0,
            max_ndvi=0.0,
            std_ndvi=0.0,
            valid_pixel_pct=0.0,
            cloud_masked_pct=round((cloud_masked_count / max(total_pixels, 1)) * 100.0, 2),
            dense_forest_pct=0.0,
            moderate_veg_pct=0.0,
            sparse_or_bare_pct=0.0,
            total_pixels=total_pixels,
        )
        return ndvi, summary

    dense = float(np.sum(valid_vals >= 0.6)) / valid_vals.size * 100.0
    moderate = float(np.sum((valid_vals >= 0.3) & (valid_vals < 0.6))) / valid_vals.size * 100.0
    sparse = float(np.sum(valid_vals < 0.3)) / valid_vals.size * 100.0

    summary = NDVISummary(
        mean_ndvi=round(float(np.mean(valid_vals)), 4),
        median_ndvi=round(float(np.median(valid_vals)), 4),
        min_ndvi=round(float(np.min(valid_vals)), 4),
        max_ndvi=round(float(np.max(valid_vals)), 4),
        std_ndvi=round(float(np.std(valid_vals)), 4),
        valid_pixel_pct=round((valid_vals.size / max(total_pixels, 1)) * 100.0, 2),
        cloud_masked_pct=round((cloud_masked_count / max(total_pixels, 1)) * 100.0, 2),
        dense_forest_pct=round(dense, 2),
        moderate_veg_pct=round(moderate, 2),
        sparse_or_bare_pct=round(sparse, 2),
        total_pixels=total_pixels,
    )
    return ndvi, summary


def synthesize_sentinel2_bands(
    bbox: list[float],
    observation_date: str,
    step_index: int = 0,
    deforestation_intensity: float = 0.18,
    size: int = 128,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Synthesize aligned Red (B04), NIR (B08), and SCL arrays for a region/date.

    Produces spatially coherent tropical/temperate forest canopy textures,
    river/road corridors, localized cloud masks, and progressive clearing
    zones across observation dates so the pipeline is 100% deterministic
    and runnable offline without external credentials.
    """
    seed_bytes = hashlib.sha256(f"{bbox}".encode("utf-8")).digest()
    seed = int.from_bytes(seed_bytes[:4], "big")
    rng = np.random.default_rng(seed)

    y, x = np.mgrid[0:size, 0:size]
    nx = x / float(size)
    ny = y / float(size)

    # Multi-frequency organic forest canopy reflectance
    canopy_wave = (
        0.5
        + 0.22 * np.sin(nx * 9.0 + seed % 5) * np.cos(ny * 7.5)
        + 0.14 * np.sin((nx + ny) * 14.0)
        + rng.normal(0.0, 0.035, (size, size))
    )
    canopy_wave = np.clip(canopy_wave, 0.05, 0.98)

    # Healthy forest: low Red (~0.04-0.08), high NIR (~0.35-0.48)
    red = 0.045 + (1.0 - canopy_wave) * 0.055
    nir = 0.30 + canopy_wave * 0.20

    # Natural river/corridor feature
    river_dist = np.abs(ny - (0.52 + 0.12 * np.sin(nx * 5.2 + (seed % 3))))
    river_mask = river_dist < 0.032
    red[river_mask] = 0.075
    nir[river_mask] = 0.095

    # Progressive anthropogenic clearing patches for step_index > 0
    if step_index > 0 and deforestation_intensity > 0:
        progress = min(1.0, step_index * 0.36 * (deforestation_intensity / 0.18))
        patch_centers = [
            (0.34, 0.38, 0.11 * progress + 0.03),
            (0.68, 0.61, 0.09 * progress + 0.025),
            (0.46, 0.74, 0.07 * progress + 0.02),
        ]
        for cx, cy, rad in patch_centers:
            dist = np.sqrt(((nx - cx) * 1.1) ** 2 + ((ny - cy) * 0.9) ** 2)
            # Jagged clearing edge
            jagged = 0.015 * np.sin(np.arctan2(ny - cy, nx - cx) * 6.0)
            cleared = dist < (rad + jagged)
            red[cleared] = 0.22 + rng.normal(0.0, 0.015, np.sum(cleared))
            nir[cleared] = 0.23 + rng.normal(0.0, 0.015, np.sum(cleared))

    # Deterministic small cloud patch (varies by observation_date)
    date_hash = int(hashlib.md5(observation_date.encode("utf-8")).hexdigest()[:4], 16)
    cloud_cx = 0.15 + (date_hash % 70) / 100.0
    cloud_cy = 0.18 + ((date_hash // 70) % 65) / 100.0
    cloud_dist = np.sqrt((nx - cloud_cx) ** 2 + (ny - cloud_cy) ** 2)
    scl = np.full((size, size), 4, dtype=np.uint8)  # 4 = VEGETATION
    scl[river_mask] = 6  # 6 = WATER
    cloud_core = cloud_dist < 0.055
    cloud_shadow = (cloud_dist >= 0.055) & (cloud_dist < 0.072) & (nx > cloud_cx)
    scl[cloud_core] = 9  # CLOUD_HIGH_PROBABILITY
    scl[cloud_shadow] = 3  # CLOUD_SHADOWS
    red[cloud_core] = 0.85
    nir[cloud_core] = 0.88

    red = np.clip(red, 0.0, 1.0)
    nir = np.clip(nir, 0.0, 1.0)
    return red, nir, scl


def render_ndvi_png(ndvi: np.ndarray, output_path: str | Path) -> Path:
    """Render NDVI matrix to a georeferenceable RGBA PNG overlay."""
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    h, w = ndvi.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)

    valid = np.isfinite(ndvi)
    # 3-tier botanical gradient matching ForestShield theme:
    # Cleared/Bare (<0.25): muted amber-coral; Moderate (0.25..0.55): sage; Dense (>=0.55): canopy emerald
    bare = valid & (ndvi < 0.25)
    mod = valid & (ndvi >= 0.25) & (ndvi < 0.55)
    dense = valid & (ndvi >= 0.55)

    rgba[bare] = [239, 108, 87, 210]     # Warm loss / bare earth indicator
    rgba[mod] = [132, 204, 152, 195]     # Moderate vegetation
    rgba[dense] = [16, 185, 129, 225]    # Healthy Canopy Emerald (#10B981)
    rgba[~valid] = [11, 20, 16, 90]      # Cloud-masked / nodata translucent slate

    Image.fromarray(rgba, mode="RGBA").save(out)
    return out


def render_change_png(
    loss_mask: np.ndarray,
    delta_ndvi: np.ndarray,
    output_path: str | Path,
) -> Path:
    """Render candidate deforestation loss mask as RGBA PNG overlay."""
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    h, w = loss_mask.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)

    valid = np.isfinite(delta_ndvi)
    stable = valid & (~loss_mask)
    rgba[stable] = [16, 185, 129, 45]
    rgba[loss_mask] = [244, 63, 94, 220]  # High-contrast candidate loss highlight
    rgba[~valid] = [0, 0, 0, 0]

    Image.fromarray(rgba, mode="RGBA").save(out)
    return out
