import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AttendanceRecord, Employee } from '../types';
import { formatTimeDisplay, ORGANIZATION_NAME } from '../utils/dateAndImage';

export interface PdfReportOptions {
  records: AttendanceRecord[];
  employees: Employee[];
  dateLabel: string;
  generatedBy?: string;
  spreadsheetUrl?: string;
}

export function buildAttendancePdf(options: PdfReportOptions): {
  doc: jsPDF;
  blob: Blob;
  filename: string;
} {
  const { records, employees, dateLabel, generatedBy } = options;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header band
  doc.setFillColor(15, 30, 46); // #0F1E2E
  doc.rect(0, 0, pageWidth, 72, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(ORGANIZATION_NAME.toUpperCase(), 36, 33);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(`Employee Attendance Report  ·  Period: ${dateLabel}`, 36, 52);

  doc.setFontSize(9);
  doc.text(
    `Generated: ${new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}${
      generatedBy ? `  ·  By: ${generatedBy}` : ''
    }`,
    pageWidth - 36,
    52,
    { align: 'right' }
  );

  // Summary metrics bar
  const totalActive = employees.filter((e) => e.status === 'Active').length;
  const presentCount = records.filter((r) => r.status === 'Present').length;
  const lateCount = records.filter((r) => r.status === 'Late').length;
  const absentCount = records.filter((r) => r.status === 'Absent').length;
  const totalHours = records.reduce((sum, r) => sum + (Number(r.hours) || 0), 0);

  const summaryItems = [
    { label: 'Active Staff', value: String(totalActive) },
    { label: 'Present Entries', value: String(presentCount) },
    { label: 'Late Arrivals', value: String(lateCount) },
    { label: 'Absent', value: String(absentCount) },
    { label: 'Total Entries', value: String(records.length) },
    { label: 'Total Hours', value: `${totalHours.toFixed(1)} h` },
  ];

  const boxWidth = (pageWidth - 72 - (summaryItems.length - 1) * 10) / summaryItems.length;
  summaryItems.forEach((item, idx) => {
    const x = 36 + idx * (boxWidth + 10);
    doc.setFillColor(246, 247, 249);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 88, boxWidth, 46, 4, 4, 'FD');

    doc.setTextColor(75, 85, 99);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(item.label, x + 10, 105);

    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(item.value, x + 10, 124);
  });

  // Tabular ledger
  const bodyRows = records.map((r, i) => [
    String(i + 1),
    r.date,
    r.employeeCode,
    r.employeeName,
    r.role,
    r.shift,
    formatTimeDisplay(r.checkIn),
    formatTimeDisplay(r.checkOut),
    r.hours > 0 ? r.hours.toFixed(2) : '—',
    r.status,
    r.method || 'Manual Entry',
    r.notes || '—',
  ]);

  autoTable(doc, {
    startY: 150,
    head: [
      [
        '#',
        'Date',
        'Code',
        'Employee Name',
        'Role',
        'Shift',
        'Check-In',
        'Check-Out',
        'Hours',
        'Status',
        'Method',
        'Notes',
      ],
    ],
    body: bodyRows.length
      ? bodyRows
      : [['—', '—', '—', 'No attendance records found for the selected period.', '—', '—', '—', '—', '—', '—', '—', '—']],
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 5,
      textColor: [31, 41, 55],
      lineColor: [229, 231, 235],
      lineWidth: 0.5,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [13, 122, 95], // #0D7A5F
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
    columnStyles: {
      0: { cellWidth: 24, halign: 'center' },
      1: { cellWidth: 60 },
      2: { cellWidth: 52 },
      8: { halign: 'right', cellWidth: 42 },
      9: { cellWidth: 56 },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 9) {
        const val = String(data.cell.raw);
        if (val === 'Present') data.cell.styles.textColor = [13, 122, 95];
        else if (val === 'Late') data.cell.styles.textColor = [180, 83, 9];
        else if (val === 'Absent') data.cell.styles.textColor = [185, 28, 28];
      }
    },
    margin: { left: 36, right: 36, bottom: 72 },
  });

  // Add signature blocks + page footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(209, 213, 219);
    doc.line(36, pageHeight - 48, 220, pageHeight - 48);
    doc.line(pageWidth - 220, pageHeight - 48, pageWidth - 36, pageHeight - 48);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(107, 114, 128);
    doc.text('Station Manager Signature', 36, pageHeight - 36);
    doc.text('Verified By / Operations Director', pageWidth - 220, pageHeight - 36);
    doc.text(
      `${ORGANIZATION_NAME}  ·  Page ${p} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 20,
      { align: 'center' }
    );
  }

  const safeDate = dateLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const filename = `Haider_Jamal_Attendance_${safeDate}.pdf`;
  const blob = doc.output('blob');
  return { doc, blob, filename };
}

export function downloadAttendancePdf(options: PdfReportOptions): string {
  const { doc, filename } = buildAttendancePdf(options);
  doc.save(filename);
  return filename;
}
