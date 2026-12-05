"""Feature extraction, K-means clustering with Elbow validation, and temporal change detection."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import numpy as np
from scipy import ndimage
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

MODEL_VERSION = "fs-kmeans-v1.2.0"


@dataclass
class ElbowPoint:
    k: int
    inertia: float
    silhouette: float


@dataclass
class ChangeDetectionResult:
    model_version: str
    optimal_k: int
    elbow_curve: list[dict[str, Any]]
    change_score: float
    severity: str
    loss_area_ha: float
    loss_pixel_pct: float
    mean_delta_ndvi: float
    verification_status: str
    cluster_summary: list[dict[str, Any]]
    geojson: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _select_elbow_k(points: list[ElbowPoint]) -> int:
    """Select optimal K via maximum perpendicular distance from the chord (Elbow Method)."""
    if len(points) <= 2:
        return points[0].k
    ks = np.array([p.k for p in points], dtype=np.float64)
    inertias = np.array([p.inertia for p in points], dtype=np.float64)
    # Normalize both axes to [0, 1]
    k_norm = (ks - ks[0]) / max(ks[-1] - ks[0], 1e-8)
    i_norm = (inertias - inertias.min()) / max(inertias.max() - inertias.min(), 1e-8)

    p1 = np.array([k_norm[0], i_norm[0]])
    p2 = np.array([k_norm[-1], i_norm[-1]])
    line_vec = p2 - p1
    line_len = np.linalg.norm(line_vec)
    if line_len < 1e-8:
        return points[1].k

    best_idx = 0
    best_dist = -1.0
    for idx in range(len(points)):
        pt = np.array([k_norm[idx], i_norm[idx]])
        diff = p1 - pt
        cross_2d = line_vec[0] * diff[1] - line_vec[1] * diff[0]
        dist = abs(float(cross_2d)) / line_len
        if dist > best_dist:
            best_dist = dist
            best_idx = idx
    return points[best_idx].k


def _approx_region_area_ha(bbox: list[float]) -> float:
    west, south, east, north = bbox
    lat_mid = (south + north) / 2.0
    km_per_deg_lat = 111.32
    km_per_deg_lon = 111.32 * max(np.cos(np.radians(lat_mid)), 0.1)
    width_km = abs(east - west) * km_per_deg_lon
    height_km = abs(north - south) * km_per_deg_lat
    return max(width_km * height_km * 100.0, 1.0)


def _pixel_mask_to_geojson(
    loss_mask: np.ndarray,
    delta_ndvi: np.ndarray,
    bbox: list[float],
    region_area_ha: float,
    min_pixels: int = 8,
) -> tuple[dict[str, Any], float]:
    """Convert connected vegetation-loss raster components into WGS84 GeoJSON polygons."""
    labeled, num_features = ndimage.label(loss_mask)
    h, w = loss_mask.shape
    west, south, east, north = bbox
    lon_step = (east - west) / w
    lat_step = (north - south) / h
    ha_per_pixel = region_area_ha / float(h * w)

    features: list[dict[str, Any]] = []
    total_loss_ha = 0.0

    for comp_id in range(1, num_features + 1):
        comp_mask = labeled == comp_id
        px_count = int(np.sum(comp_mask))
        if px_count < min_pixels:
            continue

        ys, xs = np.where(comp_mask)
        y_min, y_max = int(ys.min()), int(ys.max()) + 1
        x_min, x_max = int(xs.min()), int(xs.max()) + 1

        # Construct tight bounding ring + convex envelope approximation in WGS84
        lon_w = west + x_min * lon_step
        lon_e = west + x_max * lon_step
        lat_n = north - y_min * lat_step
        lat_s = north - y_max * lat_step

        area_ha = round(px_count * ha_per_pixel, 2)
        total_loss_ha += area_ha
        mean_drop = round(float(np.nanmean(delta_ndvi[comp_mask])), 4)
        patch_score = round(min(100.0, abs(mean_drop) * 140.0 + (px_count / (h * w)) * 120.0), 1)
        patch_severity = (
            "CRITICAL"
            if patch_score >= 75
            else "HIGH"
            if patch_score >= 55
            else "MEDIUM"
            if patch_score >= 35
            else "LOW"
        )

        features.append(
            {
                "type": "Feature",
                "properties": {
                    "patch_id": f"CAND-{len(features) + 1:03d}",
                    "area_ha": area_ha,
                    "pixel_count": px_count,
                    "mean_delta_ndvi": mean_drop,
                    "change_score": patch_score,
                    "severity": patch_severity,
                    "verification_status": "POTENTIAL_CHANGE_UNVERIFIED",
                },
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [round(lon_w, 6), round(lat_s, 6)],
                            [round(lon_e, 6), round(lat_s, 6)],
                            [round(lon_e, 6), round(lat_n, 6)],
                            [round(lon_w, 6), round(lat_n, 6)],
                            [round(lon_w, 6), round(lat_s, 6)],
                        ]
                    ],
                },
            }
        )

    return {"type": "FeatureCollection", "features": features}, round(total_loss_ha, 2)


def run_temporal_kmeans_change_detection(
    ndvi_t1: np.ndarray,
    ndvi_t2: np.ndarray,
    red_t2: np.ndarray,
    nir_t2: np.ndarray,
    bbox: list[float],
    delta_threshold: float = -0.18,
    min_baseline_ndvi: float = 0.42,
    k_range: tuple[int, int] = (2, 6),
    geojson_output_path: str | Path | None = None,
) -> tuple[ChangeDetectionResult, np.ndarray]:
    """Run K-means vegetation clustering + Elbow validation + temporal change detection."""
    valid = np.isfinite(ndvi_t1) & np.isfinite(ndvi_t2) & np.isfinite(red_t2) & np.isfinite(nir_t2)
    delta_ndvi = ndvi_t2 - ndvi_t1

    # Spatial texture gradient of delta_ndvi
    filled_delta = np.where(valid, delta_ndvi, 0.0)
    gy, gx = np.gradient(filled_delta)
    grad_mag = np.sqrt(gx ** 2 + gy ** 2)

    valid_idx = np.where(valid)
    n_valid = len(valid_idx[0])
    if n_valid < 20:
        empty_mask = np.zeros(ndvi_t1.shape, dtype=bool)
        empty_res = ChangeDetectionResult(
            model_version=MODEL_VERSION,
            optimal_k=k_range[0],
            elbow_curve=[],
            change_score=0.0,
            severity="LOW",
            loss_area_ha=0.0,
            loss_pixel_pct=0.0,
            mean_delta_ndvi=0.0,
            verification_status="POTENTIAL_CHANGE_UNVERIFIED",
            cluster_summary=[],
            geojson={"type": "FeatureCollection", "features": []},
        )
        return empty_res, empty_mask

    features = np.column_stack(
        [
            ndvi_t1[valid_idx],
            ndvi_t2[valid_idx],
            delta_ndvi[valid_idx],
            red_t2[valid_idx],
            nir_t2[valid_idx],
            grad_mag[valid_idx],
        ]
    )
    scaler = StandardScaler()
    scaled = scaler.fit_transform(features)

    # Subsample for fast silhouette/elbow evaluation when raster is large
    sample_cap = min(n_valid, 2500)
    rng = np.random.default_rng(42)
    sample_indices = rng.choice(n_valid, size=sample_cap, replace=False)
    sample_scaled = scaled[sample_indices]

    elbow_points: list[ElbowPoint] = []
    models: dict[int, KMeans] = {}
    for k in range(k_range[0], k_range[1] + 1):
        km = KMeans(n_clusters=k, n_init=8, random_state=42)
        km.fit(scaled)
        models[k] = km
        sil = float(silhouette_score(sample_scaled, km.labels_[sample_indices]))
        elbow_points.append(
            ElbowPoint(k=k, inertia=round(float(km.inertia_), 2), silhouette=round(sil, 4))
        )

    optimal_k = _select_elbow_k(elbow_points)
    chosen_model = models[optimal_k]
    labels = chosen_model.labels_

    cluster_summary: list[dict[str, Any]] = []
    loss_cluster_ids: set[int] = set()
    for cid in range(optimal_k):
        c_mask = labels == cid
        c_delta = float(np.mean(delta_ndvi[valid_idx][c_mask]))
        c_t1 = float(np.mean(ndvi_t1[valid_idx][c_mask]))
        c_t2 = float(np.mean(ndvi_t2[valid_idx][c_mask]))
        is_loss_cluster = c_delta <= delta_threshold and c_t1 >= min_baseline_ndvi
        if is_loss_cluster:
            loss_cluster_ids.add(cid)
        cluster_summary.append(
            {
                "cluster_id": cid,
                "pixel_count": int(np.sum(c_mask)),
                "pixel_pct": round(float(np.sum(c_mask)) / n_valid * 100.0, 2),
                "mean_ndvi_t1": round(c_t1, 4),
                "mean_ndvi_t2": round(c_t2, 4),
                "mean_delta_ndvi": round(c_delta, 4),
                "classification": (
                    "Potential Vegetation Loss"
                    if is_loss_cluster
                    else "Stable Dense Canopy"
                    if c_t2 >= 0.55
                    else "Moderate / Non-Forest"
                ),
            }
        )

    # Combine K-means loss cluster assignment with temporal NDVI drop guard
    full_cluster_grid = np.full(ndvi_t1.shape, -1, dtype=np.int32)
    full_cluster_grid[valid_idx] = labels

    temporal_drop_mask = valid & (ndvi_t1 >= min_baseline_ndvi) & (delta_ndvi <= delta_threshold)
    if loss_cluster_ids:
        cluster_loss_mask = np.isin(full_cluster_grid, list(loss_cluster_ids))
        loss_mask = temporal_drop_mask & cluster_loss_mask
    else:
        loss_mask = temporal_drop_mask

    # Morphological opening removes isolated 1-2 pixel sensor noise
    loss_mask = ndimage.binary_opening(loss_mask, structure=np.ones((2, 2)))

    region_area_ha = _approx_region_area_ha(bbox)
    geojson, loss_area_ha = _pixel_mask_to_geojson(loss_mask, delta_ndvi, bbox, region_area_ha)
    loss_pct = round(float(np.sum(loss_mask)) / max(n_valid, 1) * 100.0, 2)
    mean_delta = round(float(np.mean(delta_ndvi[valid])), 4)

    loss_drop_mag = abs(float(np.mean(delta_ndvi[loss_mask]))) if np.any(loss_mask) else 0.0
    change_score = round(min(100.0, loss_pct * 4.2 + loss_drop_mag * 95.0), 1)
    if not geojson["features"]:
        change_score = round(min(change_score, 18.0), 1)

    severity = (
        "CRITICAL"
        if change_score >= 75.0
        else "HIGH"
        if change_score >= 50.0
        else "MEDIUM"
        if change_score >= 25.0
        else "LOW"
    )

    if geojson_output_path is not None:
        out_path = Path(geojson_output_path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(geojson, indent=2), encoding="utf-8")

    result = ChangeDetectionResult(
        model_version=MODEL_VERSION,
        optimal_k=optimal_k,
        elbow_curve=[asdict(p) for p in elbow_points],
        change_score=change_score,
        severity=severity,
        loss_area_ha=loss_area_ha,
        loss_pixel_pct=loss_pct,
        mean_delta_ndvi=mean_delta,
        verification_status="POTENTIAL_CHANGE_UNVERIFIED",
        cluster_summary=cluster_summary,
        geojson=geojson,
    )
    return result, loss_mask
