"""AWS Lambda handler bridging Step Functions stages to forestshield_geo."""

from __future__ import annotations

import json
import os
import tempfile
from typing import Any

from forestshield_geo.cli import run_full_analysis


def lambda_handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    """Handle Step Functions task invocations for ForestShield."""
    stage = event.get("stage", "FULL")
    region = event.get("region", {})
    bbox = region.get("bbox", [-55.12, -3.28, -54.96, -3.14])

    with tempfile.TemporaryDirectory() as tmpdir:
        result = run_full_analysis(
            {
                "bbox": bbox,
                "start_date": event.get("start_date", "2026-08-01"),
                "end_date": event.get("end_date", "2026-11-15"),
                "max_cloud_cover": event.get("max_cloud_cover", 25),
                "output_dir": tmpdir,
                "allow_network": os.environ.get("ALLOW_NETWORK", "true").lower() == "true",
            }
        )
    return {
        "stage": stage,
        "scenes": result["scenes"],
        "observations": result["observations"],
        "change_score": result["ml_result"]["change_score"],
        "severity": result["ml_result"]["severity"],
        "ml_result": result["ml_result"],
    }
