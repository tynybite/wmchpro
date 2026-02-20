"use client";
import React, { useState } from 'react';
import { CheckCircle, XCircle, FileText, User, GraduationCap, BookOpen, Calendar, MapPin } from 'lucide-react';
import type { Application } from '@wmchpro/types';
import { clientApi } from '@/lib/api-client';

const STEP_LABELS = ['Personal Info', 'Education & Program', 'Documents', 'Payment', 'Review'];

export default function ApplicationDetail({ application }: { application: Application }) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handleAction = async (action: 'approve' | 'reject') => {
    if (!confirm(`Are you sure you want to ${action} this application?`)) return;

    setIsProcessing(true);
    setActionMessage(null);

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
      draft: { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Draft' },
      submitted: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Submitted' },
      reviewing: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Under Review' },
      approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved' },
      rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected' },
    };
    const s = map[status] || map.draft;
    return <span className={`px-3 py-1 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}>{s.label}</span>;
  };

  const stepData = application.stepData as Record<string, any> || {};
  const personal = stepData.personalInfo || {};
  const education = stepData.education || {};
  const programChoice = stepData.programChoice || {};
  const docsList: { name: string; fileName: string }[] = Array.isArray(stepData.documents) ? stepData.documents : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white shadow rounded-xl p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{application.applicantName || 'Unknown Applicant'}</h2>
          <p className="text-sm text-gray-500 mt-1">
            {application.applicantEmail} • {application.applicantPhone}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Applied {new Date(application.createdAt).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {getStatusBadge(application.status)}
        </div>
      </div>

      {/* Step Progress */}
      <div className="bg-white shadow rounded-xl p-6">
        <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-4">Application Progress</h3>
        <div className="flex items-center gap-1">
          {STEP_LABELS.map((label, i) => {
            const completed = (application.currentStep || 0) > i;
            const current = (application.currentStep || 0) === i;
            return (
              <React.Fragment key={label}>
                <div className="flex flex-col items-center flex-1">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                    completed ? 'bg-green-500 text-white' :
                    current ? 'bg-blue-500 text-white ring-4 ring-blue-100' :
                    'bg-gray-200 text-gray-500'
                  }`}>
                    {completed ? '✓' : i + 1}
                  </div>
                  <span className={`text-xs mt-1 text-center ${completed ? 'text-green-600 font-medium' : 'text-gray-400'}`}>
                    {label}
                  </span>
                </div>
                {i < STEP_LABELS.length - 1 && (
                  <div className={`flex-1 h-0.5 -mt-4 ${completed ? 'bg-green-400' : 'bg-gray-200'}`}></div>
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
          <div className="bg-white shadow rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <User className="w-5 h-5 text-gray-400" />
              <h3 className="text-base font-semibold text-gray-900">Personal Information</h3>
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
                  <dt className="text-sm text-gray-500">{label}</dt>
                  <dd className="text-sm text-gray-900 col-span-2 capitalize">{value}</dd>
                </div>
              ))}
              {personal.address && (
                <div className="px-6 py-3 grid grid-cols-3 gap-4">
                  <dt className="text-sm text-gray-500 flex items-center gap-1"><MapPin className="w-3 h-3" /> Address</dt>
                  <dd className="text-sm text-gray-900 col-span-2">
                    {personal.address}, {personal.city}, {personal.state} — {personal.pincode}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Education */}
          {(education.qualification || education.board) && (
            <div className="bg-white shadow rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-gray-400" />
                <h3 className="text-base font-semibold text-gray-900">Education</h3>
              </div>
              <dl className="divide-y divide-gray-100">
                {[
                  ['Qualification', education.qualification],
                  ['Board / University', education.board],
                  ['Year of Passing', education.passingYear],
                  ['Percentage / CGPA', education.percentage],
                ].filter(([, v]) => v).map(([label, value]) => (
                  <div key={label} className="px-6 py-3 grid grid-cols-3 gap-4">
                    <dt className="text-sm text-gray-500">{label}</dt>
                    <dd className="text-sm text-gray-900 col-span-2">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Program Choice */}
          {(programChoice.program || programChoice.session) && (
            <div className="bg-white shadow rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-gray-400" />
                <h3 className="text-base font-semibold text-gray-900">Program Selection</h3>
              </div>
              <dl className="divide-y divide-gray-100">
                {[
                  ['Program', (programChoice.program || '').toUpperCase()],
                  ['Session', programChoice.session],
                ].filter(([, v]) => v).map(([label, value]) => (
                  <div key={label} className="px-6 py-3 grid grid-cols-3 gap-4">
                    <dt className="text-sm text-gray-500">{label}</dt>
                    <dd className="text-sm text-gray-900 col-span-2 font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Documents */}
          <div className="bg-white shadow rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <FileText className="w-5 h-5 text-gray-400" />
              <h3 className="text-base font-semibold text-gray-900">Uploaded Documents</h3>
            </div>
            <ul className="divide-y divide-gray-100">
              {docsList.length > 0 ? docsList.map((doc, i) => (
                <li key={i} className="px-6 py-3 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
                    <FileText className="w-4 h-4 text-blue-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{doc.name}</p>
                    <p className="text-xs text-gray-400">{doc.fileName}</p>
                  </div>
                  <span className="ml-auto text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full font-medium">Uploaded</span>
                </li>
              )) : (
                <li className="px-6 py-6 text-center text-sm text-gray-400">
                  No documents uploaded yet.
                </li>
              )}
            </ul>
            <div className="px-6 py-3 bg-gray-50 border-t border-gray-100">
              <p className="text-xs text-gray-500 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Documents are stored in Google Drive under the "Admission Docs" folder.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Actions */}
        <div className="space-y-6">
          <div className="bg-white shadow rounded-xl p-6">
            <h3 className="text-base font-semibold text-gray-900 mb-4">Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => handleAction('approve')}
                disabled={isProcessing || application.status === 'approved'}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <CheckCircle className="w-4 h-4" />
                {application.status === 'approved' ? 'Already Approved' : 'Approve & Enroll'}
              </button>
              <button
                onClick={() => handleAction('reject')}
                disabled={isProcessing || application.status === 'rejected'}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <XCircle className="w-4 h-4" />
                {application.status === 'rejected' ? 'Already Rejected' : 'Reject Application'}
              </button>
            </div>
          </div>

          {/* Payment Info */}
          {(application.paymentId || application.feeAmount > 0) && (
            <div className="bg-white shadow rounded-xl p-6">
              <h3 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                Payment Details
              </h3>
              <dl className="space-y-3">
                {application.paymentId && (
                  <div>
                    <dt className="text-xs text-gray-400 uppercase tracking-wider">Payment ID</dt>
                    <dd className="text-sm font-mono text-gray-700 mt-0.5">{application.paymentId}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wider">Amount Paid</dt>
                  <dd className="text-lg font-bold text-green-600 mt-0.5">₹{application.feeAmount || 0}</dd>
                </div>
                {application.couponCode && (
                  <div>
                    <dt className="text-xs text-gray-400 uppercase tracking-wider">Coupon Used</dt>
                    <dd className="mt-0.5">
                      <span className="inline-flex items-center px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-mono font-bold">
                        {application.couponCode}
                      </span>
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-gray-400 uppercase tracking-wider">Status</dt>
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
          <div className="bg-white shadow rounded-xl p-6">
            <h3 className="text-base font-semibold text-gray-900 mb-4">Application Info</h3>
            <dl className="space-y-3">
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">ID</dt>
                <dd className="text-sm font-mono text-gray-700 mt-0.5">{application.id.slice(0, 8)}…</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">Step Reached</dt>
                <dd className="text-sm text-gray-700 mt-0.5">{STEP_LABELS[Math.min((application.currentStep || 1) - 1, 4)]} ({application.currentStep}/5)</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 uppercase tracking-wider">Submitted</dt>
                <dd className="text-sm text-gray-700 mt-0.5">{new Date(application.createdAt).toLocaleDateString('en-IN')}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
