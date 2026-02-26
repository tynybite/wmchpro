"use client";

import React, { useState, useRef } from "react";
import {
  ArrowLeft,
  Phone,
  Mail,
  BookOpen,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  Briefcase,
  GraduationCap,
  Download,
  Droplets,
  User,
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import { useRouter } from "next/navigation";
import Image from "next/image";

interface Props {
  initialFaculty: any;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function FacultyProfile({ initialFaculty }: Props) {
  const router = useRouter();
  const [faculty] = useState(initialFaculty);
  const [activeTab, setActiveTab] = useState<"overview" | "subjects" | "timetable" | "attendance">("overview");
  const idCardRef = useRef<HTMLDivElement>(null);

  // Flatten timetable entries from all subjects
  const allTimetableEntries = (faculty.facultySubjects || []).flatMap((fs: any) =>
    (fs.subject?.timetableEntries || []).map((entry: any) => ({
      ...entry,
      subjectName: fs.subject.name,
      subjectCode: fs.subject.code,
      batchName: entry.batch?.name || fs.batch?.name,
    }))
  );

  // Group timetable by day
  const timetableByDay: Record<number, any[]> = {};
  allTimetableEntries.forEach((entry: any) => {
    if (!timetableByDay[entry.dayOfWeek]) timetableByDay[entry.dayOfWeek] = [];
    timetableByDay[entry.dayOfWeek].push(entry);
  });
  Object.values(timetableByDay).forEach((entries) =>
    entries.sort((a: any, b: any) => a.startTime.localeCompare(b.startTime))
  );

  const subjectsCount = (faculty.facultySubjects || []).length;
  const classesPerWeek = allTimetableEntries.length;
  const attendanceMarked = (faculty.recentAttendance || []).length;

  // ID Card download via html2canvas-style approach (simple canvas drawing)
  const handleDownloadIdCard = async () => {
    const el = idCardRef.current;
    if (!el) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(el, { scale: 3, useCORS: true, backgroundColor: null });
      const link = document.createElement("a");
      link.download = `${faculty.facultyId || "faculty"}-id-card.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      alert("Could not generate ID card. Make sure html2canvas is installed: npm i html2canvas");
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header / Back Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 rounded-full hover:bg-surface-2 transition-colors text-muted cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">{faculty.profile?.fullName}</h1>
            <p className="text-sm text-muted">
              {faculty.facultyId && <span className="font-mono font-semibold text-foreground mr-2">{faculty.facultyId}</span>}
              {faculty.designation} • {faculty.department}
            </p>
          </div>
        </div>
        <button
          onClick={handleDownloadIdCard}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-700 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download ID Card
        </button>
      </div>

      {/* Main Profile Card */}
      <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden flex flex-col md:flex-row gap-8 p-6 lg:p-8">
        <div className="flex flex-col items-center text-center shrink-0 w-full md:w-56">
          <div className="w-32 h-32 rounded-full bg-primary-50 flex items-center justify-center text-5xl font-bold text-primary-700 overflow-hidden relative mb-4 shadow-inner">
            {faculty.profile?.avatarUrl ? (
              <Image src={faculty.profile.avatarUrl} alt={faculty.profile.fullName} fill className="object-cover" />
            ) : (
              faculty.profile?.fullName?.charAt(0)
            )}
          </div>
          <Badge variant={faculty.isActive !== false ? "success" : "secondary"} className="mb-2">
            {faculty.isActive !== false ? "ACTIVE" : "INACTIVE"}
          </Badge>
          {faculty.facultyId && (
            <p className="font-mono font-bold text-foreground text-lg tracking-wider mt-1">{faculty.facultyId}</p>
          )}
          <p className="font-semibold text-foreground mt-1">{faculty.department}</p>
          <p className="text-sm text-muted">{faculty.designation}</p>
        </div>

        <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-12">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3 border-b border-border pb-2">Contact Info</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm text-foreground">
                <Mail className="w-4 h-4 text-muted" />
                <span className="truncate">{faculty.profile?.user?.email || "No email linked"}</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-foreground">
                <Phone className="w-4 h-4 text-muted" />
                <span>{faculty.profile?.phone || "No phone linked"}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3 border-b border-border pb-2">Personal Details</h3>
            <div className="space-y-3">
              {faculty.dateOfBirth && (
                <div className="flex items-center gap-3 text-sm text-foreground">
                  <Calendar className="w-4 h-4 text-muted" />
                  <span>DOB: {new Date(faculty.dateOfBirth).toLocaleDateString('en-IN', { dateStyle: 'long' })}</span>
                </div>
              )}
              {faculty.gender && (
                <div className="flex items-center gap-3 text-sm text-foreground">
                  <User className="w-4 h-4 text-muted" />
                  <span>{faculty.gender}</span>
                </div>
              )}
              {faculty.bloodGroup && (
                <div className="flex items-center gap-3 text-sm text-foreground">
                  <Droplets className="w-4 h-4 text-muted" />
                  <span>Blood Group: {faculty.bloodGroup}</span>
                </div>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3 border-b border-border pb-2">Academic Info</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm text-foreground">
                <Briefcase className="w-4 h-4 text-muted" />
                <span>{faculty.specialization || faculty.department}</span>
              </div>
              {faculty.experience && (
                <div className="flex items-center gap-3 text-sm text-foreground">
                  <Clock className="w-4 h-4 text-muted" />
                  <span>{faculty.experience}</span>
                </div>
              )}
              <div className="flex items-center gap-3 text-sm text-foreground">
                <Calendar className="w-4 h-4 text-muted" />
                <span>Joined: {new Date(faculty.joiningDate || faculty.createdAt).toLocaleDateString('en-IN', { dateStyle: 'long' })}</span>
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4 mt-2">
            <div className="bg-surface-2 rounded-xl p-4 border border-border">
              <p className="text-xs font-medium text-muted mb-1">Subjects</p>
              <p className="text-xl font-bold text-foreground">{subjectsCount}</p>
            </div>
            <div className="bg-primary-50 rounded-xl p-4 border border-primary-100">
              <p className="text-xs font-medium text-primary-600 mb-1">Classes / Week</p>
              <p className="text-xl font-bold text-primary-900">{classesPerWeek}</p>
            </div>
            <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
              <p className="text-xs font-medium text-emerald-600 mb-1">Attendance Marked</p>
              <p className="text-xl font-bold text-emerald-900">{attendanceMarked}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Hidden ID Card for download */}
      <div style={{ position: "absolute", left: "-9999px", top: 0 }}>
        <div
          ref={idCardRef}
          style={{
            width: 400,
            padding: 0,
            fontFamily: "'Segoe UI', Arial, sans-serif",
            background: "linear-gradient(135deg, #1a3a2a, #2d6a4f)",
            borderRadius: 16,
            overflow: "hidden",
          }}
        >
          {/* Card Header */}
          <div style={{ padding: "20px 24px 14px", textAlign: "center", borderBottom: "1px solid rgba(255,255,255,0.15)" }}>
            <p style={{ margin: 0, color: "#a8d5b5", fontSize: 10, letterSpacing: 3, textTransform: "uppercase", fontWeight: 600 }}>Wadeh Medical College & Hospital</p>
            <p style={{ margin: "4px 0 0", color: "#6ee7b7", fontSize: 12, fontWeight: 600 }}>Faculty Identity Card</p>
          </div>

          {/* Card Body */}
          <div style={{ padding: "20px 24px", background: "#ffffff" }}>
            <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
              {/* Photo placeholder */}
              <div
                style={{
                  width: 80,
                  height: 100,
                  borderRadius: 8,
                  background: "#e2e8f0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 36,
                  fontWeight: 700,
                  color: "#1a3a2a",
                  flexShrink: 0,
                  border: "2px solid #cbd5e1",
                }}
              >
                {faculty.profile?.fullName?.charAt(0) || "?"}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#111827" }}>{faculty.profile?.fullName}</p>
                <p style={{ margin: "2px 0 0", fontSize: 13, color: "#6b7280" }}>{faculty.designation}</p>
                <p style={{ margin: "2px 0 0", fontSize: 13, color: "#6b7280" }}>Dept. of {faculty.department}</p>
                {faculty.specialization && (
                  <p style={{ margin: "2px 0 0", fontSize: 11, color: "#9ca3af" }}>Specialization: {faculty.specialization}</p>
                )}
              </div>
            </div>

            {/* Details */}
            <div style={{ marginTop: 16, padding: "12px 0 0", borderTop: "1px solid #e5e7eb" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <tbody>
                  <tr>
                    <td style={{ padding: "4px 0", color: "#6b7280", width: "40%" }}>Faculty ID</td>
                    <td style={{ padding: "4px 0", color: "#111827", fontWeight: 700, fontFamily: "monospace", letterSpacing: 1 }}>{faculty.facultyId || "—"}</td>
                  </tr>
                  {faculty.dateOfBirth && (
                    <tr>
                      <td style={{ padding: "4px 0", color: "#6b7280" }}>Date of Birth</td>
                      <td style={{ padding: "4px 0", color: "#111827", fontWeight: 600 }}>{new Date(faculty.dateOfBirth).toLocaleDateString("en-IN")}</td>
                    </tr>
                  )}
                  {faculty.bloodGroup && (
                    <tr>
                      <td style={{ padding: "4px 0", color: "#6b7280" }}>Blood Group</td>
                      <td style={{ padding: "4px 0", color: "#dc2626", fontWeight: 700 }}>{faculty.bloodGroup}</td>
                    </tr>
                  )}
                  <tr>
                    <td style={{ padding: "4px 0", color: "#6b7280" }}>Email</td>
                    <td style={{ padding: "4px 0", color: "#111827", fontWeight: 600 }}>{faculty.profile?.user?.email || "—"}</td>
                  </tr>
                  {faculty.profile?.phone && (
                    <tr>
                      <td style={{ padding: "4px 0", color: "#6b7280" }}>Phone</td>
                      <td style={{ padding: "4px 0", color: "#111827", fontWeight: 600 }}>{faculty.profile.phone}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card Footer */}
          <div style={{ padding: "10px 24px", background: "#1a3a2a", textAlign: "center" }}>
            <p style={{ margin: 0, color: "#a8d5b5", fontSize: 10 }}>wadeh.in • admissions@wadeh.in</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden flex flex-col h-[600px]">
        <div className="flex items-center overflow-x-auto border-b border-border px-4 py-3 gap-2">
          {[
            { id: "overview", label: "Overview", icon: FileText },
            { id: "subjects", label: "Subjects", icon: BookOpen },
            { id: "timetable", label: "Timetable", icon: Clock },
            { id: "attendance", label: "Attendance", icon: GraduationCap },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "bg-foreground text-background"
                  : "text-muted hover:bg-surface-2"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="flex-1 p-6 overflow-y-auto bg-surface-2/30">
          {/* ── Overview ── */}
          {activeTab === "overview" && (
            <div className="max-w-3xl space-y-6">
              {/* Bio */}
              {faculty.bio && (
                <div className="bg-surface rounded-xl border border-border p-5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-4 border-b border-border pb-2">Biography</h3>
                  <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{faculty.bio}</p>
                </div>
              )}

              {/* Qualifications */}
              {faculty.qualifications && Array.isArray(faculty.qualifications) && faculty.qualifications.length > 0 && (
                <div className="bg-surface rounded-xl border border-border p-5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-4 border-b border-border pb-2">Qualifications</h3>
                  <div className="space-y-3">
                    {faculty.qualifications.map((q: any, i: number) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center shrink-0 mt-0.5">
                          <GraduationCap className="w-4 h-4 text-primary-600" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground text-sm">{q.degree || q.name || JSON.stringify(q)}</p>
                          {q.institution && <p className="text-xs text-muted">{q.institution}</p>}
                          {q.year && <p className="text-xs text-muted">{q.year}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Position & Personal */}
              <div className="bg-surface rounded-xl border border-border p-5">
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-4 border-b border-border pb-2">Position & Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted">Faculty ID</p>
                    <p className="text-sm font-mono font-bold text-foreground">{faculty.facultyId || "Not Assigned"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Department</p>
                    <p className="text-sm font-medium text-foreground">{faculty.department}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Designation</p>
                    <p className="text-sm font-medium text-foreground">{faculty.designation}</p>
                  </div>
                  {faculty.specialization && (
                    <div>
                      <p className="text-xs text-muted">Specialization</p>
                      <p className="text-sm font-medium text-foreground">{faculty.specialization}</p>
                    </div>
                  )}
                  {faculty.experience && (
                    <div>
                      <p className="text-xs text-muted">Experience</p>
                      <p className="text-sm font-medium text-foreground">{faculty.experience}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted">Joining Date</p>
                    <p className="text-sm font-medium text-foreground">{new Date(faculty.joiningDate || faculty.createdAt).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
                  </div>
                  {faculty.gender && (
                    <div>
                      <p className="text-xs text-muted">Gender</p>
                      <p className="text-sm font-medium text-foreground">{faculty.gender}</p>
                    </div>
                  )}
                  {faculty.bloodGroup && (
                    <div>
                      <p className="text-xs text-muted">Blood Group</p>
                      <p className="text-sm font-medium text-foreground">{faculty.bloodGroup}</p>
                    </div>
                  )}
                  {faculty.dateOfBirth && (
                    <div>
                      <p className="text-xs text-muted">Date of Birth</p>
                      <p className="text-sm font-medium text-foreground">{new Date(faculty.dateOfBirth).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── Subjects ── */}
          {activeTab === "subjects" && (
            <div className="space-y-4">
              {subjectsCount === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted">
                  <BookOpen className="w-12 h-12 mb-3" />
                  <p>No subjects assigned to this faculty.</p>
                </div>
              ) : (
                <div className="bg-surface rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-surface-2 border-b border-border">
                        <th className="px-4 py-3 font-semibold text-muted">Subject</th>
                        <th className="px-4 py-3 font-semibold text-muted">Code</th>
                        <th className="px-4 py-3 font-semibold text-muted">Program</th>
                        <th className="px-4 py-3 font-semibold text-muted">Batch</th>
                        <th className="px-4 py-3 font-semibold text-muted">Semester</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {(faculty.facultySubjects || []).map((fs: any, i: number) => (
                        <tr key={i}>
                          <td className="px-4 py-3 font-medium text-foreground">{fs.subject?.name}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted">{fs.subject?.code}</td>
                          <td className="px-4 py-3 text-foreground">{fs.subject?.program?.shortName || '—'}</td>
                          <td className="px-4 py-3 text-muted">{fs.batch?.name || '—'}</td>
                          <td className="px-4 py-3 text-muted">Sem {fs.subject?.semester}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ── Timetable ── */}
          {activeTab === "timetable" && (
            <div className="space-y-6">
              {classesPerWeek === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted">
                  <Clock className="w-12 h-12 mb-3" />
                  <p>No timetable entries found.</p>
                  <p className="text-xs mt-1">Assign subjects and create timetable entries to see the schedule here.</p>
                </div>
              ) : (
                Object.entries(timetableByDay)
                  .sort(([a], [b]) => Number(a) - Number(b))
                  .map(([dayNum, entries]) => (
                    <div key={dayNum} className="bg-surface rounded-xl border border-border p-5">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-4 border-b border-border pb-2">
                        {DAYS[Number(dayNum)]}
                      </h3>
                      <div className="space-y-3">
                        {entries.map((entry: any, i: number) => (
                          <div key={i} className="flex items-center gap-4 p-3 bg-surface-2/50 rounded-lg border border-border/50">
                            <div className="text-center shrink-0 w-20">
                              <p className="text-sm font-bold text-foreground">{entry.startTime}</p>
                              <p className="text-xs text-muted">to {entry.endTime}</p>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-foreground text-sm">{entry.subjectName}</p>
                              <p className="text-xs text-muted">
                                {entry.subjectCode} • {entry.batchName}
                                {entry.room && ` • Room ${entry.room}`}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}

          {/* ── Attendance ── */}
          {activeTab === "attendance" && (
            <div className="space-y-4">
              {attendanceMarked === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted">
                  <GraduationCap className="w-12 h-12 mb-3" />
                  <p>No attendance records marked by this faculty.</p>
                </div>
              ) : (
                <div className="bg-surface rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-surface-2 border-b border-border">
                        <th className="px-4 py-3 font-semibold text-muted">Date</th>
                        <th className="px-4 py-3 font-semibold text-muted">Student</th>
                        <th className="px-4 py-3 font-semibold text-muted">Subject</th>
                        <th className="px-4 py-3 font-semibold text-muted">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {(faculty.recentAttendance || []).map((att: any) => (
                        <tr key={att.id}>
                          <td className="px-4 py-3 text-muted tabular-nums">{new Date(att.date).toLocaleDateString('en-IN')}</td>
                          <td className="px-4 py-3 font-medium text-foreground">{att.student?.profile?.fullName || '—'}</td>
                          <td className="px-4 py-3 text-muted">{att.subject?.name} ({att.subject?.code})</td>
                          <td className="px-4 py-3">
                            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                              att.status === "PRESENT"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : att.status === "LATE"
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}>
                              {att.status === "PRESENT" ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                              {att.status.charAt(0) + att.status.slice(1).toLowerCase()}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
