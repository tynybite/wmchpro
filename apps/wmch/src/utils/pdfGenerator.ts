import jsPDF, { GState } from 'jspdf';
import QRCode from 'qrcode';

// ── Types ────────────────────────────────────────────────────────────────────

export interface ReceiptData {
  applicationId: string;
  paymentId: string;
  amount: number;
  date: string;
  applicantJson: {
    fullName: string;
    email: string;
    phone: string;
    programName: string;
    session: string;
    dob: string;
    gender: string;
    fatherName: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    qualification: string;
    board: string;
    passingYear: string;
    percentage: string;
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Fetch an image and return a COMPRESSED JPEG base64 data-url.
 * Dramatically reduces file size (710KB PNG → ~15KB JPEG).
 */
async function loadAndCompressLogo(url: string, maxDim = 120): Promise<string> {
  const res = await fetch(url);
  const blob = await res.blob();
  const bmp = await createImageBitmap(blob);

  let w = bmp.width, h = bmp.height;
  const ratio = Math.min(maxDim / w, maxDim / h, 1);
  w = Math.round(w * ratio);
  h = Math.round(h * ratio);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  
  // Fill white background to prevent transparent PNGs from turning black
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  return canvas.toDataURL('image/jpeg', 0.85); // JPEG at 85% quality — tiny
}

/** Generate a QR code as a base64 PNG data-url */
async function generateQR(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 200,
    margin: 1,
    color: { dark: '#1A4433', light: '#FFFFFF' },
    errorCorrectionLevel: 'M',
  });
}

/** Convert number to words (Indian currency, up to lakhs) */
function amountInWords(n: number): string {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  if (n === 0) return 'Zero';
  if (n < 0) return 'Minus ' + amountInWords(-n);

  let words = '';
  if (Math.floor(n / 100000) > 0) { words += amountInWords(Math.floor(n / 100000)) + ' Lakh '; n %= 100000; }
  if (Math.floor(n / 1000) > 0)   { words += amountInWords(Math.floor(n / 1000)) + ' Thousand '; n %= 1000; }
  if (Math.floor(n / 100) > 0)    { words += ones[Math.floor(n / 100)] + ' Hundred '; n %= 100; }
  if (n > 0) {
    if (n < 20) { words += ones[n]; }
    else { words += tens[Math.floor(n / 10)]; if (n % 10 > 0) words += '-' + ones[n % 10]; }
  }
  return words.trim();
}

