import jsPDF from 'jspdf';

interface ReceiptData {
  receiptNumber: string;
  amount: number;
  paymentMode: string;
  date: Date;
  studentName: string;
  rollNumber: string;
  batchName: string;
  enrollmentNumber: string;
  accountName: string;
  semester: number | null;
  installmentName: string | null;
  reference?: string;
  feeItems?: Array<{ name: string; category: string; amount: number }>;
}

const fmtAmt = (n: number) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const fmtDate = (d: Date) => d.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
const fmtTime = (d: Date) => d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export async function generateReceiptPdf(data: ReceiptData): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const w = doc.internal.pageSize.getWidth();
  const margin = 12;
  const contentW = w - margin * 2;
  let y = 0;

  // Colors
  const green1 = [12, 46, 31] as const;
  const green2 = [26, 92, 58] as const;
  const muted = [107, 114, 128] as const;
  const textColor = [26, 26, 26] as const;

  // ── Header bar ──
  doc.setFillColor(...green1);
  doc.rect(0, 0, w, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Wadeh Medical College & Hospital', w / 2, 10, { align: 'center' });

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(255, 255, 255, 0.65);
  doc.text('FEE PAYMENT RECEIPT', w / 2, 16, { align: 'center' });

  doc.setFontSize(8);
  doc.setTextColor(110, 231, 183);
  doc.text('Payment Confirmed', w / 2, 23, { align: 'center' });

  y = 32;

  // ── Receipt number bar ──
  doc.setFillColor(248, 246, 240);
  doc.rect(0, y, w, 10, 'F');
  doc.setFontSize(6);
  doc.setTextColor(...muted);
  doc.text('RECEIPT NUMBER', margin, y + 6);
  doc.setFontSize(9);
  doc.setTextColor(...green1);
  doc.setFont('courier', 'bold');
  doc.text(data.receiptNumber, w - margin, y + 6, { align: 'right' });
  y += 14;

  // ── Amount hero ──
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...muted);
  doc.text('AMOUNT PAID', w / 2, y, { align: 'center' });
  y += 6;

  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...green1);
  doc.text(fmtAmt(data.amount), w / 2, y, { align: 'center' });
  y += 7;

  doc.setFontSize(8);
  doc.setTextColor(5, 150, 105);
  doc.text(data.paymentMode, w / 2, y, { align: 'center' });
  y += 6;

  // Dashed line
  doc.setDrawColor(229, 231, 235);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, w - margin, y);
  doc.setLineDashPattern([], 0);
  y += 6;

  // ── Helper: section title ──
  const sectionTitle = (title: string) => {
    doc.setFontSize(6);
    doc.setTextColor(...muted);
    doc.setFont('helvetica', 'bold');
    doc.text(title, margin, y);
    y += 2;
    doc.setDrawColor(229, 231, 235);
    doc.line(margin, y, w - margin, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
  };

  // ── Helper: info row ──
  const infoRow = (label: string, value: string) => {
    doc.setFontSize(7);
    doc.setTextColor(...muted);
    doc.text(label, margin, y);
    doc.setTextColor(...textColor);
    doc.setFont('helvetica', 'bold');
    doc.text(value || '—', margin + 40, y);
    doc.setFont('helvetica', 'normal');
    y += 5;
  };

  // ── Student Details ──
  sectionTitle('STUDENT DETAILS');
  if (data.studentName) infoRow('Student Name', data.studentName);
  if (data.rollNumber) infoRow('Roll Number', data.rollNumber);
  if (data.batchName) infoRow('Batch', data.batchName);
  if (data.enrollmentNumber) infoRow('Enrollment', data.enrollmentNumber);
  y += 3;

  // ── Payment Details ──
  sectionTitle('PAYMENT DETAILS');
  infoRow('Fee Account', `${data.accountName}${data.semester ? ` (Sem ${data.semester})` : ''}`);
  infoRow(data.installmentName ? 'Installment' : 'Category', data.installmentName || 'General Payment');
  infoRow('Payment Date', fmtDate(data.date));
  infoRow('Time', fmtTime(data.date));
  if (data.reference) infoRow('Reference', data.reference);
  y += 3;

  // ── Fee Breakdown Table ──
  if (data.feeItems && data.feeItems.length > 0) {
    sectionTitle('FEE BREAKDOWN');

    // Table header
    doc.setFontSize(6);
    doc.setTextColor(...muted);
    doc.text('Component', margin, y);
    doc.text('Category', margin + 55, y);
    doc.text('Amount', w - margin, y, { align: 'right' });
    y += 2;
    doc.setDrawColor(229, 231, 235);
    doc.line(margin, y, w - margin, y);
    y += 4;

    // Table rows
    doc.setFontSize(7);
    for (const item of data.feeItems) {
      doc.setTextColor(...textColor);
      doc.text(item.name, margin, y);
      doc.setTextColor(...muted);
      doc.text(item.category, margin + 55, y);
      doc.setTextColor(...textColor);
      doc.setFont('courier', 'normal');
      doc.text(fmtAmt(item.amount), w - margin, y, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      y += 5;
    }
    y += 3;
  }

  // ── Footer ──
  const footerY = doc.internal.pageSize.getHeight() - 12;
  doc.setFillColor(...green1);
  doc.rect(0, footerY, w, 12, 'F');

  doc.setFontSize(6);
  doc.setTextColor(255, 255, 255, 0.45);
  doc.text('Wadeh Medical College & Hospital • Budgam, Kashmir', w / 2, footerY + 5, { align: 'center' });
  doc.text(`Computer-generated receipt • No signature required • ${fmtDate(new Date())}`, w / 2, footerY + 9, { align: 'center' });

  return doc.output('blob');
}
