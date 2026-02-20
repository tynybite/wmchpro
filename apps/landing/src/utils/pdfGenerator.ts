import jsPDF from 'jspdf';

interface ReceiptData {
  applicationId: string;
  paymentId: string;
  amount: number;
  date: string;
  applicantJson: {
    fullName: string;
    email: string;
    phone: string;
    program: string;
    session: string;
  };
}

export const generateApplicationPDF = (data: ReceiptData) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  
  // -- Header --
  doc.setFontSize(22);
  doc.setTextColor(26, 68, 51); // #1A4433 (Deep Green)
  doc.text('Wadeh Medical College & Hospital', pageWidth / 2, 20, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text('Application Fee Receipt & Acknowledgement', pageWidth / 2, 26, { align: 'center' });

  // -- Divider --
  doc.setDrawColor(200);
  doc.line(20, 32, pageWidth - 20, 32);

  let y = 45;
  const leftX = 20;

  // -- Payment Status --
  doc.setFontSize(14);
  doc.setTextColor(0, 128, 0); // Green
  doc.text('PAYMENT SUCCESSFUL', pageWidth / 2, y, { align: 'center' });
  y += 10;

  // -- Details Section --
  doc.setFontSize(12);
  doc.setTextColor(0);

  const addRow = (label: string, value: string | number) => {
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, leftX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`${value}`, leftX + 50, y);
    y += 8;
  };

  addRow('Application ID', data.applicationId);
  addRow('Payment ID', data.paymentId);
  addRow('Amount Paid', `INR ${data.amount}`);
  addRow('Date', data.date);
  
  y += 5;
  doc.line(20, y, pageWidth - 20, y);
  y += 10;

  // -- Applicant Info --
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Applicant Details', leftX, y);
  y += 10;

  doc.setFontSize(12);
  addRow('Full Name', data.applicantJson.fullName);
  addRow('Email', data.applicantJson.email);
  addRow('Phone', data.applicantJson.phone);
  addRow('Program', data.applicantJson.program.toUpperCase());
  addRow('Session', data.applicantJson.session);

  // -- Footer --
  const footerY = 270;
  doc.setFontSize(9);
  doc.setTextColor(128);
  doc.text('This is a computer generated receipt.', pageWidth / 2, footerY, { align: 'center' });
  doc.text('Wadeh Medical College & Hospital', pageWidth / 2, footerY + 5, { align: 'center' });

  // Save
  doc.save(`WMCH_Receipt_${data.applicationId}.pdf`);
};
