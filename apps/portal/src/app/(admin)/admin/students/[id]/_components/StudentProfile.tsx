"use client";

import React, { useState, useEffect } from "react";
import { 
  ArrowLeft, 
  MapPin, 
  Phone, 
  Mail, 
  BookOpen, 
  GraduationCap, 
  Calendar,
  IndianRupee,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  AlertTriangle
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useBreadcrumb } from "@/components/breadcrumb-provider";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

interface Props {
  initialStudent: any;
  hideFees?: boolean;
}

export function StudentProfile({ initialStudent, hideFees = false }: Props) {
  const router = useRouter();
  const { setCustomTitle } = useBreadcrumb();
  const [student, setStudent] = useState(initialStudent);
  const [activeTab, setActiveTab] = useState<"overview" | "academics" | "attendance" | "finance" | "library">("overview");

  useEffect(() => {
    if (student.id && student.rollNumber) {
      setCustomTitle(student.id, student.rollNumber);
    } else if (student.id) {
       setCustomTitle(student.id, "Profile");
    }
  }, [student.id, student.rollNumber, setCustomTitle]);

  // Utilities
  const getStatusColor = (status: string) => {
    switch (status) {
      case "ACTIVE": return "success";
      case "GRADUATED": return "default";
      case "INACTIVE": return "secondary";
      default: return "destructive";
    }
  };

  const getAttendanceStats = () => {
    if (!student.attendance || student.attendance.length === 0) return { present: 0, total: 0, percent: 0 };
    const present = student.attendance.filter((a: any) => a.status === "PRESENT").length;
    return {
      present,
      total: student.attendance.length,
      percent: Math.round((present / student.attendance.length) * 100)
    };
  };

  const attStats = getAttendanceStats();

  return (
    <div className="space-y-6 pb-12">
      {/* Header / Back Navigation */}
      <div className="flex items-center gap-4">
        <button 
          onClick={() => router.back()} 
          className="p-2 rounded-full hover:bg-surface-2 transition-colors text-muted"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">{student.profile.fullName}</h1>
          <p className="text-sm text-muted">Enrollment No: {student.enrollmentNumber}</p>
        </div>
      </div>

      {/* Main Profile Card Card */}
      <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden flex flex-col md:flex-row gap-8 p-6 lg:p-8">
         <div className="flex flex-col items-center text-center shrink-0 w-full md:w-56">
            <div className="w-32 h-32 rounded-full bg-primary-50 flex items-center justify-center text-5xl font-bold text-primary-700 overflow-hidden relative mb-4 shadow-inner">
               {student.profile.avatarUrl ? (
                  <Image src={`${API_URL}${student.profile.avatarUrl}`} alt={student.profile.fullName} fill className="object-cover" />
               ) : (
                  student.profile.fullName.charAt(0)
               )}
            </div>
            <Badge variant={getStatusColor(student.status)} className="mb-2">
               {student.status}
            </Badge>
            <p className="font-semibold text-foreground mt-2">{student.batch?.program?.name}</p>
            <p className="text-sm text-muted">{student.batch?.name}</p>
         </div>

         <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-12">
            <div>
               <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3 border-b border-border pb-2">Contact Info</h3>
               <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm text-foreground">
                     <Mail className="w-4 h-4 text-muted" />
                     <span className="truncate">{student.profile.user?.email || "No email linked"}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-foreground">
                     <Phone className="w-4 h-4 text-muted" />
                     <span>{student.profile.phone || "No phone linked"}</span>
                  </div>
               </div>
            </div>

            <div>
               <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3 border-b border-border pb-2">Academic Info</h3>
               <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm text-foreground">
                     <Calendar className="w-4 h-4 text-muted" />
                     <span>Admitted: {new Date(student.admissionDate).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-foreground">
                     <BookOpen className="w-4 h-4 text-muted" />
                     <span>Roll Number: {student.rollNumber || "Not Assigned"}</span>
                  </div>
               </div>
            </div>

            {/* Quick Metrics */}
            <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4 mt-2">
               <div className="bg-surface-2 rounded-xl p-4 border border-border">
                  <p className="text-xs font-medium text-muted mb-1">Attendance</p>
                  <p className="text-xl font-bold text-foreground">{attStats.percent}%</p>
               </div>
               {!hideFees && (
                 <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
                    <p className="text-xs font-medium text-emerald-600 mb-1">Fee Balance</p>
                    <p className="text-xl font-bold text-emerald-900">
                       <IndianRupee className="w-4 h-4 inline -mt-1 mr-0.5" />
                       {(student.feeAccounts || []).reduce((acc: number, a: any) => acc + (a.dueAmount || 0), 0).toLocaleString()}
                    </p>
                 </div>
               )}
               <div className="bg-surface-2 rounded-xl p-4 border border-border">
                  <p className="text-xs font-medium text-foreground mb-1">Exams Cleared</p>
                  <p className="text-xl font-bold text-foreground">
                     {(student.examResults || []).filter((r: any) => parseFloat(r.marksObtained) >= 40).length}
                  </p>
               </div>
               <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                  <p className="text-xs font-medium text-amber-600 mb-1">Library Books</p>
                  <p className="text-xl font-bold text-amber-900">
                     {(student.bookIssues || []).filter((b: any) => !b.returnedDate).length}
                  </p>
               </div>
            </div>
         </div>
      </div>

      {/* Tabs */}
      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden flex flex-col h-[600px]">
         <div className="flex items-center overflow-x-auto border-b border-border px-4 py-3 gap-2">
            {[
               { id: "overview", label: "Overview", icon: FileText },
               { id: "academics", label: "Exams & Results", icon: GraduationCap },
               { id: "attendance", label: "Attendance Log", icon: Clock },
               ...(hideFees ? [] : [{ id: "finance", label: "Fee Accounts", icon: IndianRupee }]),
               { id: "library", label: "Library", icon: BookOpen },
            ].map(tab => (
               <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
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
            {activeTab === "overview" && (
               <div className="max-w-3xl space-y-6">
                  {/* Personal Details from Application */}
                  {(() => {
                    const appData = (student.application?.stepData as Record<string, any>) || {};
                    const personal = appData.personalInfo || {};
                    const education = appData.education || {};
                    const hasPersonal = personal.fullName || personal.dob || personal.fatherName;
                    const hasEducation = education.qualification || education.board;

                    return (
                      <>
                        {hasPersonal && (
                          <div className="bg-surface rounded-xl border border-border p-5">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-4 border-b border-border pb-2">Personal Details</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {personal.dob && (
                                <div>
                                  <p className="text-xs text-muted">Date of Birth</p>
                                  <p className="text-sm font-medium text-foreground">{new Date(personal.dob).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
                                </div>
                              )}
                              {personal.gender && (
                                <div>
                                  <p className="text-xs text-muted">Gender</p>
                                  <p className="text-sm font-medium text-foreground capitalize">{personal.gender}</p>
                                </div>
                              )}
                              {personal.fatherName && (
                                <div>
                                  <p className="text-xs text-muted">Father&apos;s Name</p>
                                  <p className="text-sm font-medium text-foreground">{personal.fatherName}</p>
                                </div>
                              )}
                              {personal.phone && (
                                <div>
                                  <p className="text-xs text-muted">Phone</p>
                                  <p className="text-sm font-medium text-foreground">{personal.phone}</p>
                                </div>
                              )}
                              {personal.address && (
                                <div className="sm:col-span-2">
                                  <p className="text-xs text-muted">Address</p>
                                  <p className="text-sm font-medium text-foreground">
                                    {personal.address}{personal.city ? `, ${personal.city}` : ''}{personal.state ? `, ${personal.state}` : ''}{personal.pincode ? ` — ${personal.pincode}` : ''}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {hasEducation && (
                          <div className="bg-surface rounded-xl border border-border p-5">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-4 border-b border-border pb-2">Previous Education</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {education.qualification && (
                                <div>
                                  <p className="text-xs text-muted">Qualification</p>
                                  <p className="text-sm font-medium text-foreground">{education.qualification}</p>
                                </div>
                              )}
                              {education.board && (
                                <div>
                                  <p className="text-xs text-muted">Board / University</p>
                                  <p className="text-sm font-medium text-foreground">{education.board}</p>
                                </div>
                              )}
                              {education.passingYear && (
                                <div>
                                  <p className="text-xs text-muted">Year of Passing</p>
                                  <p className="text-sm font-medium text-foreground">{education.passingYear}</p>
                                </div>
                              )}
                              {education.percentage && (
                                <div>
                                  <p className="text-xs text-muted">Percentage / CGPA</p>
                                  <p className="text-sm font-medium text-foreground">{education.percentage}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {/* Enrollment Timeline */}
                  <div className="bg-surface rounded-xl border border-border p-5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-4 border-b border-border pb-2">Enrollment</h3>
                    <div className="flex gap-4">
                      <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">Admission Confirmed</p>
                        <p className="text-sm text-muted">Enrolled into {student.batch?.name} • {student.batch?.program?.name}</p>
                        <p className="text-sm text-muted">Roll Number: <span className="font-mono font-semibold text-foreground">{student.rollNumber || 'N/A'}</span></p>
                        <p className="text-xs text-muted mt-1">{new Date(student.admissionDate).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
                      </div>
                    </div>
                  </div>
               </div>
            )}

            {activeTab === "finance" && (
               <div className="space-y-4">
                  {(!student.feeAccounts || student.feeAccounts.length === 0) ? (
                     <div className="flex flex-col items-center justify-center py-12 text-muted">
                        <IndianRupee className="w-12 h-12 mb-3" />
                        <p>No fee accounts found for this student.</p>
                     </div>
                  ) : (
                     student.feeAccounts.map((account: any) => (
                       <div key={account.id} className="bg-surface rounded-lg border border-border overflow-hidden">
                         <div className="px-4 py-3 bg-surface-2 border-b border-border flex items-center justify-between">
                           <div>
                             <h4 className="font-semibold text-foreground">{account.template?.name || 'Fee Account'}</h4>
                             <p className="text-xs text-muted">Year {account.academicYear}{account.semester ? ` · Sem ${account.semester}` : ''}</p>
                           </div>
                           <div className="text-right">
                             <p className="text-sm font-medium text-foreground">₹{account.totalAmount?.toLocaleString()}</p>
                             <p className="text-xs text-muted">Due: ₹{account.dueAmount?.toLocaleString()}</p>
                           </div>
                         </div>
                         {account.installments && account.installments.length > 0 && (
                           <table className="w-full text-left border-collapse text-sm">
                              <thead>
                                 <tr className="border-b border-border">
                                    <th className="px-4 py-3 font-semibold text-muted">Installment</th>
                                    <th className="px-4 py-3 font-semibold text-muted">Due Date</th>
                                    <th className="px-4 py-3 font-semibold text-muted text-right">Amount</th>
                                    <th className="px-4 py-3 font-semibold text-muted text-right">Paid</th>
                                    <th className="px-4 py-3 font-semibold text-muted">Status</th>
                                 </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                 {account.installments.map((inst: any) => (
                                    <tr key={inst.id}>
                                       <td className="px-4 py-3 font-medium text-foreground">{inst.name}</td>
                                       <td className="px-4 py-3 text-muted">{new Date(inst.dueDate).toLocaleDateString()}</td>
                                       <td className="px-4 py-3 text-right font-medium text-foreground">₹{inst.amount?.toLocaleString()}</td>
                                       <td className="px-4 py-3 text-right text-muted">₹{(inst.paidAmount || 0).toLocaleString()}</td>
                                       <td className="px-4 py-3">
                                          <Badge variant={inst.status === 'PAID' ? 'success' : inst.status === 'PENDING' ? 'secondary' : 'destructive'}>
                                             {inst.status}
                                          </Badge>
                                       </td>
                                    </tr>
                                 ))}
                              </tbody>
                           </table>
                         )}
                       </div>
                     ))
                  )}
               </div>
            )}

            {activeTab === "attendance" && (
               <div className="space-y-4">
                 {(!student.attendance || student.attendance.length === 0) ? (
                     <div className="flex flex-col items-center justify-center py-12 text-muted">
                        <Clock className="w-12 h-12 mb-3" />
                        <p>No attendance records logged.</p>
                     </div>
                  ) : (
                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {student.attendance.map((att: any) => (
                           <div key={att.id} className="bg-surface p-4 rounded-lg border border-border shadow-sm flex items-center justify-between">
                              <div>
                                 <p className="font-medium text-foreground">{new Date(att.date).toLocaleDateString()}</p>
                                 <p className="text-xs text-muted">Marked by {att.markedBy}</p>
                              </div>
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${att.status === "PRESENT" ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-600"}`}>
                                 {att.status === "PRESENT" ? <CheckCircle2 className="w-5 h-5"/> : <XCircle className="w-5 h-5"/>}
                              </div>
                           </div>
                        ))}
                     </div>
                  )}
               </div>
            )}

            {activeTab === "academics" && (
               <div className="space-y-4">
                 {(!student.examResults || student.examResults.length === 0) ? (
                     <div className="flex flex-col items-center justify-center py-12 text-muted">
                        <GraduationCap className="w-12 h-12 mb-3" />
                        <p>No exam results available.</p>
                     </div>
                  ) : (
                     <div className="bg-surface rounded-lg border border-border overflow-hidden">
                        <table className="w-full text-left border-collapse text-sm">
                           <thead>
                              <tr className="bg-surface-2 border-b border-border">
                                 <th className="px-4 py-3 font-semibold text-muted">Subject</th>
                                 <th className="px-4 py-3 font-semibold text-muted">Exam Type</th>
                                 <th className="px-4 py-3 font-semibold text-muted">Marks</th>
                                 <th className="px-4 py-3 font-semibold text-muted">Grade</th>
                              </tr>
                           </thead>
                           <tbody className="divide-y divide-gray-100">
                              {student.examResults.map((res: any) => (
                                 <tr key={res.id}>
                                    <td className="px-4 py-3 font-medium text-foreground">{res.exam.subject.name}</td>
                                    <td className="px-4 py-3 text-muted">{res.exam.examType}</td>
                                    <td className="px-4 py-3 font-medium text-foreground">{res.marksObtained} / {res.exam.maxMarks}</td>
                                    <td className="px-4 py-3">
                                       <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-surface-2 text-foreground">
                                          {res.grade || "N/A"}
                                       </span>
                                    </td>
                                 </tr>
                              ))}
                           </tbody>
                        </table>
                     </div>
                  )}
               </div>
            )}

            {activeTab === "library" && (
               <div className="flex flex-col items-center justify-center py-12 text-muted">
                  <BookOpen className="w-12 h-12 mb-3" />
                  <p>Library module integration coming soon.</p>
               </div>
            )}
         </div>
      </div>
    </div>
  );
}
