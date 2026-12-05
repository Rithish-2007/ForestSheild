"""PDF monitoring report generator using ReportLab and Matplotlib."""

from __future__ import annotations

import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image as RLImage
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


FOREST_DARK = colors.HexColor("#0B1410")
EMERALD = colors.HexColor("#10B981")
BONE_BG = colors.HexColor("#F3F6F1")
MUTED_BORDER = colors.HexColor("#CBD5CF")
WARNING_BG = colors.HexColor("#FEF3C7")
WARNING_TEXT = colors.HexColor("#92400E")


def _build_chart_image(analysis: dict[str, Any], chart_path: Path) -> Path:
    observations = analysis.get("observations", [])
    elbow = analysis.get("ml_result", {}).get("elbow_curve", [])

    fig, axes = plt.subplots(1, 2, figsize=(8.2, 2.8), dpi=150)
    fig.patch.set_facecolor("#F8FAF7")

    # Left: NDVI Timeline
    ax1 = axes[0]
    if observations:
        dates = [o.get("observation_date", "") for o in observations]
        means = [o.get("summary_stats", {}).get("mean_ndvi", 0.0) for o in observations]
        ax1.plot(dates, means, marker="o", color="#10B981", linewidth=2.2)
        ax1.fill_between(range(len(dates)), means, alpha=0.18, color="#10B981")
        ax1.set_xticks(range(len(dates)))
        ax1.set_xticklabels(dates, rotation=20, fontsize=7)
    ax1.set_title("Mean NDVI Trend", fontsize=9, fontweight="bold", color="#0B1410")
    ax1.set_ylim(-0.1, 1.0)
    ax1.grid(alpha=0.25, linestyle="--")

    # Right: Elbow Curve
    ax2 = axes[1]
    if elbow:
        ks = [p["k"] for p in elbow]
        inertias = [p["inertia"] for p in elbow]
        opt_k = analysis.get("ml_result", {}).get("optimal_k")
        ax2.plot(ks, inertias, marker="s", color="#0B1410", linewidth=2.0)
        if opt_k in ks:
            idx = ks.index(opt_k)
            ax2.scatter([opt_k], [inertias[idx]], color="#10B981", s=80, zorder=5, label=f"Optimal k={opt_k}")
            ax2.legend(fontsize=7)
    ax2.set_title("K-Means Elbow Validation (WCSS)", fontsize=9, fontweight="bold", color="#0B1410")
    ax2.set_xlabel("Cluster count (k)", fontsize=8)
    ax2.grid(alpha=0.25, linestyle="--")

    plt.tight_layout()
    fig.savefig(chart_path, dpi=150)
    plt.close(fig)
    return chart_path


