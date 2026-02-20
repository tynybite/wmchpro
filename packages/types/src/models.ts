// ============================================================
// WMCH Pro — Shared Model Types
// These types mirror the Prisma schema and are used across
// both the API (response shapes) and frontend (render types).
// ============================================================

// Roles
export type Role = 'ADMIN' | 'MODERATOR' | 'TEACHER' | 'STUDENT';

// ---- Auth ----
export interface User {
  id: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  createdAt: string;
  profile?: Profile;
}

export interface Profile {
  id: string;
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  phone: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---- Programs & Admissions ----
export type DegreeType = 'BEMS' | 'MD' | 'PHD' | 'DEMS' | 'CEMS';

export interface Program {
  id: string;
  name: string;
  shortName: string;
  degreeType: DegreeType;
  durationMonths: number;
  durationDisplay: string;
  tuitionInr: number;
  tuitionDisplay: string;
  description: string;
  eligibility: string[];
  outcomes: string[];
  tags: string[];
  isActive: boolean;
  createdAt: string;
}

export interface AdmissionCycle {
  id: string;
  programId: string;
  year: number;
  startDate: string;
  endDate: string;
  isOpen: boolean;
  createdAt: string;
  program?: Program;
}

// ---- Leads ----
export type LeadStatus = 'NEW' | 'CONTACTED' | 'ADMITTED' | 'REJECTED';
export type LeadActivityType = 'note' | 'email' | 'call' | 'system' | 'status_change';

export interface Lead {
  id: string;
  readableId?: string;
  name: string;
  email: string;
  phone: string;
  program: string;
  degreeType?: string;
  status: LeadStatus;
  notes: string | null;
  assignedTo: string | null;
  source: string | null;
  createdAt: string;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  activityType: LeadActivityType;
  content: string;
  createdBy: string | null;
  createdAt: string;
}

// ---- Applications ----
export type ApplicationStatus = 'draft' | 'submitted' | 'reviewing' | 'approved' | 'rejected';

export interface Application {
  id: string;
  programId: string | null;
  cycleId: string | null;
  leadId: string | null;
  status: ApplicationStatus;
  currentStep: number;
  stepData: Record<string, unknown>;
  documents: Record<string, unknown>[];
  feeAmount: number;
  couponCode: string | null;
  paymentId: string | null;
  applicantName: string | null;
  applicantEmail: string | null;
  applicantPhone: string | null;
  createdAt: string;
  updatedAt: string;
  program?: Program;
}

// ---- Students ----
export type StudentStatus = 'active' | 'inactive' | 'graduated' | 'dropped';

export interface Student {
  id: string;
  profileId: string;
  batchId: string;
  applicationId: string | null;
  enrollmentNumber: string;
  rollNumber: string | null;
  admissionDate: string;
  status: StudentStatus;
  createdAt: string;
  profile?: Profile;
  batch?: Batch;
}

export interface Batch {
  id: string;
  programId: string;
  name: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  program?: Program;
}

// ---- Faculty/Teachers ----
export interface Faculty {
  id: string;
  profileId: string;
  department: string;
  designation: string;
  qualifications: Record<string, unknown>[];
  bio: string | null;
  slug: string;
  isActive: boolean;
  createdAt: string;
  profile?: Profile;
}

// ---- Academics ----
export interface Subject {
  id: string;
  programId: string;
  name: string;
  code: string;
  semester: number;
  credits: number;
  createdAt: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface Attendance {
  id: string;
  studentId: string;
  subjectId: string;
  date: string;
  status: AttendanceStatus;
  markedBy: string;
  createdAt: string;
}

export type ExamType = 'internal' | 'external' | 'practical';

export interface Exam {
  id: string;
  subjectId: string;
  batchId: string;
  examType: ExamType;
  date: string;
  maxMarks: number;
  createdAt: string;
}

export interface ExamResult {
  id: string;
  examId: string;
  studentId: string;
  marksObtained: number;
  grade: string | null;
  remarks: string | null;
  createdAt: string;
}

// ---- Finance ----
export interface FeeStructure {
  id: string;
  programId: string;
  year: number;
  components: Record<string, unknown>[];
  totalAmount: number;
  createdAt: string;
}

export type FeeStatus = 'pending' | 'partial' | 'paid' | 'overdue';

export interface FeeLedger {
  id: string;
  studentId: string;
  feeStructureId: string;
  amountDue: number;
  amountPaid: number;
  dueDate: string;
  status: FeeStatus;
  createdAt: string;
}

export type PaymentStatus = 'pending' | 'success' | 'failed';

export interface Payment {
  id: string;
  studentId: string | null;
  ledgerId: string | null;
  applicationId: string | null;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amount: number;
  status: PaymentStatus;
  paymentMethod: string | null;
  createdAt: string;
}

// ---- Coupons ----
export type DiscountType = 'percentage' | 'fixed';

export interface Coupon {
  code: string;
  discountType: DiscountType;
  discountValue: number;
  active: boolean;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  createdAt: string;
}

// ---- Communication ----
export type NoticeTargetRole = 'all' | 'student' | 'teacher' | 'admin';

export interface Notice {
  id: string;
  title: string;
  content: string;
  targetRole: NoticeTargetRole;
  isActive: boolean;
  publishedAt: string;
  createdBy: string;
  createdAt: string;
}

export interface News {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string | null;
  imageUrl: string | null;
  authorId: string | null;
  tags: string[];
  isActive: boolean;
  publishedAt: string;
  createdAt: string;
}

// ---- App Settings ----
export interface AppSetting {
  key: string;
  value: unknown;
  updatedAt: string;
}
