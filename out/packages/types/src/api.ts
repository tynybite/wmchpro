// ============================================================
// WMCH Pro — API Request/Response Types
// Shared between Hono API (validation) and frontend (fetch calls)
// ============================================================

// ---- Generic API Response ----
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ---- Auth ----
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    role: import('./models').Role;
    fullName: string;
    avatarUrl: string | null;
  };
}

export interface RefreshResponse {
  accessToken: string;
}

// ---- Leads ----
export interface CreateLeadRequest {
  fullName: string;
  email: string;
  mobile: string;
  course: string;
  degreeType?: string;
}

export interface UpdateLeadRequest {
  status?: import('./models').LeadStatus;
  notes?: string;
  score?: number;
  assignedTo?: string;
}

// ---- Applications ----
export interface SaveDraftRequest {
  id?: string;
  programId?: string;
  currentStep: number;
  stepData: Record<string, unknown>;
  documents?: Record<string, unknown>[];
  applicantName?: string;
  applicantEmail?: string;
  applicantPhone?: string;
}

export interface SubmitApplicationRequest {
  id: string;
  paymentId: string;
  feeAmount: number;
  couponCode?: string;
}

// ---- Admin ----
export interface CreateStudentRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  batchId: string;
  enrollmentNumber: string;
  rollNumber?: string;
  admissionDate: string;
}

export interface CreateFacultyRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  department: string;
  designation: string;
  qualifications?: Record<string, unknown>[];
  bio?: string;
}

export interface CreateNewsRequest {
  title: string;
  content: string;
  excerpt?: string;
  imageUrl?: string;
  tags?: string[];
}

// ---- Student ----
export interface CreateOrderRequest {
  ledgerId: string;
  amount: number;
}

export interface VerifyPaymentRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}
