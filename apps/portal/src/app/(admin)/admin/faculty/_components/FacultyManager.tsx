"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Loader2,
  Eye,
  Pencil,
  Trash2,
  X,
  Check,
  AlertTriangle,
  UserCheck,
  Plus,
  Upload,
  ArrowRight,
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import Link from "next/link";
import Image from "next/image";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

interface Props {
  initialFaculty: any[];
  initialTotalCount: number;
}

// ── Add Faculty Wizard (4 Steps) ────────────────────────────────
const WIZARD_STEPS = ["Basic Info", "Academic", "Documents", "Subjects", "Review"];

interface DocFile { fieldName: string; file?: File; preview?: string; uploadedUrl?: string; uploading?: boolean; }

const DOC_FIELDS = [
  { key: "photo", label: "Photo (Passport Size)", required: true, accept: "image/*" },
  { key: "aadhaar", label: "Aadhaar Card", required: false, accept: "image/*,application/pdf" },
  { key: "pan", label: "PAN Card", required: false, accept: "image/*,application/pdf" },
  { key: "graduation_cert", label: "Graduation Certificate", required: false, accept: "image/*,application/pdf" },
];

function AddFacultyModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Step 1: Basic Info
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");

  // Step 2: Academic
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().split("T")[0]);
  const [experience, setExperience] = useState("");
  const [bio, setBio] = useState("");

  // Step 3: Documents
  const [docs, setDocs] = useState<DocFile[]>([]);

  // Step 4: Subjects
  const [wizBatches, setWizBatches] = useState<any[]>([]);
  const [wizSubjects, setWizSubjects] = useState<any[]>([]);
  const [wizSelectedBatchId, setWizSelectedBatchId] = useState("");
  const [wizSelectedSubjectIds, setWizSelectedSubjectIds] = useState<string[]>([]);
  const [wizAssignments, setWizAssignments] = useState<{ batchId: string; batchName: string; subjectIds: string[]; subjectNames: string[] }[]>([]);

  // Fetch batches when reaching subjects step
  useEffect(() => {
    if (step === 3 && wizBatches.length === 0) {
      clientApi.get<any[]>('/admin/batches?limit=100').then((res) => {
        if (res.success && res.data) setWizBatches(res.data);
      });
    }
  }, [step, wizBatches.length]);

  // Fetch subjects when batch changes in wizard
  useEffect(() => {
    if (!wizSelectedBatchId) { setWizSubjects([]); return; }
    const batch = wizBatches.find((b: any) => b.id === wizSelectedBatchId);
    const programId = batch?.programId || batch?.program?.id;
    if (!programId) return;
    clientApi.get<any[]>(`/admin/subjects?programId=${programId}&limit=200`).then((res) => {
      if (res.success && res.data) setWizSubjects(res.data);
    });
  }, [wizSelectedBatchId, wizBatches]);

  const handleAddBatchAssignment = () => {
    if (!wizSelectedBatchId || wizSelectedSubjectIds.length === 0) return;
    const batch = wizBatches.find((b: any) => b.id === wizSelectedBatchId);
    const subjectNames = wizSubjects.filter((s: any) => wizSelectedSubjectIds.includes(s.id)).map((s: any) => `${s.name} (${s.code})`);
    // Replace existing assignment for same batch, or add new
    setWizAssignments((prev) => {
      const filtered = prev.filter((a) => a.batchId !== wizSelectedBatchId);
      return [...filtered, {
        batchId: wizSelectedBatchId,
        batchName: batch?.name || wizSelectedBatchId,
        subjectIds: wizSelectedSubjectIds,
        subjectNames,
      }];
    });
    setWizSelectedBatchId("");
    setWizSelectedSubjectIds([]);
  };

  const handleRemoveWizAssignment = (batchId: string) => {
    setWizAssignments((prev) => prev.filter((a) => a.batchId !== batchId));
  };

  const toggleWizSubjectId = (id: string) => {
    setWizSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const slug = fullName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || 'temp';

  const validateStep = (s: number): string | null => {
    if (s === 0) {
      if (!fullName.trim()) return "Full name is required.";
      if (!email.trim()) return "Email is required.";
    }
    if (s === 1) {
      if (!department.trim()) return "Department is required.";
      if (!designation.trim()) return "Designation is required.";
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) { setError(err); return; }
    setError("");
    setStep(step + 1);
  };
  const handleBack = () => { setError(""); setStep(step - 1); };

  // File picker handler
  const handleFileSelect = async (fieldKey: string, file: File) => {
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;

    // Update local state immediately
    setDocs(prev => {
      const filtered = prev.filter(d => d.fieldName !== fieldKey);
      return [...filtered, { fieldName: fieldKey, file, preview, uploading: true }];
    });

    // Upload to server
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("fieldName", fieldKey);
      formData.append("slug", slug);

      const res = await fetch("/api/v1/admin/faculty/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.success) {
        setDocs(prev => prev.map(d =>
          d.fieldName === fieldKey ? { ...d, uploadedUrl: data.data.url, uploading: false } : d
        ));
      } else {
        throw new Error(data.error || "Upload failed");
      }
    } catch (err: any) {
      setError(err.message || "Upload failed");
      setDocs(prev => prev.map(d =>
        d.fieldName === fieldKey ? { ...d, uploading: false } : d
      ));
    }
  };

  const getDoc = (key: string) => docs.find(d => d.fieldName === key);

  // Final submit
  const handleSubmit = async () => {
    setSaving(true);
    setError("");

    const documents = docs.filter(d => d.uploadedUrl).map(d => ({
      fieldName: d.fieldName,
      url: d.uploadedUrl,
      fileName: d.file?.name,
    }));

    const res = await clientApi.post<any>("/admin/faculty", {
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      department: department.trim(),
      designation: designation.trim(),
      bio: bio.trim() || undefined,
      dateOfBirth: dateOfBirth || undefined,
      gender: gender || undefined,
      bloodGroup: bloodGroup || undefined,
      joiningDate: joiningDate || undefined,
      specialization: specialization.trim() || undefined,
      experience: experience.trim() || undefined,
      documents,
    });

    if (res.success && res.data) {
      // Assign subjects if any were selected
      const facultyId = res.data.id;
      for (const assignment of wizAssignments) {
        await clientApi.post('/admin/faculty-subjects/bulk', {
          facultyId,
          batchId: assignment.batchId,
          subjectIds: assignment.subjectIds,
        });
      }
      setSaving(false);
      onCreated();
    } else {
      setSaving(false);
      setError((res as any).error || "Failed to create faculty member");
    }
  };

  const inputClass = "w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface-2 focus:outline-none focus:ring-2 focus:ring-primary-500 text-foreground";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface rounded-2xl border border-border shadow-xl w-full max-w-xl p-6 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-lg font-display font-bold text-foreground">Add New Faculty</h3>
            <p className="text-xs text-muted mt-0.5">Password will be auto-generated and sent via email.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-2 text-muted transition-colors cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-1 mb-5 mt-3">
          {WIZARD_STEPS.map((label, i) => (
            <div key={i} className="flex-1 flex flex-col items-center">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
                i < step ? "bg-primary-600 border-primary-600 text-white" :
                i === step ? "border-primary-500 text-primary-600 bg-primary-50" :
                "border-border text-muted bg-surface-2"
              }`}>
                {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
              </div>
              <span className={`text-[10px] mt-1 font-medium ${i <= step ? "text-foreground" : "text-muted"}`}>{label}</span>
            </div>
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* ── Step 1: Basic Info ── */}
        {step === 0 && (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Full Name *</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} placeholder="Dr. John Doe" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Email *</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="john@wmch.in" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Phone</label>
                <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="Optional" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Date of Birth</label>
                <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Gender</label>
                <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputClass}>
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Blood Group</label>
                <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className={inputClass}>
                  <option value="">Select</option>
                  <option value="A+">A+</option><option value="A-">A-</option>
                  <option value="B+">B+</option><option value="B-">B-</option>
                  <option value="AB+">AB+</option><option value="AB-">AB-</option>
                  <option value="O+">O+</option><option value="O-">O-</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 2: Academic ── */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Department *</label>
                <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass} placeholder="e.g. Anatomy" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Designation *</label>
                <input type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} className={inputClass} placeholder="e.g. Professor" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Specialization</label>
                <input type="text" value={specialization} onChange={(e) => setSpecialization(e.target.value)} className={inputClass} placeholder="e.g. Cardiology" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Joining Date</label>
                <input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Experience</label>
              <input type="text" value={experience} onChange={(e) => setExperience(e.target.value)} className={inputClass} placeholder="e.g. 10+ years in Clinical Research" />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} className={inputClass} placeholder="Short biography..." />
            </div>
          </div>
        )}

        {/* ── Step 3: Documents ── */}
        {step === 2 && (
          <div className="space-y-4">
            <p className="text-xs text-muted">Upload faculty documents. Only images (JPEG, PNG, WebP) and PDFs are accepted. Max 10 MB each.</p>
            <div className="grid grid-cols-2 gap-4">
              {DOC_FIELDS.map(({ key, label, required, accept }) => {
                const doc = getDoc(key);
                return (
                  <div key={key} className="border border-border rounded-xl p-3 bg-surface-2/50 hover:bg-surface-2 transition-colors">
                    <p className="text-xs font-semibold text-foreground mb-2">{label}{required && " *"}</p>
                    {doc?.preview ? (
                      <div className="relative w-full h-24 rounded-lg overflow-hidden mb-2 bg-white border border-border">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={doc.preview.startsWith('blob:') ? doc.preview : `${API_URL}${doc.preview}`} alt={label} className="w-full h-full object-contain" />
                        {doc.uploading && (
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <Loader2 className="w-5 h-5 animate-spin text-white" />
                          </div>
                        )}
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center h-24 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary-400 transition-colors">
                        <Upload className="w-5 h-5 text-muted mb-1" />
                        <span className="text-[10px] text-muted">Click to upload</span>
                        <input
                          type="file"
                          accept={accept}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileSelect(key, f);
                          }}
                        />
                      </label>
                    )}
                    {doc?.uploadedUrl && !doc.uploading && (
                      <div className="flex items-center gap-1 text-[10px] text-emerald-600 font-medium mt-1">
                        <Check className="w-3 h-3" /> Uploaded
                      </div>
                    )}
                    {doc && !doc.uploading && (
                      <button
                        onClick={() => setDocs(prev => prev.filter(d => d.fieldName !== key))}
                        className="text-[10px] text-red-500 hover:text-red-600 mt-1 font-medium cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Step 4: Subjects (Optional) ── */}
        {step === 3 && (
          <div className="space-y-4">
            <p className="text-xs text-muted">Optionally assign subjects to this faculty member. You can also do this later from their profile.</p>

            {/* Batch Selector + Subject Picker */}
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Select Batch</label>
                <select
                  value={wizSelectedBatchId}
                  onChange={(e) => { setWizSelectedBatchId(e.target.value); setWizSelectedSubjectIds([]); }}
                  className={inputClass}
                >
                  <option value="">Choose a batch...</option>
                  {wizBatches.map((b: any) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.program?.shortName || b.program?.name})</option>
                  ))}
                </select>
              </div>

              {wizSelectedBatchId && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Select Subjects ({wizSelectedSubjectIds.length} selected)</label>
                  {wizSubjects.length === 0 ? (
                    <p className="text-xs text-muted py-2">No subjects found for this batch&apos;s program.</p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto border border-border rounded-lg divide-y divide-border">
                      {wizSubjects.map((s: any) => {
                        const checked = wizSelectedSubjectIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`flex items-center gap-3 px-3 py-2 text-sm cursor-pointer transition-colors ${checked ? 'bg-primary-50' : 'hover:bg-surface-2'}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleWizSubjectId(s.id)}
                              className="rounded border-border text-primary-600 focus:ring-primary-500"
                            />
                            <span className="font-medium text-foreground">{s.name}</span>
                            <span className="text-xs text-muted">({s.code} • Sem {s.semester})</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {wizSelectedSubjectIds.length > 0 && (
                    <button
                      onClick={handleAddBatchAssignment}
                      className="mt-2 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add {wizSelectedSubjectIds.length} Subject{wizSelectedSubjectIds.length !== 1 ? 's' : ''}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Added Assignments Summary */}
            {wizAssignments.length > 0 && (
              <div className="space-y-2 mt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted">Assigned ({wizAssignments.reduce((sum, a) => sum + a.subjectIds.length, 0)} subjects)</h4>
                {wizAssignments.map((a) => (
                  <div key={a.batchId} className="bg-surface-2 rounded-lg p-3 border border-border">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-foreground">{a.batchName}</span>
                      <button onClick={() => handleRemoveWizAssignment(a.batchId)} className="text-xs text-red-500 hover:text-red-600 font-medium cursor-pointer">Remove</button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {a.subjectNames.map((name, i) => (
                        <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 border border-primary-200 font-medium">{name}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Step 5: Review ── */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="bg-surface-2 rounded-xl p-4 border border-border">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">Basic Information</h4>
              <div className="grid grid-cols-2 gap-y-2 gap-x-6 text-sm">
                <div><span className="text-muted">Name:</span> <span className="font-medium text-foreground ml-1">{fullName}</span></div>
                <div><span className="text-muted">Email:</span> <span className="font-medium text-foreground ml-1">{email}</span></div>
                {phone && <div><span className="text-muted">Phone:</span> <span className="font-medium text-foreground ml-1">{phone}</span></div>}
                {gender && <div><span className="text-muted">Gender:</span> <span className="font-medium text-foreground ml-1">{gender}</span></div>}
                {dateOfBirth && <div><span className="text-muted">DOB:</span> <span className="font-medium text-foreground ml-1">{dateOfBirth}</span></div>}
                {bloodGroup && <div><span className="text-muted">Blood:</span> <span className="font-medium text-foreground ml-1">{bloodGroup}</span></div>}
              </div>
            </div>
            <div className="bg-surface-2 rounded-xl p-4 border border-border">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">Academic Position</h4>
              <div className="grid grid-cols-2 gap-y-2 gap-x-6 text-sm">
                <div><span className="text-muted">Dept:</span> <span className="font-medium text-foreground ml-1">{department}</span></div>
                <div><span className="text-muted">Role:</span> <span className="font-medium text-foreground ml-1">{designation}</span></div>
                {specialization && <div><span className="text-muted">Spec:</span> <span className="font-medium text-foreground ml-1">{specialization}</span></div>}
                {experience && <div><span className="text-muted">Exp:</span> <span className="font-medium text-foreground ml-1">{experience}</span></div>}
                <div><span className="text-muted">Joined:</span> <span className="font-medium text-foreground ml-1">{joiningDate}</span></div>
              </div>
            </div>
            <div className="bg-surface-2 rounded-xl p-4 border border-border">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">Documents ({docs.filter(d => d.uploadedUrl).length}/{DOC_FIELDS.length})</h4>
              <div className="flex flex-wrap gap-2">
                {DOC_FIELDS.map(({ key, label }) => {
                  const doc = getDoc(key);
                  return (
                    <span key={key} className={`text-xs px-2.5 py-1 rounded-full border font-medium ${
                      doc?.uploadedUrl ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-gray-50 text-muted border-border"
                    }`}>
                      {doc?.uploadedUrl ? "✓" : "—"} {label}
                    </span>
                  );
                })}
              </div>
            </div>
            {wizAssignments.length > 0 && (
              <div className="bg-surface-2 rounded-xl p-4 border border-border">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">Subjects ({wizAssignments.reduce((sum, a) => sum + a.subjectIds.length, 0)})</h4>
                <div className="space-y-2">
                  {wizAssignments.map((a) => (
                    <div key={a.batchId}>
                      <span className="text-xs font-semibold text-foreground">{a.batchName}:</span>
                      <span className="text-xs text-muted ml-1">{a.subjectNames.join(', ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center gap-3 mt-6">
          {step > 0 ? (
            <button onClick={handleBack} className="px-4 py-2.5 text-sm font-medium rounded-lg border border-border text-foreground hover:bg-surface-2 transition-colors cursor-pointer">
              Back
            </button>
          ) : (
            <button onClick={onClose} className="px-4 py-2.5 text-sm font-medium rounded-lg border border-border text-foreground hover:bg-surface-2 transition-colors cursor-pointer">
              Cancel
            </button>
          )}
          <div className="flex-1" />
          {step < 4 ? (
            <button
              onClick={handleNext}
              className="px-6 py-2.5 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors flex items-center gap-2 cursor-pointer"
            >
              Next <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="px-6 py-2.5 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {saving ? "Creating..." : "Create & Send Invite"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Edit Faculty Modal ──────────────────────────────────────────
function EditFacultyModal({ faculty, onClose, onSaved }: { faculty: any; onClose: () => void; onSaved: () => void }) {
  const [fullName, setFullName] = useState(faculty.profile?.fullName || "");
  const [phone, setPhone] = useState(faculty.profile?.phone || "");
  const [department, setDepartment] = useState(faculty.department || "");
  const [designation, setDesignation] = useState(faculty.designation || "");
  const [bio, setBio] = useState(faculty.bio || "");
  const [isActive, setIsActive] = useState(faculty.isActive !== false);
  const [dateOfBirth, setDateOfBirth] = useState(faculty.dateOfBirth ? new Date(faculty.dateOfBirth).toISOString().split("T")[0] : "");
  const [gender, setGender] = useState(faculty.gender || "");
  const [bloodGroup, setBloodGroup] = useState(faculty.bloodGroup || "");
  const [joiningDate, setJoiningDate] = useState(faculty.joiningDate ? new Date(faculty.joiningDate).toISOString().split("T")[0] : "");
  const [specialization, setSpecialization] = useState(faculty.specialization || "");
  const [experience, setExperience] = useState(faculty.experience || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    setSaving(true);
    setError("");
    const res = await clientApi.patch(`/admin/faculty/${faculty.id}`, {
      fullName: fullName.trim(),
      phone: phone.trim() || undefined,
      department: department.trim(),
      designation: designation.trim(),
      bio: bio.trim() || undefined,
      isActive,
      dateOfBirth: dateOfBirth || undefined,
      gender: gender || undefined,
      bloodGroup: bloodGroup || undefined,
      joiningDate: joiningDate || undefined,
      specialization: specialization.trim() || undefined,
      experience: experience.trim() || undefined,
    });
    setSaving(false);

    if (res.success) {
      onSaved();
    } else {
      setError((res as any).error || "Failed to update faculty");
    }
  };

  const inputClass = "w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface-2 focus:outline-none focus:ring-2 focus:ring-primary-500 text-foreground";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface rounded-2xl border border-border shadow-xl w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-display font-bold text-foreground">Edit Faculty</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-2 text-muted transition-colors cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Full Name</label>
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Phone</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Optional" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Status</label>
              <select value={isActive ? "active" : "inactive"} onChange={(e) => setIsActive(e.target.value === "active")} className={inputClass}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Date of Birth</label>
              <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputClass}>
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Blood Group</label>
              <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className={inputClass}>
                <option value="">Select</option>
                <option value="A+">A+</option><option value="A-">A-</option>
                <option value="B+">B+</option><option value="B-">B-</option>
                <option value="AB+">AB+</option><option value="AB-">AB-</option>
                <option value="O+">O+</option><option value="O-">O-</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Department</label>
              <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Designation</label>
              <input type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Specialization</label>
              <input type="text" value={specialization} onChange={(e) => setSpecialization(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Joining Date</label>
              <input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Experience</label>
            <input type="text" value={experience} onChange={(e) => setExperience(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Bio</label>
            <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} className={inputClass} />
          </div>
        </div>

        <div className="flex items-center gap-3 mt-6">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg border border-border text-foreground hover:bg-surface-2 transition-colors cursor-pointer">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !fullName.trim()}
            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Delete Confirm Modal ────────────────────────────────────────
function DeleteConfirmModal({ faculty, onClose, onDeleted }: { faculty: any; onClose: () => void; onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    setDeleting(true);
    setError("");
    const res = await clientApi.delete(`/admin/faculty/${faculty.id}`);
    setDeleting(false);

    if (res.success) {
      onDeleted();
    } else {
      setError((res as any).error || "Failed to delete faculty");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface rounded-2xl border border-border shadow-xl w-full max-w-sm p-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6 text-red-500" />
          </div>
          <h3 className="text-lg font-display font-bold text-foreground mb-1">Delete Faculty</h3>
          <p className="text-sm text-muted mb-1">
            Are you sure you want to delete <strong>{faculty.profile?.fullName}</strong>?
          </p>
          <p className="text-xs text-red-500 font-medium">
            This will permanently remove their profile, subject assignments, and user account.
          </p>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3 mt-6">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg border border-border text-foreground hover:bg-surface-2 transition-colors cursor-pointer">
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Manager ────────────────────────────────────────────────
export function FacultyManager({ initialFaculty, initialTotalCount }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [faculty, setFaculty] = useState<any[]>(initialFaculty || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [isFirstRender, setIsFirstRender] = useState(true);

  // Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<any>(null);
  const [deletingFaculty, setDeletingFaculty] = useState<any>(null);

  useEffect(() => {
    if (isFirstRender) {
      setIsFirstRender(false);
      return;
    }
    const timer = setTimeout(() => {
      fetchFaculty(1);
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  const fetchFaculty = useCallback(async (targetPage: number) => {
    setIsSearching(true);
    const params = new URLSearchParams();
    params.set("page", targetPage.toString());
    params.set("limit", "50");
    if (searchQuery) params.set("search", searchQuery);

    router.replace(`?${params.toString()}`, { scroll: false });

    const result = await clientApi.getPaginated<any>(`/admin/faculty?${params}`);

    if (result.success && result.data) {
      setFaculty(result.data);
      setPage(targetPage);
      if (result.pagination?.total !== undefined) {
        setTotalCount(result.pagination.total);
      }
    }
    setIsSearching(false);
  }, [searchQuery, router]);

  const handleEditSaved = () => {
    setEditingFaculty(null);
    fetchFaculty(page);
  };

  const handleDeleted = () => {
    setDeletingFaculty(null);
    fetchFaculty(page);
  };

  const handleCreated = () => {
    setShowAddModal(false);
    fetchFaculty(1);
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            <input
              type="text"
              placeholder="Search by name, department, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 w-full text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-surface-2 hover:bg-surface-2 transition-colors"
            />
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Faculty
          </button>
        </div>

        <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden min-h-[500px] flex flex-col">
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-2/50 border-b border-border">
                  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Faculty</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Faculty ID</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Department</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Designation</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Status</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isSearching ? (
                  <tr>
                    <td colSpan={6} className="py-20 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                        <p className="text-sm text-muted">Searching faculty...</p>
                      </div>
                    </td>
                  </tr>
                ) : faculty.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-20 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <div className="w-12 h-12 bg-surface-2 rounded-full flex items-center justify-center mb-3">
                          <UserCheck className="w-6 h-6 text-muted" />
                        </div>
                        <p className="text-sm font-medium text-foreground">No faculty found</p>
                        <p className="text-xs text-muted mt-1">Try changing your search query or add a new member.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  faculty.map((f: any) => (
                    <tr key={f.id} className="hover:bg-surface-2/50 transition-colors group">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary-50 flex flex-shrink-0 items-center justify-center text-primary-700 font-bold overflow-hidden relative">
                            {f.profile?.avatarUrl ? (
                              <Image src={`${API_URL}${f.profile.avatarUrl}`} alt={f.profile.fullName} fill className="object-cover" />
                            ) : (
                              f.profile?.fullName?.charAt(0) || <UserCheck className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-foreground group-hover:text-primary-700 transition-colors">{f.profile?.fullName || "Unknown"}</p>
                            <p className="text-xs text-muted">{f.profile?.user?.email || f.profile?.phone || "No contact"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-mono font-semibold text-foreground">{f.facultyId || '—'}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-foreground">{f.department}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-muted">{f.designation}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge variant={f.isActive !== false ? "success" : "secondary"}>
                          {f.isActive !== false ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/admin/faculty/${f.id}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                            title="View Profile"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => setEditingFaculty(f)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                            title="Edit Faculty"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeletingFaculty(f)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Delete Faculty"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!isSearching && totalCount > 50 && (
            <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/50 mt-auto">
              <span className="text-xs text-muted font-medium">
                Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, totalCount)} of {totalCount} faculty
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => fetchFaculty(page - 1)}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Prev
                </button>
                <button
                  onClick={() => fetchFaculty(page + 1)}
                  disabled={page >= Math.ceil(totalCount / 50)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showAddModal && (
        <AddFacultyModal onClose={() => setShowAddModal(false)} onCreated={handleCreated} />
      )}
      {editingFaculty && (
        <EditFacultyModal
          faculty={editingFaculty}
          onClose={() => setEditingFaculty(null)}
          onSaved={handleEditSaved}
        />
      )}
      {deletingFaculty && (
        <DeleteConfirmModal
          faculty={deletingFaculty}
          onClose={() => setDeletingFaculty(null)}
          onDeleted={handleDeleted}
        />
      )}
    </>
  );
}