def generate_pdf_report(report_payload: dict[str, Any], output_path: str | Path) -> Path:
    """Generate a ForestShield analytical PDF report for a region & period."""
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    doc = SimpleDocTemplate(
        str(out),
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "FSTitle",
        parent=styles["Heading1"],
        fontSize=19,
        textColor=FOREST_DARK,
        spaceAfter=4,
    )
    h2_style = ParagraphStyle(
        "FSH2",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=FOREST_DARK,
        spaceBefore=10,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "FSBody",
        parent=styles["Normal"],
        fontSize=9.2,
        leading=13,
        textColor=colors.HexColor("#1E2923"),
    )
    warn_style = ParagraphStyle(
        "FSWarn",
        parent=styles["Normal"],
        fontSize=8.8,
        leading=12,
        textColor=WARNING_TEXT,
    )

    region = report_payload.get("region", {})
    ml = report_payload.get("ml_result", {})
    observations = report_payload.get("observations", [])
    scenes = report_payload.get("scenes", [])
    generated_at = report_payload.get(
        "generated_at", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    )

    elements: list[Any] = [
        Paragraph("FORESTSHIELD — VEGETATION & DEFORESTATION REPORT", title_style),
        Paragraph(
            f"<b>Region:</b> {region.get('name', 'Unnamed Region')} "
            f"({region.get('area_ha', 0)} ha, CRS: {region.get('crs', 'EPSG:4326')}) &nbsp;|&nbsp; "
            f"<b>Period:</b> {report_payload.get('start_date', '')} to {report_payload.get('end_date', '')}",
            body_style,
        ),
        Paragraph(
            f"<b>Generated:</b> {generated_at} &nbsp;|&nbsp; "
            f"<b>Model Version:</b> {ml.get('model_version', 'fs-kmeans-v1.2.0')} &nbsp;|&nbsp; "
            f"<b>Optimal Clusters (k):</b> {ml.get('optimal_k', 4)}",
            body_style,
        ),
        Spacer(1, 6),
    ]

    # Verification disclaimer box
    disclaimer = Table(
        [
            [
                Paragraph(
                    "<b>LIMITATIONS & VERIFICATION NOTICE:</b> Automated K-means clustering and "
                    "temporal NDVI change results indicate <b>potential vegetation-loss candidates</b> "
                    "only. Cloud shadows, seasonal phenology, and sensor geometry may affect NDVI. "
                    "Independent field verification is required before confirming deforestation.",
                    warn_style,
                )
            ]
        ],
        colWidths=[178 * mm],
    )
    disclaimer.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), WARNING_BG),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#F59E0B")),
                ("PADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    elements.extend([disclaimer, Spacer(1, 8)])

    # Executive Metrics Table
    elements.append(Paragraph("1. Executive Detection Summary", h2_style))
    summary_data = [
        ["Metric", "Value", "Metric", "Value"],
        [
            "Change Score",
            f"{ml.get('change_score', 0.0)} / 100",
            "Severity Classification",
            str(ml.get("severity", "LOW")),
        ],
        [
            "Candidate Loss Area",
            f"{ml.get('loss_area_ha', 0.0)} ha ({ml.get('loss_pixel_pct', 0.0)}%)",
            "Mean Temporal ΔNDVI",
            f"{ml.get('mean_delta_ndvi', 0.0)}",
        ],
        [
            "Verification Status",
            str(ml.get("verification_status", "POTENTIAL_CHANGE_UNVERIFIED")),
            "Detected Candidate Patches",
            str(len(ml.get("geojson", {}).get("features", []))),
        ],
    ]
    summary_table = Table(summary_data, colWidths=[42 * mm, 47 * mm, 45 * mm, 44 * mm])
    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), FOREST_DARK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, MUTED_BORDER),
                ("BACKGROUND", (0, 1), (-1, -1), BONE_BG),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.extend([summary_table, Spacer(1, 8)])

    # Charts & build inside temporary directory so chart image stays alive until doc.build completes
    with tempfile.TemporaryDirectory() as tmpdir:
        chart_file = _build_chart_image(report_payload, Path(tmpdir) / "charts.png")
        elements.append(Paragraph("2. Temporal NDVI & K-Means Elbow Validation", h2_style))
        elements.append(RLImage(str(chart_file), width=176 * mm, height=60 * mm))

        # Map & NDVI Visuals if available
        ndvi_png = report_payload.get("ndvi_png_path")
        change_png = report_payload.get("change_png_path")
        if ndvi_png and Path(ndvi_png).exists() and change_png and Path(change_png).exists():
            elements.append(Paragraph("3. Spatial NDVI & Candidate Loss Overlay", h2_style))
            vis_table = Table(
                [
                    [
                        RLImage(str(ndvi_png), width=62 * mm, height=62 * mm),
                        RLImage(str(change_png), width=62 * mm, height=62 * mm),
                    ],
                    [
                        Paragraph("Latest Cloud-Masked NDVI Layer", body_style),
                        Paragraph("Detected Candidate Vegetation-Loss Mask", body_style),
                    ],
                ],
                colWidths=[88 * mm, 88 * mm],
            )
            vis_table.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER")]))
            elements.extend([vis_table, Spacer(1, 6)])

        # Satellite Scenes Table
        if scenes:
            elements.append(Paragraph("4. Copernicus Sentinel-2 Data Sources", h2_style))
            scene_rows = [["Product Identifier", "Date", "Cloud %", "Level", "Source"]]
            for sc in scenes[:6]:
                scene_rows.append(
                    [
                        str(sc.get("product_id", ""))[:30],
                        str(sc.get("capture_date", "")),
                        f"{sc.get('cloud_cover', 0.0)}%",
                        str(sc.get("processing_level", "L2A")),
                        str(sc.get("source", ""))[:32],
                    ]
                )
            st = Table(scene_rows, colWidths=[56 * mm, 22 * mm, 18 * mm, 16 * mm, 66 * mm])
            st.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), FOREST_DARK),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                        ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                        ("GRID", (0, 0), (-1, -1), 0.5, MUTED_BORDER),
                        ("PADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            elements.extend([st, Spacer(1, 6)])

        # Candidate Patches Table
        features = ml.get("geojson", {}).get("features", [])
        if features:
            elements.append(Paragraph("5. Candidate Vegetation-Loss Patches", h2_style))
            patch_rows = [["Patch ID", "Area (ha)", "Mean ΔNDVI", "Score", "Severity", "Status"]]
            for feat in features[:12]:
                p = feat.get("properties", {})
                patch_rows.append(
                    [
                        str(p.get("patch_id", "")),
                        str(p.get("area_ha", 0.0)),
                        str(p.get("mean_delta_ndvi", 0.0)),
                        str(p.get("change_score", 0.0)),
                        str(p.get("severity", "")),
                        "Unverified",
                    ]
                )
            pt = Table(patch_rows, colWidths=[26 * mm, 24 * mm, 28 * mm, 22 * mm, 28 * mm, 50 * mm])
            pt.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), EMERALD),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("GRID", (0, 0), (-1, -1), 0.5, MUTED_BORDER),
                        ("PADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            elements.append(pt)

        doc.build(elements)
    return out
