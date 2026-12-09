import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import type { PublicThemeSettings } from '@/types/fest';
import {
  drawPdfFestivalBanner,
  drawPdfFestivalFooter,
  resolvePrintBrand,
} from '@/domain/printBranding';

export interface TeamResultExportRow {
  competitionCode: string;
  competitionName: string;
  categoryName: string;
  type: string;
  stageName: string;
  candidateName: string;
  bib: string;
  grade: string;
  rank: 1 | 2 | 3 | null;
  publishedDate: string;
}

const rankLabel = (rank: TeamResultExportRow['rank']): string => {
  if (rank === 1) return '1st Place';
  if (rank === 2) return '2nd Place';
  if (rank === 3) return '3rd Place';
  return 'Grade-only / No Prize';
};

const safeFilename = (value: string): string =>
  value.trim().replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'Team';

const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Give the browser time to begin consuming the object URL before revoking it.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export class TeamExportService {
  static generateCSV(rows: TeamResultExportRow[]): string {
    const headers = [
      'Competition Code', 'Competition', 'Category', 'Type', 'Stage / Venue',
      'Contestant / Group', 'Chest No', 'Grade', 'Prize Rank', 'Published Date'
    ];
    const escape = (value: string | number) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const lines = rows.map(row => [
      row.competitionCode, row.competitionName, row.categoryName, row.type, row.stageName,
      row.candidateName, row.bib, row.grade, rankLabel(row.rank), row.publishedDate
    ].map(escape).join(','));
    return '\uFEFF' + headers.map(escape).join(',') + '\r\n' + lines.join('\r\n');
  }

  static downloadCSV(rows: TeamResultExportRow[], filename: string): void {
    downloadBlob(new Blob([this.generateCSV(rows)], { type: 'text/csv;charset=utf-8;' }),
      filename.endsWith('.csv') ? filename : filename + '.csv');
  }

  static async downloadXLSX(
    rows: TeamResultExportRow[],
    teamName: string,
    teamCode: string,
    festivalName: string,
    filename: string
  ): Promise<void> {
    const workbook = new ExcelJS.Workbook();

    const firsts = rows.filter(row => row.rank === 1).length;
    const seconds = rows.filter(row => row.rank === 2).length;
    const thirds = rows.filter(row => row.rank === 3).length;

    const summarySheet = workbook.addWorksheet('Team Summary');
    summarySheet.columns = [
      { header: 'Metric', key: 'metric', width: 28 },
      { header: 'Value', key: 'value', width: 44 }
    ];
    summarySheet.addRows([
      { metric: 'Festival', value: festivalName },
      { metric: 'Team', value: teamName + ' (' + teamCode + ')' },
      { metric: 'Published Placings / Entries', value: rows.length },
      { metric: '1st Place', value: firsts },
      { metric: '2nd Place', value: seconds },
      { metric: '3rd Place', value: thirds },
      { metric: 'Generated On', value: new Date().toLocaleDateString('en-GB') }
    ]);

    const detailSheet = workbook.addWorksheet('My Team Results');
    detailSheet.columns = [
      { header: '#', key: 'index', width: 6 },
      { header: 'Competition Code', key: 'competitionCode', width: 16 },
      { header: 'Competition', key: 'competitionName', width: 32 },
      { header: 'Category', key: 'categoryName', width: 18 },
      { header: 'Type', key: 'type', width: 10 },
      { header: 'Stage / Venue', key: 'stageName', width: 24 },
      { header: 'Contestant / Group', key: 'candidateName', width: 30 },
      { header: 'Chest No', key: 'bib', width: 12 },
      { header: 'Grade', key: 'grade', width: 14 },
      { header: 'Prize Rank', key: 'prizeRank', width: 24 },
      { header: 'Published Date', key: 'publishedDate', width: 18 }
    ];

    rows.forEach((row, index) => {
      detailSheet.addRow({
        index: index + 1,
        competitionCode: row.competitionCode,
        competitionName: row.competitionName,
        categoryName: row.categoryName,
        type: row.type,
        stageName: row.stageName,
        candidateName: row.candidateName,
        bib: row.bib,
        grade: row.grade,
        prizeRank: rankLabel(row.rank),
        publishedDate: row.publishedDate
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    downloadBlob(new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }), filename.endsWith('.xlsx') ? filename : filename + '.xlsx');
  }

  static downloadPDF(
    rows: TeamResultExportRow[],
    teamName: string,
    teamCode: string,
    festivalName: string,
    institutionName: string,
    filename: string,
    theme?: Partial<PublicThemeSettings> | null
  ): void {
    const brand = resolvePrintBrand(theme, festivalName, institutionName);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 26;
    const widths = [60, 140, 160, 55, 90, 85, 80, 70];
    const labels = ['CODE', 'COMPETITION', 'CONTESTANT / GROUP', 'CHEST NO', 'CATEGORY / TYPE', 'STAGE', 'RANK', 'GRADE'];
    const wrap = (value: string, width: number, maxLines = 3): string[] =>
      (doc.splitTextToSize(value || '-', width) as string[]).slice(0, maxLines);
    const generatedDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    const drawHeader = (): number => {
      drawPdfFestivalBanner(doc, brand, {
        pageWidth,
        margin,
        subtitle: brand.institutionName + ' | TEAM RESULTS REGISTER',
        extraLine: teamName + ' (' + teamCode + ')',
        generatedLabel: 'Generated: ' + generatedDate,
        bannerHeight: 62,
      });

      const firstCount = rows.filter(r => r.rank === 1).length;
      const secondCount = rows.filter(r => r.rank === 2).length;
      const thirdCount = rows.filter(r => r.rank === 3).length;

      doc.setTextColor(...brand.surfaceRgb);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text('MY TEAM — PUBLISHED RESULTS', margin, 83);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(7.5);
      doc.text(rows.length + ' published team result entries', margin, 97);

      // Rounded KPI Summary Pill on right matching FESTIO dashboard chips
      const kpiText = `1st Place: ${firstCount}   ·   2nd Place: ${secondCount}   ·   3rd Place: ${thirdCount}`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      const kpiWidth = doc.getTextWidth(kpiText) + 22;
      doc.setFillColor(...brand.softTintRgb);
      doc.setDrawColor(...brand.borderStrongRgb);
      doc.roundedRect(pageWidth - margin - kpiWidth, 77, kpiWidth, 21, 4, 4, 'FD');
      doc.setTextColor(...brand.primaryRgb);
      doc.text(kpiText, pageWidth - margin - 11, 90, { align: 'right' });

      let x = margin;
      const headerY = 106;
      const headerHeight = 22;
      labels.forEach((label, index) => {
        doc.setFillColor(...brand.softTintRgb);
        doc.setDrawColor(...brand.borderStrongRgb);
        doc.rect(x, headerY, widths[index], headerHeight, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(...brand.surfaceRgb);
        const centered = [0, 3, 6, 7].includes(index);
        doc.text(label, centered ? x + widths[index] / 2 : x + 4, headerY + 14, { align: centered ? 'center' : 'left' });
        x += widths[index];
      });
      doc.setDrawColor(...brand.primaryRgb);
      doc.setLineWidth(1.5);
      doc.line(margin, headerY + headerHeight, pageWidth - margin, headerY + headerHeight);
      doc.setLineWidth(0.5);
      return headerY + headerHeight;
    };

    let y = drawHeader();
    rows.forEach((row, index) => {
      const cells = [
        wrap(row.competitionCode, widths[0] - 8),
        wrap(row.competitionName, widths[1] - 8, 4),
        wrap(row.candidateName, widths[2] - 8, 4),
        wrap(row.bib, widths[3] - 8, 2),
        wrap(row.categoryName + ' / ' + row.type, widths[4] - 8, 3),
        wrap(row.stageName, widths[5] - 8, 3),
        wrap(rankLabel(row.rank), widths[6] - 8, 3),
        wrap(row.grade, widths[7] - 8, 2)
      ];
      const maxLines = Math.max(...cells.map(cell => cell.length));
      const rowHeight = Math.max(30, maxLines * 8 + 10);
      if (y + rowHeight > pageHeight - 36) {
        doc.addPage();
        y = drawHeader();
      }

      let x = margin;
      cells.forEach((cell, columnIndex) => {
        doc.setFillColor(...(index % 2 === 0 ? ([255, 255, 255] as [number, number, number]) : brand.surfaceWashRgb));
        doc.setDrawColor(...brand.borderRgb);
        doc.rect(x, y, widths[columnIndex], rowHeight, 'FD');
        const centered = [0, 3, 6, 7].includes(columnIndex);
        doc.setFont('helvetica', columnIndex === 0 || columnIndex === 2 ? 'bold' : 'normal');
        doc.setFontSize(columnIndex === 2 ? 7.2 : 6.9);
        if (columnIndex === 0) doc.setTextColor(...brand.primaryRgb);
        else if (columnIndex === 2) doc.setTextColor(...brand.surfaceRgb);
        else doc.setTextColor(51, 65, 85);
        const fontSize = columnIndex === 2 ? 7.2 : 6.9;
        const textY = y + (rowHeight - cell.length * fontSize * 1.12) / 2 + fontSize;
        doc.text(cell, centered ? x + widths[columnIndex] / 2 : x + 4, textY, {
          align: centered ? 'center' : 'left',
          lineHeightFactor: 1.12
        });
        x += widths[columnIndex];
      });
      y += rowHeight;
    });

    const totalPages = doc.getNumberOfPages();
    for (let page = 1; page <= totalPages; page += 1) {
      doc.setPage(page);
      drawPdfFestivalFooter(doc, brand, {
        page,
        totalPages,
        margin,
        pageWidth,
        pageHeight,
        contextLabel: teamName + ' (' + teamCode + ')',
      });
    }

    doc.save(filename.endsWith('.pdf') ? filename : safeFilename(teamCode || teamName) + '_Team_Results_A4.pdf');
  }
}
