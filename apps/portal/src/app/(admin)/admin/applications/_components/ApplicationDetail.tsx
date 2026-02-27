"use client";
import React, { useState } from 'react';
import { CheckCircle, XCircle, FileText, User, GraduationCap, BookOpen, MapPin, Eye, Download, Printer, X, Image as ImageIcon } from 'lucide-react';
import type { Application } from '@wmchpro/types';
import { clientApi } from '@/lib/api-client';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
const STEP_LABELS = ['Personal Info', 'Education & Program', 'Documents', 'Review','Payment'];

interface DocRecord {
  fieldName: string;
  fileName: string;
  originalName?: string;
  mimeType?: string;
  size?: number;
  url: string;
  folderName?: string;
  uploadedAt?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ApplicationDetail({ application }: { application: Application }) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [lightboxDoc, setLightboxDoc] = useState<DocRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<'approve' | 'reject' | null>(null);
  const [approvalPreview, setApprovalPreview] = useState<{ rollNumber: string; batchName: string; programName: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Read documents from application.documents (JSON array from upload endpoint)
  const documents: DocRecord[] = Array.isArray((application as any).documents)
    ? (application as any).documents
    : [];

  const getDocUrl = (doc: DocRecord) => `${API_URL}${doc.url}`;

  const handlePrint = (doc: DocRecord) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Print Document - ${doc.fieldName}</title>
          <style>
            body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background-color: #fff; }
            img { max-width: 100%; max-height: 100vh; object-fit: contain; }
            @media print {
              @page { margin: 0; }
              body { margin: 0; }
            }
          </style>
        </head>
        <body>
          <img src="${getDocUrl(doc)}" alt="Document" onload="window.print(); window.close();" />
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleActionClick = async (action: 'approve' | 'reject') => {
    setApprovalPreview(null);
    setConfirmAction(action);

    if (action === 'approve') {
      setPreviewLoading(true);
      try {
        const res = await clientApi.get<{ rollNumber: string; batchName: string; programName: string }>(
          `/applications/${application.id}/preview-approval`
        );
        if (res.success && res.data) {
          setApprovalPreview(res.data);
        }
      } catch {
        // Preview failed — non-critical, modal still works
      } finally {
        setPreviewLoading(false);
      }
    }
  };

  const executeAction = async () => {
    if (!confirmAction) return;
    
    setIsProcessing(true);
    setActionMessage(null);

    const action = confirmAction;
    setConfirmAction(null);

    try {
      const response = await clientApi.post(`/applications/${application.id}/${action}`, {});

      if (!response.success) throw new Error(response.error || 'Action failed');

      setActionMessage({ type: 'success', text: `Application ${action}d successfully!` });
      window.location.reload();
    } catch (error: any) {
      setActionMessage({ type: 'error', text: error.message });
    } finally {
      setIsProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { bg: string; text: string; label: string }> = {
      draft: { bg: 'bg-surface-2', text: 'text-foreground', label: 'Draft' },
      submitted: { bg: 'bg-surface-2', text: 'text-foreground', label: 'Submitted' },
      reviewing: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Under Review' },
      approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved' },
      rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected' },
    };
    const s = map[status.toLowerCase()] || map.draft;
    return <span className={`px-3 py-1 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}>{s.label}</span>;
  };

  const stepData = application.stepData as Record<string, any> || {};
  const personal = stepData.personalInfo || {};
  const education = stepData.education || {};
  const programChoice = stepData.programChoice || {};

  function handleAction(arg0: string): void {
    throw new Error('Function not implemented.');
  }

  return (
    <div className="space-y-6">
      {/* Lightbox Modal */}
      {lightboxDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setLightboxDoc(null)}
        >
          <div
            className="relative bg-surface rounded-2xl shadow-2xl max-w-4xl max-h-[90vh] w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <div>
                <h4 className="text-sm font-semibold text-foreground">{lightboxDoc.fieldName}</h4>
                {lightboxDoc.size && (
                  <p className="text-xs text-muted">{formatBytes(lightboxDoc.size)}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={getDocUrl(lightboxDoc)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg hover:bg-surface-2 text-muted hover:text-foreground transition-colors"
                  title="Open in new tab"
                >
                  <Eye className="w-4 h-4" />
                </a>
                <a
                  href={getDocUrl(lightboxDoc)}
                  download={lightboxDoc.originalName || lightboxDoc.fileName}
                  className="p-2 rounded-lg hover:bg-surface-2 text-muted hover:text-foreground transition-colors"
                  title="Download"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button
                  onClick={() => handlePrint(lightboxDoc)}
                  className="p-2 rounded-lg hover:bg-surface-2 text-muted hover:text-foreground transition-colors"
                  title="Print"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setLightboxDoc(null)}
                  className="p-2 rounded-lg hover:bg-red-50 text-muted hover:text-red-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 flex items-center justify-center overflow-auto max-h-[calc(90vh-60px)] bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getDocUrl(lightboxDoc)}
                alt={lightboxDoc.fieldName}
                className="max-w-full max-h-[75vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-surface shadow rounded-xl p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {application.applicantName || 'Unknown Applicant'}
            {application.program && (
              <span className="ml-3 inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-primary-50 text-primary-700 border border-primary-200 align-middle">
                {application.program.name} ({application.program.shortName})
              </span>
            )}
          </h2>
          <p className="text-sm text-muted mt-1">
            {application.applicantEmail} • {application.applicantPhone}
          </p>
          <p className="text-xs text-muted mt-1">
            Applied {new Date(application.createdAt).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {getStatusBadge(application.status)}
        </div>
      </div>

      {/* Step Progress */}
      <div className="bg-surface shadow rounded-xl p-6">
        <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">Application Progress</h3>
        <div className="flex items-center gap-1">
          {STEP_LABELS.map((label, i) => {
            // For completed/decided applications, all steps are done
            const isFullyComplete = ['SUBMITTED', 'APPROVED', 'REJECTED'].includes(application.status);
            const completed = isFullyComplete || (application.currentStep || 0) > i;
            const current = !isFullyComplete && (application.currentStep || 0) === i;
            return (
              <React.Fragment key={label}>
                <div className="flex flex-col items-center flex-1">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                    completed ? 'bg-primary-500 text-white' :
                    current ? 'bg-surface-20 text-foreground ring-4 ring-border' :
                    'bg-surface-2 text-muted'
                  }`}>
                    {completed ? '✓' : i + 1}
                  </div>
                  <span className={`text-xs mt-1 text-center ${completed ? 'text-primary-600 font-medium' : 'text-muted'}`}>
                    {label}
                  </span>
                </div>
                {i < STEP_LABELS.length - 1 && (
                  <div className={`flex-1 h-0.5 -mt-4 ${completed ? 'bg-primary-400' : 'bg-surface-2'}`}></div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {actionMessage && (
        <div className={`p-4 rounded-xl ${actionMessage.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
          {actionMessage.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-6">

          {/* Personal Information */}
          <div className="bg-surface shadow rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center gap-2">
              <User className="w-5 h-5 text-muted" />
              <h3 className="text-base font-semibold text-foreground">Personal Information</h3>
            </div>
            <dl className="divide-y divide-gray-100">
              {[
                ['Full Name', application.applicantName || personal.fullName],
                ['Father\'s Name', personal.fatherName],
                ['Email', application.applicantEmail || personal.email],
                ['Phone', application.applicantPhone || personal.phone],
                ['Date of Birth', personal.dob],
                ['Gender', personal.gender],
              ].filter(([, v]) => v).map(([label, value]) => (
                <div key={label} className="px-6 py-3 grid grid-cols-3 gap-4">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="text-sm text-foreground col-span-2 capitalize">{value}</dd>
                </div>
              ))}
              {personal.address && (
                <div className="px-6 py-3 grid grid-cols-3 gap-4">
                  <dt className="text-sm text-muted flex items-center gap-1"><MapPin className="w-3 h-3" /> Address</dt>
                  <dd className="text-sm text-foreground col-span-2">
                    {personal.address}, {personal.city}, {personal.state} — {personal.pincode}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Education */}
          {(education.qualification || education.board) && (
            <div className="bg-surface shadow rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-border flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-muted" />
                <h3 className="text-base font-semibold text-foreground">Education</h3>
              </div>
              <dl className="divide-y divide-gray-100">
                {[
                  ['Qualification', education.qualification],
                  ['Board / University', education.board],
                  ['Year of Passing', education.passingYear],
                  ['Percentage / CGPA', education.percentage],
                ].filter(([, v]) => v).map(([label, value]) => (
                  <div key={label} className="px-6 py-3 grid grid-cols-3 gap-4">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="text-sm text-foreground col-span-2">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Program Choice */}
          {(programChoice.program || programChoice.session) && (
            <div className="bg-surface shadow rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-border flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-muted" />
                <h3 className="text-base font-semibold text-foreground">Program Selection</h3>
              </div>
              <dl className="divide-y divide-gray-100">
                {[
                  ['Program', (programChoice.program || '').toUpperCase()],
                  ['Session', programChoice.session],
                ].filter(([, v]) => v).map(([label, value]) => (
                  <div key={label} className="px-6 py-3 grid grid-cols-3 gap-4">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="text-sm text-foreground col-span-2 font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Documents */}
          <div className="bg-surface shadow rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center gap-2">
              <FileText className="w-5 h-5 text-muted" />
              <h3 className="text-base font-semibold text-foreground">Uploaded Documents</h3>
              {documents.length > 0 && (
                <span className="ml-auto text-xs text-muted bg-surface-2 px-2 py-0.5 rounded-full">{documents.length} files</span>
              )}
            </div>

            {documents.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5">
                {documents.map((doc, i) => (
                  <div
                    key={i}
                    className="group border border-border rounded-xl overflow-hidden hover:border-primary-300 hover:shadow-md transition-all cursor-pointer"
                    onClick={() => setLightboxDoc(doc)}
                  >
                    {/* Thumbnail */}
                    <div className="relative h-40 bg-gray-50 flex items-center justify-center overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getDocUrl(doc)}
                        alt={doc.fieldName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          // If image fails to load, show icon fallback
                          const target = e.currentTarget;
                          target.style.display = 'none';
                          target.parentElement?.classList.add('fallback-shown');
                        }}
                      />
                      <div className="hidden fallback-shown:flex absolute inset-0 items-center justify-center bg-surface-2">
                        <ImageIcon className="w-10 h-10 text-muted" />
                      </div>
                      {/* Hover overlay */}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                        <Eye className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
                      </div>
                    </div>

                    {/* Info */}
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{doc.fieldName}</p>
                        <p className="text-xs text-muted truncate">
                          {doc.size ? formatBytes(doc.size) : doc.fileName}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={getDocUrl(doc)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 rounded-lg hover:bg-surface-2 text-muted hover:text-foreground transition-colors"
                          title="Open in new tab"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={getDocUrl(doc)}
                          download={doc.originalName || doc.fileName}
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 rounded-lg hover:bg-surface-2 text-muted hover:text-foreground transition-colors"
                          title="Download"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-6 py-10 text-center">
                <ImageIcon className="w-10 h-10 text-muted mx-auto mb-3 opacity-50" />
                <p className="text-sm text-muted">No documents uploaded yet.</p>
              </div>
            )}

            {documents.length > 0 && (
              <div className="px-6 py-3 bg-surface-2 border-t border-border">
                <p className="text-xs text-muted">
                  Documents stored on server · Click any document to preview
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Actions */}
        <div className="space-y-6">
          <div className="bg-surface shadow rounded-xl p-6">
            <h3 className="text-base font-semibold text-foreground mb-4">Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => handleActionClick('approve')}
                disabled={isProcessing || ['APPROVED', 'REJECTED'].includes(application.status.toUpperCase())}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <CheckCircle className="w-4 h-4" />
                {application.status.toUpperCase() === 'APPROVED' ? 'Already Approved' : 'Approve & Enroll'}
              </button>
              <button
                onClick={() => handleActionClick('reject')}
                disabled={isProcessing || ['APPROVED', 'REJECTED'].includes(application.status.toUpperCase())}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <XCircle className="w-4 h-4" />
                {application.status.toUpperCase() === 'REJECTED' ? 'Already Rejected' : 'Reject Application'}
              </button>
            </div>
          </div>

          {/* Payment Info */}
          {(application.paymentId || application.feeAmount > 0) && (
            <div className="bg-surface shadow rounded-xl p-6">
              <h3 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                Payment Details
              </h3>
              <dl className="space-y-3">
                {application.paymentId && (
                  <div>
                    <dt className="text-xs text-muted uppercase tracking-wider">Payment ID</dt>
                    <dd className="text-sm font-mono text-foreground mt-0.5">{application.paymentId}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-muted uppercase tracking-wider">Amount Paid</dt>
                  <dd className="text-lg font-bold text-green-600 mt-0.5">₹{application.feeAmount || 0}</dd>
                </div>
                {application.couponCode && (
                  <div>
                    <dt className="text-xs text-muted uppercase tracking-wider">Coupon Used</dt>
                    <dd className="mt-0.5">
                      <span className="inline-flex items-center px-2.5 py-1 bg-surface-2 text-foreground rounded-full text-xs font-mono font-bold">
                        {application.couponCode}
                      </span>
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-muted uppercase tracking-wider">Status</dt>
                  <dd className="mt-0.5">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                      application.paymentId
                        ? 'bg-green-50 text-green-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${application.paymentId ? 'bg-green-500' : 'bg-amber-400'}`}></span>
                      {application.paymentId ? 'Paid' : 'Pending'}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {/* Meta Info */}
          <div className="bg-surface shadow rounded-xl p-6">
            <h3 className="text-base font-semibold text-foreground mb-4">Application Info</h3>
            <dl className="space-y-3">
              <div>
                <dt className="text-xs text-muted uppercase tracking-wider">ID</dt>
                <dd className="text-sm font-mono text-foreground mt-0.5">{application.id.slice(0, 8)}…</dd>
              </div>
              <div>
                <dt className="text-xs text-muted uppercase tracking-wider">Step Reached</dt>
                <dd className="text-sm text-foreground mt-0.5">
                  {['SUBMITTED', 'APPROVED', 'REJECTED'].includes(application.status)
                    ? `Payment (5/5) — Submitted`
                    : `${STEP_LABELS[Math.min((application.currentStep || 1) - 1, 4)]} (${application.currentStep}/5)`
                  }
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted uppercase tracking-wider">Submitted</dt>
                <dd className="text-sm text-foreground mt-0.5">{new Date(application.createdAt).toLocaleDateString('en-IN')}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200 leading-normal">
          <div className="bg-surface rounded-2xl shadow-xl max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6">
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
                  confirmAction === 'approve' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
                }`}>
                  {confirmAction === 'approve' ? <CheckCircle className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-foreground">
                    {confirmAction === 'approve' ? 'Approve Application?' : 'Reject Application?'}
                  </h3>
                  <p className="text-sm text-muted mt-1">
                    {confirmAction === 'approve' 
                      ? 'This will enroll the student, generate a roll number, and email them login credentials.' 
                      : 'This will reject the application and send a rejection email.'}
                  </p>
                </div>
              </div>
              <div className="bg-gray-50 rounded-xl p-4 border border-border mt-6 space-y-2">
                <p className="text-sm text-foreground font-medium">Applicant: {application.applicantName}</p>
                {confirmAction === 'approve' && (
                  previewLoading ? (
                    <p className="text-xs text-muted animate-pulse">Loading enrollment preview…</p>
                  ) : approvalPreview ? (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted w-20 shrink-0">Roll No.</span>
                        <span className="text-sm font-mono font-semibold text-foreground">{approvalPreview.rollNumber}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted w-20 shrink-0">Batch</span>
                        <span className="text-sm font-semibold text-foreground">{approvalPreview.batchName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted w-20 shrink-0">Program</span>
                        <span className="text-sm text-foreground">{approvalPreview.programName}</span>
                      </div>
                    </div>
                  ) : null
                )}
              </div>
            </div>
            
            <div className="px-6 py-4 border-t border-border bg-gray-50 flex items-center justify-end gap-3">
              <button
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-sm font-semibold text-muted hover:text-foreground transition-colors"
                disabled={isProcessing}
              >
                Cancel
              </button>
              <button
                onClick={executeAction}
                disabled={isProcessing}
                className={`px-6 py-2 rounded-lg text-sm font-semibold text-white transition-colors shadow-sm flex items-center gap-2 ${
                  confirmAction === 'approve' 
                    ? 'bg-green-600 hover:bg-green-700' 
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {isProcessing ? 'Processing...' : (confirmAction === 'approve' ? 'Yes, Approve' : 'Yes, Reject')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
