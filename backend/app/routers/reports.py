"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/reports.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Procurement Reports Export Router (/api/reports)
WHY: Generates live, filter-aware CSV, Excel (.xlsx via openpyxl), and
     formatted PDF (via ReportLab) procurement reports from real DB data.
USED BY: backend/app/main.py, frontend/src/pages/AnalyticsPage.tsx
═══════════════════════════════════════════════════════════════════
"""

import csv
import io
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import require_roles
from backend.app.models.user import User
from backend.app.routers.analytics import get_comprehensive_analytics

router = APIRouter(prefix="/reports", tags=["Procurement Reports & Exports"])
get_analyst_or_above = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])


@router.get("/export")
def export_procurement_report(
    format: str = Query("csv", pattern="^(csv|xlsx|pdf)$"),
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    commodity: Optional[str] = None,
    industry: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    """
    Exports filtered procurement analytics report in CSV, Excel (.xlsx), or PDF format.
    """
    analytics = get_comprehensive_analytics(
        date_from=date_from,
        date_to=date_to,
        commodity=commodity,
        industry=industry,
        db=db,
        current_user=current_user,
    )
    summary = analytics["summary"]
    commodities = analytics["commodity_analysis"]
    top_suppliers = analytics["supplier_performance"]

    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M")

    if format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["SmartProcure AI - Procurement Analytics Report (Synthetic Demo Data)"])
        writer.writerow(["Generated UTC", datetime.now(timezone.utc).isoformat()])
        writer.writerow(["Filters", f"date_from={date_from or 'All'}, date_to={date_to or 'All'}, commodity={commodity or 'All'}, industry={industry or 'All'}"])
        writer.writerow([])
        writer.writerow(["Executive Summary Metric", "Value"])
        for k, v in summary.items():
            writer.writerow([k.replace("_", " ").title(), v])
        writer.writerow([])
        writer.writerow(["Commodity", "Spend USD", "Orders", "Units"])
        for c in commodities:
            writer.writerow([c["name"], c["spend"], c["orders"], c["units"]])
        writer.writerow([])
        writer.writerow(["Supplier Code", "Supplier Name", "Country", "Tier", "Composite Score", "Grade", "Quality %", "Delivery %"])
        for s in top_suppliers:
            writer.writerow([
                s["supplier_code"], s["name"], s["country_code"], s["tier"],
                s["composite_score"], s["grade"],
                s["components"]["quality_score"], s["components"]["delivery_score"],
            ])
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=smartprocure_report_{stamp}.csv"},
        )

    if format == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = "Executive Summary"
        header_fill = PatternFill(start_color="4F46E5", end_color="4F46E5", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True)

        ws.append(["SmartProcure AI — Procurement Intelligence Report (Synthetic Academic Data)"])
        ws.append(["Generated UTC", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")])
        ws.append(["Commodity Filter", commodity or "All", "Industry Filter", industry or "All"])
        ws.append([])
        ws.append(["Metric", "Value"])
        for cell in ws[5]:
            cell.fill = header_fill
            cell.font = header_font
        for k, v in summary.items():
            ws.append([k.replace("_", " ").title(), v])

        ws_comm = wb.create_sheet("Commodity Spend")
        ws_comm.append(["Commodity", "Total Spend (USD)", "Order Count", "Total Units"])
        for cell in ws_comm[1]:
            cell.fill = header_fill
            cell.font = header_font
        for c in commodities:
            ws_comm.append([c["name"], c["spend"], c["orders"], c["units"]])

        ws_supp = wb.create_sheet("Top Suppliers")
        ws_supp.append(["Code", "Name", "Country", "Tier", "Composite Score", "Grade", "Quality %", "Delivery %"])
        for cell in ws_supp[1]:
            cell.fill = header_fill
            cell.font = header_font
        for s in top_suppliers:
            ws_supp.append([
                s["supplier_code"], s["name"], s["country_code"], s["tier"],
                s["composite_score"], s["grade"],
                s["components"]["quality_score"], s["components"]["delivery_score"],
            ])

        out = io.BytesIO()
        wb.save(out)
        out.seek(0)
        return StreamingResponse(
            out,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=smartprocure_report_{stamp}.xlsx"},
        )

    # PDF Export via ReportLab
    pdf_buf = io.BytesIO()
    doc = SimpleDocTemplate(pdf_buf, pagesize=letter, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    story = []

    story.append(Paragraph("SmartProcure AI — Procurement Intelligence Report", styles["Title"]))
    story.append(Paragraph(
        f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')} | "
        f"Requested by: {current_user.full_name} ({current_user.role}) | "
        f"Data Notice: Synthetic Academic Dataset",
        styles["Normal"],
    ))
    story.append(Paragraph(
        f"Active Filters — Commodity: {commodity or 'All'} | Industry: {industry or 'All'} | "
        f"Date From: {date_from or 'All'} | Date To: {date_to or 'All'}",
        styles["Normal"],
    ))
    story.append(Spacer(1, 14))

    story.append(Paragraph("Executive KPI Summary", styles["Heading2"]))
    summary_rows = [["KPI Metric", "Value"]] + [
        [k.replace("_", " ").title(), f"${v:,.2f}" if ("spend" in k or "value" in k or "valuation" in k) else str(v)]
        for k, v in summary.items()
    ]
    t_sum = Table(summary_rows, colWidths=[260, 220])
    t_sum.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4F46E5")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E4E4E7")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FAFAFA")]),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t_sum)
    story.append(Spacer(1, 16))

    if commodities:
        story.append(Paragraph("Spend Breakdown by Commodity", styles["Heading2"]))
        comm_rows = [["Commodity", "Spend (USD)", "Orders", "Units"]] + [
            [c["name"], f"${c['spend']:,.2f}", str(c["orders"]), f"{c['units']:,}"]
            for c in commodities[:12]
        ]
        t_comm = Table(comm_rows, colWidths=[190, 130, 80, 80])
        t_comm.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#18181B")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E4E4E7")),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t_comm)
        story.append(Spacer(1, 16))

    if top_suppliers:
        story.append(Paragraph("Top Performing Suppliers", styles["Heading2"]))
        sup_rows = [["Supplier", "Country", "Tier", "Score", "Grade", "Quality", "Delivery"]] + [
            [
                s["name"][:30], s["country_code"], s["tier"], str(s["composite_score"]),
                s["grade"], f"{s['components']['quality_score']}%", f"{s['components']['delivery_score']}%",
            ]
            for s in top_suppliers[:10]
        ]
        t_sup = Table(sup_rows, colWidths=[165, 50, 50, 50, 45, 60, 60])
        t_sup.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4F46E5")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E4E4E7")),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t_sup)

    doc.build(story)
    pdf_buf.seek(0)
    return StreamingResponse(
        pdf_buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=smartprocure_report_{stamp}.pdf"},
    )