function capitalize(s: string | undefined): string {
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ── Colors ───────────────────────────────────────────────────────────────────

const GREEN = { r: 26, g: 68, b: 51 };
const DARK  = { r: 30, g: 30, b: 30 };
const GRAY  = { r: 100, g: 100, b: 100 };
const LGRAY = { r: 200, g: 200, b: 200 };
const WHITE = { r: 255, g: 255, b: 255 };
const TABLE_HEAD_BG = GREEN;
const TABLE_ALT_BG  = { r: 245, g: 250, b: 247 };

const M = 18; // margin

// ── Main Generator ───────────────────────────────────────────────────────────

export const generateApplicationPDF = async (data: ReceiptData) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const cw = pw - M * 2;

  // ── Load compressed logo + QR in parallel ──────────────────────────────────
  const a = data.applicantJson;
  const qrPayload = JSON.stringify({
    id: data.applicationId,
    name: a.fullName,
    program: a.programName,
    session: a.session,
    amount: data.amount,
    paymentId: data.paymentId,
    date: data.date,
    phone: a.phone,
    email: a.email,
  });

  const [logoData, qrData] = await Promise.all([
    loadAndCompressLogo('/college.webp', 100).catch(() => null),
    generateQR(qrPayload).catch(() => null),
  ]);

  // ── Double-line page border ────────────────────────────────────────────────
  doc.setDrawColor(GREEN.r, GREEN.g, GREEN.b);
  doc.setLineWidth(0.8);
  doc.rect(M - 6, 8, cw + 12, ph - 16);
  doc.setLineWidth(0.3);
  doc.rect(M - 4, 10, cw + 8, ph - 20);

  let y = 18;

  // ═══════════════════════════════════════════════════════════════════════════
  // HEADER — letterhead with logo + college details
  // ═══════════════════════════════════════════════════════════════════════════

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(GREEN.r, GREEN.g, GREEN.b);
  const titleText = 'WADEH MEDICAL COLLEGE & HOSPITAL';

  if (logoData) {
    const textW = doc.getTextWidth(titleText);
    const logoH = 16;
    const logoW = 16;
    const gap = 4;
    const totalW = logoW + gap + textW;
    const startX = pw / 2 - totalW / 2;

    doc.addImage(logoData, 'JPEG', startX, y, logoW, logoH);
    // Draw text vertically aligned with the logo
    doc.text(titleText, startX + logoW + gap, y + 11.5);
    y += 20;
  } else {
    doc.text(titleText, pw / 2, y + 10, { align: 'center' });
    y += 16;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(GRAY.r, GRAY.g, GRAY.b);
  doc.text('Nalhati, Nazrul Palli near Jumma Masjid, Birbhum, West Bengal — 731243', pw / 2, y, { align: 'center' });
  y += 4;

  doc.setFontSize(7.5);
  doc.text('Email: admissions@wadeh.in  |  Phone: 9564400943  |  www.wadeh.in', pw / 2, y, { align: 'center' });
  y += 4;

  // Double divider
  doc.setDrawColor(GREEN.r, GREEN.g, GREEN.b);
  doc.setLineWidth(0.6);
  doc.line(M, y, pw - M, y);
  doc.setLineWidth(0.2);
  doc.line(M, y + 1.2, pw - M, y + 1.2);
  y += 6;

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(DARK.r, DARK.g, DARK.b);
  doc.text('APPLICATION FEE RECEIPT', pw / 2, y, { align: 'center' });
  y += 5;

  // Receipt number + date
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(GRAY.r, GRAY.g, GRAY.b);
  const receiptNo = `WMCH/${new Date().getFullYear()}-${(new Date().getFullYear() + 1).toString().slice(2)}/${data.applicationId.slice(0, 8).toUpperCase()}`;
  doc.text(`Serial No: ${receiptNo}`, pw - M, y, { align: 'right' });
  doc.text(`Date: ${data.date}`, M, y);
  y += 8;

  // ═══════════════════════════════════════════════════════════════════════════
  // WATERMARK — faint logo behind content
  // ═══════════════════════════════════════════════════════════════════════════

  if (logoData) {
    const gState = new GState({ opacity: 0.05 });
    doc.saveGraphicsState();
    doc.setGState(gState);
    doc.addImage(logoData, 'JPEG', pw / 2 - 40, ph / 2 - 30, 80, 80);
    doc.restoreGraphicsState();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION A — Transaction Details
  // ═══════════════════════════════════════════════════════════════════════════

  y = sectionHead(doc, 'A. TRANSACTION DETAILS', M, y, cw);
  y = table(doc, [
    ['Application ID', data.applicationId],
    ['Razorpay Payment ID', data.paymentId],
    ['Amount (₹)', `₹ ${data.amount.toLocaleString('en-IN')}`],
    ['Amount in Words', `Rupees ${amountInWords(data.amount)} Only`],
    ['Payment Date', data.date],
    ['Payment Mode', 'Online (Razorpay)'],
    ['Status', 'PAID'],
  ], M, y, cw);
  y += 6;

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION B — Candidate Particulars
  // ═══════════════════════════════════════════════════════════════════════════

  y = sectionHead(doc, 'B. CANDIDATE PARTICULARS', M, y, cw);
  const fullAddr = [a.address, a.city, a.state, a.pincode].filter(Boolean).join(', ');
  y = table(doc, [
    ['Full Name', a.fullName || '—'],
    ["Father's Name", a.fatherName || '—'],
    ['Date of Birth', a.dob || '—'],
    ['Gender', capitalize(a.gender) || '—'],
    ['Email', a.email || '—'],
    ['Phone', a.phone || '—'],
    ['Complete Address', fullAddr || '—'],
  ], M, y, cw);
  y += 6;

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION C — Programme Applied
  // ═══════════════════════════════════════════════════════════════════════════

  y = sectionHead(doc, 'C. PROGRAMME APPLIED', M, y, cw);
  y = table(doc, [
    ['Qualification', capitalize(a.qualification) || '—'],
    ['Board / University', a.board || '—'],
    ['Year of Passing', a.passingYear || '—'],
    ['Percentage / CGPA', a.percentage || '—'],
    ['Programme Name', a.programName || '—'],
    ['Academic Session', a.session || '—'],
  ], M, y, cw);

  // ═══════════════════════════════════════════════════════════════════════════
  // FOOTER — QR code (left) + Signatory (right) + Disclaimer (bottom)
  // ═══════════════════════════════════════════════════════════════════════════

  const footerY = ph - 52;

  doc.setDrawColor(LGRAY.r, LGRAY.g, LGRAY.b);
  doc.setLineWidth(0.3);
  doc.line(M, footerY, pw - M, footerY);

  // -- Left: QR Code with all details --
  if (qrData) {
    const qrSize = 28;
    doc.addImage(qrData, 'PNG', M + 4, footerY + 3, qrSize, qrSize);
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(GRAY.r, GRAY.g, GRAY.b);
    doc.text('Scan to verify', M + 4 + qrSize / 2, footerY + qrSize + 6, { align: 'center' });
  }

  // -- Right: Authorized Signatory --
  const sigX = pw - M - 45;
  doc.setDrawColor(DARK.r, DARK.g, DARK.b);
  doc.setLineWidth(0.3);
  doc.line(sigX, footerY + 28, sigX + 45, footerY + 28);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(DARK.r, DARK.g, DARK.b);
  doc.text('Authorized Signatory', sigX + 22.5, footerY + 33, { align: 'center' });

  // -- Bottom disclaimer --
  doc.setFontSize(6.5);
  doc.setTextColor(GRAY.r, GRAY.g, GRAY.b);
  doc.setFont('helvetica', 'italic');
  doc.text(
    'This is a computer-generated document and does not require a physical signature. Fees paid are non-refundable.',
    pw / 2, ph - 14, { align: 'center' },
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.text('Wadeh Medical College & Hospital  •  www.wadeh.in', pw / 2, ph - 10, { align: 'center' });

  // ── Save ───────────────────────────────────────────────────────────────────
  doc.save(`WMCH_Receipt_${data.applicationId.slice(0, 8)}.pdf`);
};

// ═══════════════════════════════════════════════════════════════════════════════
// Drawing Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function sectionHead(doc: jsPDF, title: string, x: number, y: number, w: number): number {
  doc.setFillColor(TABLE_HEAD_BG.r, TABLE_HEAD_BG.g, TABLE_HEAD_BG.b);
  doc.rect(x, y, w, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(WHITE.r, WHITE.g, WHITE.b);
  doc.text(title, x + 4, y + 5);
  return y + 7;
}

function table(doc: jsPDF, rows: string[][], x: number, y: number, w: number): number {
  const labelW = w * 0.35;
  const valueW = w - labelW;
  const rowH = 7;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const isAlt = i % 2 === 0;

    // Check for multi-line value
    const maxValW = valueW - 6;
    doc.setFontSize(8);
    const lines = doc.splitTextToSize(row[1], maxValW);
    const h = lines.length > 1 ? rowH + (lines.length - 1) * 4 : rowH;

    // Background
    if (isAlt) {
      doc.setFillColor(TABLE_ALT_BG.r, TABLE_ALT_BG.g, TABLE_ALT_BG.b);
      doc.rect(x, y, w, h, 'F');
    }

    // Borders
    doc.setDrawColor(LGRAY.r, LGRAY.g, LGRAY.b);
    doc.setLineWidth(0.15);
    doc.rect(x, y, labelW, h);
    doc.rect(x + labelW, y, valueW, h);

    // Label
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(DARK.r, DARK.g, DARK.b);
    doc.text(row[0], x + 3, y + 5);

    // Value
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(DARK.r + 20, DARK.g + 20, DARK.b + 20);
    doc.text(lines, x + labelW + 3, y + 5);

    y += h;
  }
  return y;
}
