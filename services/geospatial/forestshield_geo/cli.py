"""CLI entrypoint for ForestShield geospatial analysis and PDF reporting."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np

from forestshield_geo.clustering import run_temporal_kmeans_change_detection
from forestshield_geo.ndvi import (
    compute_ndvi,
    render_change_png,
    render_ndvi_png,
    synthesize_sentinel2_bands,
)
from forestshield_geo.report import generate_pdf_report
from forestshield_geo.stac import discover_sentinel2_scenes


def run_full_analysis(config: dict[str, Any]) -> dict[str, Any]:
    """Execute end-to-end Sentinel-2 discovery, NDVI, K-means, and artifact rendering."""
    bbox = [float(x) for x in config["bbox"]]
    start_date = str(config["start_date"])
    end_date = str(config["end_date"])
    max_cloud = float(config.get("max_cloud_cover", 25.0))
    delta_threshold = float(config.get("delta_threshold", -0.18))
    deforestation_intensity = float(config.get("deforestation_intensity", 0.22))
    output_dir = Path(config["output_dir"])
    output_dir.mkdir(parents=True, exist_ok=True)
    allow_network = bool(config.get("allow_network", False))

    scenes = discover_sentinel2_scenes(
        bbox=bbox,
        start_date=start_date,
        end_date=end_date,
        max_cloud_cover=max_cloud,
        allow_network=allow_network,
    )

    observations: list[dict[str, Any]] = []
    ndvi_arrays: list[np.ndarray] = []
    latest_red = None
    latest_nir = None

    for idx, scene in enumerate(scenes):
        red, nir, scl = synthesize_sentinel2_bands(
            bbox=bbox,
            observation_date=scene.capture_date,
            step_index=idx,
            deforestation_intensity=deforestation_intensity,
            size=128,
        )
        ndvi, summary = compute_ndvi(red, nir, scl=scl)
        ndvi_png = render_ndvi_png(
            ndvi, output_dir / f"ndvi_{idx}_{scene.capture_date}.png"
        )
        ndvi_arrays.append(ndvi)
        latest_red = red
        latest_nir = nir

        observations.append(
            {
                "product_id": scene.product_id,
                "observation_date": scene.capture_date,
                "cloud_cover": scene.cloud_cover,
                "summary_stats": summary.to_dict(),
                "ndvi_png_path": str(ndvi_png),
            }
        )

    assert latest_red is not None and latest_nir is not None
    baseline_ndvi = ndvi_arrays[0]
    target_ndvi = ndvi_arrays[-1]

    geojson_path = output_dir / "candidate_changes.geojson"
    ml_result, loss_mask = run_temporal_kmeans_change_detection(
        ndvi_t1=baseline_ndvi,
        ndvi_t2=target_ndvi,
        red_t2=latest_red,
        nir_t2=latest_nir,
        bbox=bbox,
        delta_threshold=delta_threshold,
        geojson_output_path=geojson_path,
    )
    change_png = render_change_png(
        loss_mask, target_ndvi - baseline_ndvi, output_dir / "change_mask.png"
    )

    return {
        "bbox": bbox,
        "scenes": [s.to_dict() for s in scenes],
        "observations": observations,
        "ml_result": ml_result.to_dict(),
        "latest_ndvi_png_path": observations[-1]["ndvi_png_path"],
        "change_png_path": str(change_png),
        "geojson_path": str(geojson_path),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="ForestShield Geospatial CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    analyze_p = sub.add_parser("analyze", help="Run NDVI + K-means temporal pipeline")
    analyze_p.add_argument("--input-json", required=True)
    analyze_p.add_argument("--result-json", required=True)

    report_p = sub.add_parser("report", help="Generate PDF report")
    report_p.add_argument("--input-json", required=True)
    report_p.add_argument("--output-pdf", required=True)

    args = parser.parse_args()
    payload = json.loads(Path(args.input_json).read_text(encoding="utf-8"))

    if args.command == "analyze":
        result = run_full_analysis(payload)
        Path(args.result_json).write_text(json.dumps(result, indent=2), encoding="utf-8")
    elif args.command == "report":
        generate_pdf_report(payload, args.output_pdf)


if __name__ == "__main__":
    main()
