"""Unit and integration tests for ForestShield Python geospatial & ML engine."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from forestshield_geo.cli import run_full_analysis
from forestshield_geo.clustering import run_temporal_kmeans_change_detection
from forestshield_geo.ndvi import compute_ndvi, synthesize_sentinel2_bands
from forestshield_geo.report import generate_pdf_report
from forestshield_geo.stac import discover_sentinel2_scenes


def test_ndvi_handles_zero_denom_nodata_and_clouds():
    red = np.array([[0.0, 0.05, -9999.0], [0.1, 0.85, 0.2]], dtype=np.float64)
    nir = np.array([[0.0, 0.45, -9999.0], [0.5, 0.88, 0.2]], dtype=np.float64)
    scl = np.array([[4, 4, 0], [4, 9, 3]], dtype=np.uint8)

    ndvi, summary = compute_ndvi(red, nir, scl=scl, nodata_value=-9999.0)

    assert np.isnan(ndvi[0, 0]), "Zero denominator must produce NaN"
    assert np.isnan(ndvi[0, 2]), "Nodata must produce NaN"
    assert np.isnan(ndvi[1, 1]), "Cloud class 9 must be masked"
    assert np.isnan(ndvi[1, 2]), "Cloud shadow class 3 must be masked"
    assert abs(ndvi[0, 1] - 0.8) < 1e-6
    assert abs(ndvi[1, 0] - (0.4 / 0.6)) < 1e-6
    assert summary.valid_pixel_pct > 0
    assert summary.cloud_masked_pct > 0


def test_stac_discovery_offline_fallback():
    scenes = discover_sentinel2_scenes(
        bbox=[-62.5, -3.5, -62.2, -3.2],
        start_date="2026-01-01",
        end_date="2026-03-01",
        max_cloud_cover=20.0,
        allow_network=False,
    )
    assert len(scenes) >= 3
    assert all(s.processing_level == "L2A" for s in scenes)
    assert all(s.cloud_cover <= 20.0 for s in scenes)


def test_temporal_kmeans_detects_candidate_loss_and_elbow():
    bbox = [-62.4, -3.4, -62.2, -3.2]
    r1, n1, s1 = synthesize_sentinel2_bands(bbox, "2026-01-10", step_index=0, size=64)
    r2, n2, s2 = synthesize_sentinel2_bands(bbox, "2026-03-10", step_index=3, deforestation_intensity=0.25, size=64)

    ndvi1, _ = compute_ndvi(r1, n1, scl=s1)
    ndvi2, _ = compute_ndvi(r2, n2, scl=s2)

    result, loss_mask = run_temporal_kmeans_change_detection(
        ndvi_t1=ndvi1,
        ndvi_t2=ndvi2,
        red_t2=r2,
        nir_t2=n2,
        bbox=bbox,
    )

    assert 2 <= result.optimal_k <= 6
    assert len(result.elbow_curve) == 5
    assert result.verification_status == "POTENTIAL_CHANGE_UNVERIFIED"
    assert result.loss_area_ha > 0
    assert len(result.geojson["features"]) >= 1
    assert np.any(loss_mask)


def test_full_cli_pipeline_and_pdf_report(tmp_path: Path):
    out_dir = tmp_path / "run_01"
    analysis = run_full_analysis(
        {
            "bbox": [-62.4, -3.4, -62.25, -3.25],
            "start_date": "2026-01-01",
            "end_date": "2026-04-01",
            "max_cloud_cover": 25,
            "output_dir": str(out_dir),
            "allow_network": False,
        }
    )
    assert Path(analysis["latest_ndvi_png_path"]).exists()
    assert Path(analysis["change_png_path"]).exists()
    assert Path(analysis["geojson_path"]).exists()
    geojson_data = json.loads(Path(analysis["geojson_path"]).read_text(encoding="utf-8"))
    assert geojson_data["type"] == "FeatureCollection"

    pdf_path = tmp_path / "forestshield_report.pdf"
    generate_pdf_report(
        {
            **analysis,
            "region": {"name": "Amazonia Test Sector", "area_ha": 27650, "crs": "EPSG:4326"},
            "start_date": "2026-01-01",
            "end_date": "2026-04-01",
            "ndvi_png_path": analysis["latest_ndvi_png_path"],
        },
        pdf_path,
    )
    assert pdf_path.exists()
    assert pdf_path.stat().st_size > 10_000
