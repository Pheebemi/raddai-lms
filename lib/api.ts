import { User, UserRole, DashboardStats, Announcement, Result, FeeTransaction, Student, Staff, Parent, Class, StaffSalary, PaymentEntry, CashierSummary } from '@/types';

// API Base URL
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
export const AUTH_EXPIRED_EVENT = 'edumanage-auth-expired';

// API Response types
interface ApiResponse<T> {
  data?: T;
  message?: string;
  success?: boolean;
  errors?: string[];
}

interface LoginResponse {
  refresh: string;
  access: string;
  user: any; // Django user format
  role: string;
}

interface DjangoUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: UserRole;
  phone_number?: string;
  date_of_birth?: string;
  address?: string;
  profile?: any;
}

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = localStorage.getItem('edumanage_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
};

// Helper function to convert backend validation errors into readable frontend messages
const formatApiError = (errorData: any, status: number): string => {
  if (!errorData || typeof errorData !== 'object') {
    return `HTTP ${status}`;
  }

  if (typeof errorData.message === 'string' && errorData.message) {
    return errorData.message;
  }

  if (typeof errorData.detail === 'string' && errorData.detail) {
    return errorData.detail;
  }

  if (typeof errorData.error === 'string' && errorData.error) {
    return errorData.error;
  }

  if (Array.isArray(errorData.non_field_errors) && errorData.non_field_errors.length > 0) {
    return errorData.non_field_errors.join(' ');
  }

  const flattened: string[] = [];

  for (const [key, value] of Object.entries(errorData)) {
    if (Array.isArray(value)) {
      flattened.push(`${key}: ${value.join(' ')}`);
    } else if (typeof value === 'string' && value) {
      flattened.push(`${key}: ${value}`);
    } else if (value && typeof value === 'object') {
      flattened.push(`${key}: ${JSON.stringify(value)}`);
    }
  }

  if (flattened.length > 0) {
    return flattened.join(' | ');
  }

  return `HTTP ${status}`;
};

// Helper function to handle API responses
const handleApiResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    const errorData = await response.json().catch(() => ({ message: 'Network error' }));
    throw new Error(formatApiError(errorData, response.status));
  }
  return response.json();
};

// Fetch every page of a paginated (or plain array) DRF list endpoint,
// following `next` until exhausted, so list views don't silently cap at PAGE_SIZE.
const fetchAllResults = async (url: string): Promise<any[]> => {
  let results: any[] = [];
  let nextUrl: string | null = url;

  while (nextUrl) {
    const response: Response = await fetch(nextUrl, { headers: getAuthHeaders() });
    const data: any = await handleApiResponse<any>(response);

    if (Array.isArray(data)) {
      results = results.concat(data);
      nextUrl = null;
    } else {
      results = results.concat(data.results || []);
      nextUrl = data.next || null;
    }
  }

  return results;
};

// Convert Django user format to frontend User format
const convertDjangoUser = (djangoUser: DjangoUser): User => {
  return {
    id: djangoUser.id.toString(),
    username: djangoUser.username,
    email: djangoUser.email,
    firstName: djangoUser.first_name,
    lastName: djangoUser.last_name,
    role: djangoUser.role,
    phone: djangoUser.phone_number,
    address: djangoUser.address,
    dateOfBirth: djangoUser.date_of_birth,
    profile: djangoUser.profile, // Include profile data
    createdAt: new Date().toISOString(), // Django doesn't provide this in login response
    updatedAt: new Date().toISOString(),
  };
};

// Authentication API
export const authApi = {
  login: async (username: string, password: string): Promise<LoginResponse> => {
    const response = await fetch(`${API_BASE_URL}/auth/login/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    // Custom handling so invalid credentials show a friendly message
    if (!response.ok) {
      let errorText = 'Invalid username or password';

      try {
        const data = await response.json();
        // If backend sends a more specific error, we can use it, but only if it's user-friendly
        if (Array.isArray(data?.non_field_errors) && data.non_field_errors.length > 0) {
          errorText = data.non_field_errors[0];
        }
      } catch {
        // Ignore JSON parse errors and fall back to generic message
      }

      throw new Error(errorText);
    }

    return response.json();
  },

  refreshToken: async (refreshToken: string): Promise<{ access: string }> => {
    const response = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: refreshToken }),
    });
    return handleApiResponse<{ access: string }>(response);
  },

  getProfile: async (): Promise<User> => {
    const response = await fetch(`${API_BASE_URL}/users/profile/`, {
      headers: getAuthHeaders(),
    });
    const djangoUser = await handleApiResponse<DjangoUser>(response);
    return convertDjangoUser(djangoUser);
  },
};

const mapPaymentEntry = (e: any): PaymentEntry => ({
  id: e.id,
  receiptNumber: e.receipt_number,
  amount: parseFloat(e.amount),
  method: e.method || 'Other',
  reference: e.reference || '',
  createdAt: e.created_at,
  studentPk: String(e.student_pk),
  studentId: e.student_id,
  studentName: e.student_name,
  className: e.class_name || '',
  term: e.term || null,
  academicYearName: e.academic_year_name || '',
  totalFee: parseFloat(e.total_fee),
  status: e.status,
  recordedByName: e.recorded_by_name,
  paidToDate: Number(e.paid_to_date),
  balance: Number(e.balance),
});

// Cashier desk: takings for a day and single receipts (cashier, management, admin)
export const cashierApi = {
  getSummary: async (date?: string): Promise<CashierSummary> => {
    const response = await fetch(`${API_BASE_URL}/fees/cashier-summary/${date ? `?date=${date}` : ''}`, {
      headers: getAuthHeaders(),
    });
    const d = await handleApiResponse<any>(response);
    return {
      date: d.date,
      day: {
        total: d.day.total,
        count: d.day.count,
        byMethod: d.day.by_method,
      },
      weekTotal: d.week_total,
      monthTotal: d.month_total,
      session: d.session
        ? { name: d.session.name, total: d.session.total, byTerm: d.session.by_term }
        : null,
      entries: d.entries.map(mapPaymentEntry),
    };
  },

  getReceipt: async (id: string): Promise<PaymentEntry> => {
    const response = await fetch(`${API_BASE_URL}/fees/receipts/${id}/`, { headers: getAuthHeaders() });
    return mapPaymentEntry(await handleApiResponse<any>(response));
  },
};

// Dashboard API
export const dashboardApi = {
  getStats: async (academicYear?: string): Promise<DashboardStats> => {
    const url = academicYear && academicYear !== 'active'
      ? `${API_BASE_URL}/dashboard/stats/?academic_year=${academicYear}`
      : `${API_BASE_URL}/dashboard/stats/`;
    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });
    const data = await handleApiResponse<any>(response);

    // Map Django snake_case keys to our DashboardStats shape (camelCase)
    return {
      totalStudents: data.total_students,
      totalStaff: data.total_staff,
      totalRevenue: data.total_revenue,
      pendingFees: data.pending_fees,
      overdue_amount: data.overdue_amount,
      total_expected: data.total_expected,
      per_term_fee: data.per_term_fee,
      academic_year_id: data.academic_year_id,
      averageAttendance: data.average_attendance,
      topPerformers: data.top_performers,
      // Map recent results snake_case → camelCase
      recentResults: (data.recent_results || []).map((r: any) => ({
        id: r.id,
        studentName: r.student_name,
        subjectName: r.subject_name,
        grade: r.grade,
        marksObtained: r.marks_obtained,
        totalMarks: r.total_marks,
        term: r.term,
        academicYear: r.academic_year,
        uploadedBy: r.uploaded_by,
      })),
      upcomingEvents: data.upcoming_events,
    };
  },
};

// Announcements API
export const announcementsApi = {
  getList: async (): Promise<Announcement[]> => {
    const items = await fetchAllResults(`${API_BASE_URL}/announcements/`);

    // Convert Django format to frontend format
    return items.map(item => ({
      id: item.id.toString(),
      title: item.title,
      content: item.content,
      type: 'general' as const, // Django doesn't have type field
      priority: item.priority as 'low' | 'medium' | 'high' | 'urgent',
      targetRoles: [] as UserRole[], // Would need to derive from Django fields
      createdBy: item.created_by_name,
      createdAt: item.created_at,
      expiresAt: item.expires_at,
      isRead: false, // Frontend state
    }));
  },

  create: async (announcementData: {
    title: string;
    content: string;
    priority: string;
    for_students: boolean;
    for_parents: boolean;
    for_staff: boolean;
    for_management: boolean;
    expires_at?: string;
  }): Promise<Announcement> => {
    const response = await fetch(`${API_BASE_URL}/announcements/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(announcementData),
    });
    const data = await handleApiResponse<any>(response);

    // Convert response to Announcement format
    return {
      id: data.id.toString(),
      title: data.title,
      content: data.content,
      type: 'general' as const,
      priority: data.priority as 'low' | 'medium' | 'high' | 'urgent',
      targetRoles: [],
      createdBy: data.created_by_name,
      createdAt: data.created_at,
      expiresAt: data.expires_at,
      isRead: false,
    };
  },
};

// Results API
export const resultsApi = {
  /**
   * All results the user may see. Pass filters to have the server send only
   * that class / subject / year / term instead of every result in the school.
   */
  getList: async (filters: { classId?: string; subjectId?: string; academicYearId?: string; term?: string } = {}): Promise<Result[]> => {
    try {
      // DRF paginates /results/. We want every matching result,
      // so we follow `next` links until there are no more pages.
      const query = new URLSearchParams();
      if (filters.classId) query.set('class_id', filters.classId);
      if (filters.subjectId) query.set('subject', filters.subjectId);
      if (filters.academicYearId) query.set('academic_year', filters.academicYearId);
      if (filters.term) query.set('term', filters.term);
      const queryString = query.toString();
      let url: string | null = `${API_BASE_URL}/results/${queryString ? `?${queryString}` : ''}`;
      const allItems: any[] = [];

      while (url) {
        const response: Response = await fetch(url, {
          headers: getAuthHeaders(),
        });

        if (!response.ok) {
          break;
        }

        const data = await response.json().catch(() => {
          return null;
        });

        if (!data) {
          console.error('Results API: No data received for url:', url);
          break;
        }

        const pageItems = Array.isArray(data) ? data : (data.results || []);

        if (!Array.isArray(pageItems)) {
          console.error('Results API: Expected array or paginated results, got:', data);
          break;
        }

        allItems.push(...pageItems);

        // DRF pagination uses `next` with either absolute or relative URL
        url = typeof data.next === 'string' && data.next.length > 0 ? data.next : null;
      }

      // Convert Django format to frontend format
      const converted = allItems.map((item: any) => ({
        id: item.id.toString(),
        studentId: item.student.toString(),
        studentName: item.student_name,
        subjectId: item.subject.toString(),
        subject_name: item.subject_name || item.subjectId,
        term: item.term as 'first' | 'second' | 'third' | 'final',
        academicYear: item.academic_year_name,
        academicYearId: item.academic_year.toString(),
        classId: item.class_id,
        class: item.class_name,
        recordedClassId: item.recorded_class,
        classGrade: item.class_grade ?? undefined,
        payment_status: item.payment_status || false,
        // CA Scores
        ca1_score: parseFloat(item.ca1_score) || 0,
        ca2_score: parseFloat(item.ca2_score) || 0,
        ca3_score: parseFloat(item.ca3_score) || 0,
        ca4_score: parseFloat(item.ca4_score) || 0,
        ca_total: parseFloat(item.ca_total) || 0,
        // Exam Score
        exam_score: parseFloat(item.exam_score) || 0,
        // Calculated totals
        marks_obtained: parseFloat(item.marks_obtained) || 0,
        total_marks: parseFloat(item.total_marks) || 100,
        percentage: parseFloat(item.percentage) || 0,
        grade: item.grade || '',
        remarks: item.remarks || '',
        teacherId: item.uploaded_by?.toString() || '',
        createdAt: item.upload_date,
        updatedAt: item.upload_date,
      }));

      return converted;
    } catch (error) {
      console.error('Error in resultsApi.getList:', error);
      return [];
    }
  },

  create: async (resultData: {
    student: string;
    subject: string;
    academic_year: string;
    term: string;
    recorded_class: string;
    ca1_score: number;
    ca2_score: number;
    ca3_score: number;
    ca4_score: number;
    exam_score: number;
    remarks?: string;
  }): Promise<Result> => {
    const response = await fetch(`${API_BASE_URL}/results/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(resultData),
    });

    if (!response.ok) {
      // Log the error response
      const errorText = await response.text();
      console.error('Result creation failed:', response.status, errorText);
    }
    const data = await handleApiResponse<any>(response);

    // Convert response to Result format
    return {
      id: data.id.toString(),
      studentId: data.student.toString(),
      subjectId: data.subject.toString(),
      subject_name: data.subject_name,
      term: data.term,
      academicYear: data.academic_year_name,
      academicYearId: data.academic_year.toString(),
      ca1_score: parseFloat(data.ca1_score) || 0,
      ca2_score: parseFloat(data.ca2_score) || 0,
      ca3_score: parseFloat(data.ca3_score) || 0,
      ca4_score: parseFloat(data.ca4_score) || 0,
      ca_total: parseFloat(data.ca_total) || 0,
      exam_score: parseFloat(data.exam_score) || 0,
      marks_obtained: parseFloat(data.marks_obtained) || 0,
      total_marks: parseFloat(data.total_marks) || 100,
      percentage: parseFloat(data.percentage) || 0,
      grade: data.grade || '',
      remarks: data.remarks || '',
      teacherId: data.uploaded_by?.toString() || '',
      createdAt: data.upload_date,
      updatedAt: data.upload_date,
      payment_status: data.payment_status || false,
    };
  },

  update: async (id: string, resultData: {
    student?: string;
    subject?: string;
    academic_year?: string;
    term?: string;
    recorded_class?: string;
    ca1_score?: number;
    ca2_score?: number;
    ca3_score?: number;
    ca4_score?: number;
    exam_score?: number;
    remarks?: string;
  }): Promise<Result> => {
    const response = await fetch(`${API_BASE_URL}/results/${id}/`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(resultData),
    });
    const data = await handleApiResponse<any>(response);

    // Convert response to Result format
    return {
      id: data.id.toString(),
      studentId: data.student.toString(),
      subjectId: data.subject.toString(),
      subject_name: data.subject_name,
      term: data.term,
      academicYear: data.academic_year_name,
      academicYearId: data.academic_year.toString(),
      ca1_score: parseFloat(data.ca1_score) || 0,
      ca2_score: parseFloat(data.ca2_score) || 0,
      ca3_score: parseFloat(data.ca3_score) || 0,
      ca4_score: parseFloat(data.ca4_score) || 0,
      ca_total: parseFloat(data.ca_total) || 0,
      exam_score: parseFloat(data.exam_score) || 0,
      marks_obtained: parseFloat(data.marks_obtained) || 0,
      total_marks: parseFloat(data.total_marks) || 100,
      percentage: parseFloat(data.percentage) || 0,
      grade: data.grade || '',
      remarks: data.remarks || '',
      teacherId: data.uploaded_by?.toString() || '',
      createdAt: data.upload_date,
      updatedAt: data.upload_date,
      payment_status: data.payment_status || false,
    };
  },

  // Download result as PNG for a specific term and academic year
  downloadResult: async (studentId: string, term: string, academicYear: string): Promise<string> => {
    const response = await fetch(`${API_BASE_URL}/results/download/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        student_id: studentId,
        term: term,
        academic_year: academicYear,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Network error' }));
      throw new Error(errorData.message || `HTTP ${response.status}`);
    }

    // Return the download URL or blob
    const data = await response.json();
    return data.download_url || data.blob_url;
  },

  // Get results for a specific term and academic year for download
  getResultsForDownload: async (studentId: string, term: string, academicYear: string): Promise<{
    student: any;
    results: Result[];
    schoolInfo: {
      name: string;
      address: string;
      phone: string;
      email: string;
    };
    term: string;
    academicYear: string;
  }> => {
    const response = await fetch(`${API_BASE_URL}/results/student-term-results/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        student_id: studentId,
        term: term,
        academic_year: academicYear,
      }),
    });
    return handleApiResponse(response);
  },

  // Export all results that the current staff member can access
  exportResults: async (filters?: {
    class_id?: string;
    term?: string;
    academic_year?: string;
  }): Promise<Blob> => {
    const params = new URLSearchParams();
    if (filters?.class_id) params.append('class_id', filters.class_id);
    if (filters?.term) params.append('term', filters.term);
    if (filters?.academic_year) params.append('academic_year', filters.academic_year);

    const response = await fetch(`${API_BASE_URL}/results/export/?${params}`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('edumanage_token')}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Export failed: ${response.status}`);
    }

    return response.blob();
  },
};

// Fee Structure API
export const feeStructureApi = {
  getAll: async (): Promise<any[]> => {
    const items = await fetchAllResults(`${API_BASE_URL}/fee-structures/`);

    // Convert Django format to frontend format
    return items.map(item => ({
      id: item.id.toString(),
      academicYear: item.academic_year_name,
      academicYearId: item.academic_year.toString(),
      grade: item.grade,
      section: item.section || '',
      feeType: item.fee_type,
      gender: item.gender || '',
      department: item.department || '',
      term: item.term || '',
      studentType: item.student_type || 'new',
      amount: parseFloat(item.amount),
      description: item.description,
    }));
  },

  getByGradeAndYear: async (grade: number, academicYear: string): Promise<any[]> => {
    const params = new URLSearchParams();
    params.append('grade', grade.toString());
    params.append('academic_year', academicYear);

    const response = await fetch(`${API_BASE_URL}/fee-structures/?${params}`, {
      headers: getAuthHeaders(),
    });
    const data = await handleApiResponse<any[]>(response);

    // Convert Django format to frontend format
    return data.map(item => ({
      id: item.id.toString(),
      academicYear: item.academic_year_name,
      academicYearId: item.academic_year.toString(),
      grade: item.grade,
      section: item.section || '',
      feeType: item.fee_type,
      gender: item.gender || '',
      department: item.department || '',
      term: item.term || '',
      studentType: item.student_type || 'new',
      amount: parseFloat(item.amount),
      description: item.description,
    }));
  },

  getByAcademicYear: async (academicYear: string): Promise<any[]> => {
    const params = new URLSearchParams();
    params.append('academic_year', academicYear);

    const response = await fetch(`${API_BASE_URL}/fee-structures/?${params}`, {
      headers: getAuthHeaders(),
    });
    const data = await handleApiResponse<any[]>(response);

    // Convert Django format to frontend format
    return data.map(item => ({
      id: item.id.toString(),
      academicYear: item.academic_year_name,
      academicYearId: item.academic_year.toString(),
      grade: item.grade,
      section: item.section || '',
      feeType: item.fee_type,
      gender: item.gender || '',
      department: item.department || '',
      term: item.term || '',
      studentType: item.student_type || 'new',
      amount: parseFloat(item.amount),
      description: item.description,
    }));
  },

  create: async (payload: {
    academic_year: string;
    grade: number;
    fee_type: string;
    amount: number;
    description: string;
    gender?: 'male' | 'female' | '';
    department?: 'science' | 'arts' | '';
    student_type?: 'new' | 'returning';
    section?: string;
    term?: 'first' | 'second' | 'third' | '';
  }) => {
    const response = await fetch(`${API_BASE_URL}/fee-structures/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  update: async (id: string, payload: {
    academic_year?: string;
    grade?: number;
    fee_type?: string;
    amount?: number;
    description?: string;
    gender?: 'male' | 'female' | '';
    department?: 'science' | 'arts' | '';
    student_type?: 'new' | 'returning';
    section?: string;
    term?: 'first' | 'second' | 'third' | '';
  }) => {
    const response = await fetch(`${API_BASE_URL}/fee-structures/${id}/`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  delete: async (id: string) => {
    const response = await fetch(`${API_BASE_URL}/fee-structures/${id}/`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      // e.g. "Can't delete this fee: 3 payments are recorded under it."
      const errorData = await response.json().catch(() => ({}));
      throw new Error(formatApiError(errorData, response.status));
    }
  },
};

// Rankings API
export const rankingsApi = {
  getClassRankings: async (classId: string, term: string, academicYear: string) => {
    const params = new URLSearchParams({
      class_id: classId,
      term: term,
      academic_year: academicYear,
    });

    const url = `${API_BASE_URL}/rankings/class/?${params}`;

    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });

    const result = await handleApiResponse<any>(response);
    return result;
  },
};

// Fee API
export const feesApi = {
  getPayments: async (): Promise<FeeTransaction[]> => {
    const items = await fetchAllResults(`${API_BASE_URL}/fee-payments/`);

    // Convert Django format to frontend format
    return items.map(item => ({
      id: item.id.toString(),
      studentId: item.student.toString(),
      studentName: item.student_name,
      feeStructureId: item.fee_structure.toString(),
      feeStructureName: item.fee_type_name,
      amount: parseFloat(item.amount_paid || 0),
      totalAmount: parseFloat(item.total_amount || item.amount_paid || 0),
      status: item.status as 'paid' | 'pending' | 'overdue' | 'partial',
      paymentDate: item.payment_date,
      dueDate: item.due_date,
      paymentMethod: item.payment_method,
      transactionId: item.transaction_id,
      remarks: item.remarks,
      term: item.term as 'first' | 'second' | 'third',
      academicYear: item.academic_year_name,
      academicYearId: item.academic_year?.toString(),
    }));
  },

  getPaymentsByTerm: async (term: string, academicYear?: string): Promise<FeeTransaction[]> => {
    const params = new URLSearchParams();
    params.append('term', term);
    if (academicYear) {
      params.append('academic_year', academicYear);
    }

    const response = await fetch(`${API_BASE_URL}/fee-payments/?${params}`, {
      headers: getAuthHeaders(),
    });
    const data = await handleApiResponse<any[]>(response);

    // Convert Django format to frontend format
    return data.map(item => ({
      id: item.id.toString(),
      studentId: item.student.toString(),
      feeStructureId: item.fee_structure.toString(),
      amount: parseFloat(item.amount_paid),
      status: item.status as 'paid' | 'pending' | 'overdue' | 'partial',
      paymentDate: item.payment_date,
      dueDate: item.due_date,
      paymentMethod: item.payment_method,
      transactionId: item.transaction_id,
      remarks: item.remarks,
      term: item.term as 'first' | 'second' | 'third',
      academicYear: item.academic_year_name,
      academicYearId: item.academic_year?.toString(),
    }));
  },

  getStudentPayments: async (studentId: string): Promise<FeeTransaction[]> => {
    const response = await fetch(`${API_BASE_URL}/fee-payments/?student=${studentId}`, {
      headers: getAuthHeaders(),
    });
    const raw = await handleApiResponse<any>(response);
    const data: any[] = Array.isArray(raw) ? raw : (raw.results || []);

    // Convert Django format to frontend format
    return data.map(item => ({
      id: item.id.toString(),
      studentId: item.student.toString(),
      feeStructureId: item.fee_structure.toString(),
      amount: parseFloat(item.amount_paid),
      status: item.status as 'paid' | 'pending' | 'overdue' | 'partial',
      paymentDate: item.payment_date,
      dueDate: item.due_date,
      paymentMethod: item.payment_method,
      transactionId: item.transaction_id,
      remarks: item.remarks,
      term: item.term as 'first' | 'second' | 'third',
      academicYear: item.academic_year_name,
      academicYearId: item.academic_year?.toString(),
    }));
  },

  // The report card's "Next term" box: fee, resumption date and payment note (one student or a whole class).
  getNextTerm: async (params: {
    term: string;
    academicYearId?: string;
    studentId?: string;
    classId?: string;
  }): Promise<{
    nextTermLabel: string;
    nextSession: string | null;
    resumptionDate: string | null;
    students: Record<string, { fee: number | null; className: string; graduating: boolean }>;
  }> => {
    const query = new URLSearchParams({ term: params.term });
    if (params.academicYearId) query.set('academic_year', params.academicYearId);
    if (params.studentId) query.set('student', params.studentId);
    if (params.classId) query.set('class_id', params.classId);
    const response = await fetch(`${API_BASE_URL}/fees/next-term/?${query}`, { headers: getAuthHeaders() });
    const d = await handleApiResponse<any>(response);
    return {
      nextTermLabel: d.next_term_label,
      nextSession: d.next_session,
      resumptionDate: d.resumption_date,
      students: Object.fromEntries(
        Object.entries(d.students || {}).map(([id, v]: [string, any]) => [
          id,
          { fee: v.fee, className: v.class_name, graduating: v.graduating },
        ])
      ),
    };
  },

  // Re-measure every recorded payment against today's fees (management only).
  recalculateBalances: async (academicYearId?: string): Promise<{ checked: number; updated: number }> => {
    const response = await fetch(`${API_BASE_URL}/fee-payments/recalculate/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(academicYearId ? { academic_year: academicYearId } : {}),
    });
    return handleApiResponse<{ checked: number; updated: number }>(response);
  },

  createPayment: async (paymentData: {
    student: string;
    fee_structure: string;
    academic_year: string;
    term: string;
    amount_paid: number;
    total_amount: number;
    due_date: string;
    status?: string;
    payment_method: string;
    transaction_id?: string;
    remarks?: string;
  }): Promise<FeeTransaction> => {
    const response = await fetch(`${API_BASE_URL}/fee-payments/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(paymentData),
    });
    const data = await handleApiResponse<any>(response);

    // Convert response to FeeTransaction format
    return {
      id: data.id.toString(),
      studentId: data.student.toString(),
      feeStructureId: data.fee_structure.toString(),
      amount: parseFloat(data.amount_paid),
      status: data.status as 'paid' | 'pending' | 'overdue' | 'partial',
      paymentDate: data.payment_date,
      dueDate: data.due_date,
      paymentMethod: data.payment_method,
      transactionId: data.transaction_id,
      remarks: data.remarks,
      term: data.term as 'first' | 'second' | 'third',
      academicYear: data.academic_year_name,
      academicYearId: data.academic_year?.toString(),
    };
  },

  recordManualPayment: async (payload: {
    student_id: string;
    academic_year?: string;
    term?: string;
    amount: number;
    payment_method: string;
    reference?: string;
    remarks?: string;
  }): Promise<FeeTransaction> => {
    const response = await fetch(`${API_BASE_URL}/payments/record-manual/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await handleApiResponse<any>(response);

    return {
      id: data.id.toString(),
      studentId: data.student.toString(),
      feeStructureId: data.fee_structure?.toString(),
      amount: parseFloat(data.amount_paid),
      totalAmount: parseFloat(data.total_amount ?? data.amount_paid),
      status: data.status as 'paid' | 'pending' | 'overdue' | 'partial',
      paymentDate: data.payment_date,
      dueDate: data.due_date,
      paymentMethod: data.payment_method,
      transactionId: data.transaction_id,
      remarks: data.remarks,
      term: data.term as 'first' | 'second' | 'third',
      academicYear: data.academic_year_name,
      academicYearId: data.academic_year?.toString(),
    };
  },

  verifyPayment: async (payload: {
    transaction_id: string;
    student_id: string | number;
    term: string;
    academic_year: string;
    expected_amount: number;
    remarks?: string;
  }): Promise<FeeTransaction> => {
    const response = await fetch(`${API_BASE_URL}/payments/verify/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await handleApiResponse<any>(response);
    return {
      id: data.id.toString(),
      studentId: data.student.toString(),
      feeStructureId: data.fee_structure?.toString() ?? '',
      amount: parseFloat(data.amount_paid),
      totalAmount: parseFloat(data.total_amount || data.amount_paid),
      status: data.status as 'paid' | 'pending' | 'overdue' | 'partial',
      paymentDate: data.payment_date,
      dueDate: data.due_date,
      paymentMethod: data.payment_method,
      transactionId: data.transaction_id,
      remarks: data.remarks,
      term: data.term as 'first' | 'second' | 'third',
      academicYear: data.academic_year_name,
      academicYearId: data.academic_year?.toString(),
    };
  },
};

// Staff Salary API
export const staffSalaryApi = {
  list: async (filters?: { academic_year?: string; month?: number; staff?: string }): Promise<StaffSalary[]> => {
    const params = new URLSearchParams();
    if (filters?.academic_year) params.append('academic_year', filters.academic_year);
    if (filters?.month) params.append('month', String(filters.month));
    if (filters?.staff) params.append('staff', filters.staff);

    const url = params.toString()
      ? `${API_BASE_URL}/staff-salaries/?${params.toString()}`
      : `${API_BASE_URL}/staff-salaries/`;

    const results = await fetchAllResults(url);

    return results.map((item: any): StaffSalary => ({
      id: item.id.toString(),
      staffId: item.staff.toString(),
      staffName: item.staff_name,
      staffCode: item.staff_staff_id,
      academicYearId: item.academic_year.toString(),
      academicYearName: item.academic_year_name,
      month: item.month,
      monthName: item.month_display,
      amount: parseFloat(item.amount),
      paidDate: item.paid_date,
      voucherNumber: item.voucher_number || undefined,
      accountName: item.account_name || undefined,
      accountNumber: item.account_number || undefined,
      bankName: item.bank_name || undefined,
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    }));
  },

  upsert: async (payload: {
    id?: string;
    staff: string;
    academic_year: string;
    month: number;
    amount: number;
    voucher_number?: string;
    account_name?: string;
    account_number?: string;
    bank_name?: string;
    paid_date?: string;
  }): Promise<StaffSalary> => {
    const body = {
      staff: payload.staff,
      academic_year: payload.academic_year,
      month: payload.month,
      amount: payload.amount,
      voucher_number: payload.voucher_number || '',
      account_name: payload.account_name || '',
      account_number: payload.account_number || '',
      bank_name: payload.bank_name || '',
      paid_date: payload.paid_date,
    };

    const url = payload.id
      ? `${API_BASE_URL}/staff-salaries/${payload.id}/`
      : `${API_BASE_URL}/staff-salaries/`;

    const response = await fetch(url, {
      method: payload.id ? 'PATCH' : 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
    });

    const item = await handleApiResponse<any>(response);

    return {
      id: item.id.toString(),
      staffId: item.staff.toString(),
      staffName: item.staff_name,
      staffCode: item.staff_staff_id,
      academicYearId: item.academic_year.toString(),
      academicYearName: item.academic_year_name,
      month: item.month,
      monthName: item.month_display,
      amount: parseFloat(item.amount),
      paidDate: item.paid_date,
      voucherNumber: item.voucher_number || undefined,
      accountName: item.account_name || undefined,
      accountNumber: item.account_number || undefined,
      bankName: item.bank_name || undefined,
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    };
  },

  carryForward: async (payload: {
    academic_year: string;
    month: number;
    target_academic_year?: string;
  }): Promise<{ created: number; skipped: number; month: number; academic_year: string }> => {
    const response = await fetch(`${API_BASE_URL}/staff-salaries/carry-forward/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    return handleApiResponse(response);
  },
};

// Generic API functions
export const fetchClasses = async () => {
  return fetchAllResults(`${API_BASE_URL}/classes/`);
};

export const fetchSubjects = async () => {
  const response = await fetch(`${API_BASE_URL}/subjects/`, {
    headers: getAuthHeaders(),
  });
  return handleApiResponse<any>(response);
};

export interface SubjectEnrollment {
  subjectName: string;
  students: { id: string; studentId: string; name: string; enrolled: boolean }[];
}

const mapSubjectEnrollment = (data: any): SubjectEnrollment => ({
  subjectName: data.subject_name,
  students: (data.students || []).map((s: any) => ({
    id: s.id.toString(),
    studentId: s.student_id,
    name: s.name,
    enrolled: !!s.enrolled,
  })),
});

export const subjectsApi = {
  getAll: async (grade?: number) => {
    const url = grade
      ? `${API_BASE_URL}/subjects/?grade=${grade}`
      : `${API_BASE_URL}/subjects/`;
    const items = await fetchAllResults(url);
    return items.map((s: any) => ({
      id: s.id.toString(),
      name: s.name,
      code: s.code || '',
      description: s.description || '',
      grades: s.grades || [],
      isOptional: !!s.is_optional,
    }));
  },

  create: async (payload: { name: string; code?: string; description?: string; grades?: number[]; is_optional?: boolean }) => {
    const response = await fetch(`${API_BASE_URL}/subjects/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  update: async (id: string, payload: { name?: string; code?: string; description?: string; grades?: number[]; is_optional?: boolean }) => {
    const response = await fetch(`${API_BASE_URL}/subjects/${id}/`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  /** Who takes an optional subject (IRK, CRK...) in one class. */
  getEnrollment: async (subjectId: string, classId: string): Promise<SubjectEnrollment> => {
    const response = await fetch(`${API_BASE_URL}/subjects/${subjectId}/enrollment/?class_id=${classId}`, {
      headers: getAuthHeaders(),
    });
    return mapSubjectEnrollment(await handleApiResponse<any>(response));
  },

  /** Management: save the students who take the subject in that class. */
  saveEnrollment: async (subjectId: string, classId: string, studentIds: string[]): Promise<SubjectEnrollment> => {
    const response = await fetch(`${API_BASE_URL}/subjects/${subjectId}/enrollment/`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ class_id: classId, student_ids: studentIds.map(Number) }),
    });
    return mapSubjectEnrollment(await handleApiResponse<any>(response));
  },

  delete: async (id: string) => {
    const response = await fetch(`${API_BASE_URL}/subjects/${id}/`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Failed to delete subject');
  },
};

/** The dates the report card prints under "Next term"; blank dates are sent as null. */
export interface AcademicYearNextTermFields {
  first_term_resumes?: string | null;
  second_term_resumes?: string | null;
  third_term_resumes?: string | null;
  /** Date printed beside the signatures on each term's report card. */
  first_term_report_date?: string | null;
  second_term_report_date?: string | null;
  third_term_report_date?: string | null;
}

export const academicYearsApi = {
  getAll: async () => {
    return fetchAllResults(`${API_BASE_URL}/academic-years/`);
  },

  create: async (payload: { name: string; start_date: string; end_date: string; is_active?: boolean } & AcademicYearNextTermFields) => {
    const response = await fetch(`${API_BASE_URL}/academic-years/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  update: async (id: string, payload: { name?: string; start_date?: string; end_date?: string; is_active?: boolean } & AcademicYearNextTermFields) => {
    const response = await fetch(`${API_BASE_URL}/academic-years/${id}/`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  delete: async (id: string) => {
    const response = await fetch(`${API_BASE_URL}/academic-years/${id}/`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Failed to delete academic year');
  },

  setActive: async (id: string) => {
    const response = await fetch(`${API_BASE_URL}/academic-years/${id}/`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ is_active: true }),
    });
    return handleApiResponse<any>(response);
  },
};

export const getStudentTermFee = async (academicYearId: string, studentId?: string, term?: string) => {
  const params = new URLSearchParams({ academic_year: academicYearId });
  if (studentId) params.append('student_id', studentId);
  if (term) params.append('term', term);
  const response = await fetch(`${API_BASE_URL}/fees/student-term-fee/?${params}`, {
    headers: getAuthHeaders(),
  });
  return handleApiResponse<any>(response);
};

export const toggleResultsVisibility = async (
  academicYearId: string,
  visible: boolean,
  term?: 'first' | 'second' | 'third'
) => {
  const response = await fetch(`${API_BASE_URL}/academic-years/toggle-results/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ academic_year_id: academicYearId, visible, term }),
  });
  return handleApiResponse<any>(response);
};

export const fetchAcademicYears = async () => {
  return fetchAllResults(`${API_BASE_URL}/academic-years/`);
};

const mapStudentFromApi = (item: any): Student => {
  const className = item.current_class_name || '';
  const classParts = className.split(' ');
  const section = classParts.length > 1 ? classParts[classParts.length - 1] : '';
  const classId = item.current_class != null ? item.current_class.toString() : undefined;

  return {
    id: item.id.toString(),
    user: convertDjangoUser(item.user_details),
    studentId: item.student_id,
    class: className, // Keep full class name
    classId, // Current class FK id (for filtering by class + academic year)
    classAcademicYearId: item.current_class?.academic_year?.toString(),
    section: section,
    rollNumber: 0, // Would need to be added to Django model
    admissionDate: item.admission_date,
    gender: item.gender || '',
    department: item.department || '',
    studentType: item.student_type || 'new',
  };
};

// Users API
export const usersApi = {
  getStudents: async (classId?: string): Promise<Student[]> => {
    const url = classId
      ? `${API_BASE_URL}/students/?class_id=${encodeURIComponent(classId)}`
      : `${API_BASE_URL}/students/`;
    const results = await fetchAllResults(url);
    return results.map(mapStudentFromApi);
  },

  // Single-page, unpaginated search — used for typeahead pickers so a
  // school with hundreds of students doesn't have to load the whole roster
  // just to find one. Backend already caps this to PAGE_SIZE per request.
  searchStudents: async (query: string): Promise<Student[]> => {
    if (!query.trim()) return [];
    const response = await fetch(`${API_BASE_URL}/students/?search=${encodeURIComponent(query)}`, {
      headers: getAuthHeaders(),
    });
    const data = await handleApiResponse<any>(response);
    const results = Array.isArray(data) ? data : (data.results || []);
    return results.map(mapStudentFromApi);
  },

  // Create a new student user + profile and assign to a class
  createStudent: async (data: {
    username: string;
    password: string;
    firstName: string;
    lastName: string;
    email?: string;
    studentId: string;
    classId: string;
    gender?: 'male' | 'female' | '';
    department?: 'science' | 'arts' | '';
    studentType?: 'new' | 'returning';
  }): Promise<Student> => {
    try {
      // 1) Create the auth user with role=student
      const userPayload = {
        username: data.username,
        password: data.password,
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email || '',  // Send empty string instead of undefined
        role: 'student',
      };

      const userResponse = await fetch(`${API_BASE_URL}/users/`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(userPayload),
      });

      const createdUser = await handleApiResponse<any>(userResponse);

      // 2) Create the student profile linked to that user
      const studentPayload = {
        user: createdUser.id,
        student_id: data.studentId,
        current_class: data.classId,
        gender: data.gender || '',
        department: data.department || '',
        student_type: data.studentType || 'new',
      };

      const studentResponse = await fetch(`${API_BASE_URL}/students/`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(studentPayload),
      });

      const createdStudent = await handleApiResponse<any>(studentResponse);

    // 3) Normalize into our Student type
    const className = createdStudent.current_class_name || '';
    const classParts = className.split(' ');
    const section = classParts.length > 1 ? classParts[classParts.length - 1] : '';
    const classId = createdStudent.current_class != null ? createdStudent.current_class.toString() : undefined;

    return {
      id: createdStudent.id.toString(),
      user: convertDjangoUser(createdStudent.user_details),
      studentId: createdStudent.student_id,
      class: className,
      classId,
      classAcademicYearId: createdStudent.current_class?.academic_year?.toString(),
      section,
      rollNumber: 0,
      admissionDate: createdStudent.admission_date,
      gender: createdStudent.gender || '',
      department: createdStudent.department || '',
      studentType: createdStudent.student_type || 'new',
    };
    } catch (error) {
      console.error('Error in createStudent API:', error);
      throw error; // Re-throw to let the calling code handle it
    }
  },

  // Update an existing student (basic details + class assignment)
  updateStudent: async (
    id: string,
    data: {
      userId: string;
      username?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      studentId?: string;
      classId?: string;
      gender?: 'male' | 'female' | '';
      department?: 'science' | 'arts' | '';
      studentType?: 'new' | 'returning';
    }
  ): Promise<Student> => {
    try {
      // 1) Optionally update the linked auth user
      const userPayload: any = {};
      if (data.username !== undefined) userPayload.username = data.username;
      if (data.firstName !== undefined) userPayload.first_name = data.firstName;
      if (data.lastName !== undefined) userPayload.last_name = data.lastName;
      if (data.email !== undefined) userPayload.email = data.email;

      if (Object.keys(userPayload).length > 0) {
        const userResponse = await fetch(`${API_BASE_URL}/users/${data.userId}/`, {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify(userPayload),
        });
        await handleApiResponse<any>(userResponse);
      }

      // 2) Update the student profile
      const studentPayload: any = {};
      if (data.studentId !== undefined) studentPayload.student_id = data.studentId;
      if (data.classId !== undefined) studentPayload.current_class = data.classId;
      if (data.gender !== undefined) studentPayload.gender = data.gender;
      if (data.department !== undefined) studentPayload.department = data.department;
      if (data.studentType !== undefined) studentPayload.student_type = data.studentType;

      const studentResponse = await fetch(`${API_BASE_URL}/students/${id}/`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(studentPayload),
      });

      const updatedStudent = await handleApiResponse<any>(studentResponse);

      // 3) Normalize into our Student type (same mapping as getStudents/createStudent)
      const className = updatedStudent.current_class_name || '';
      const classParts = className.split(' ');
      const section = classParts.length > 1 ? classParts[classParts.length - 1] : '';
      const classId = updatedStudent.current_class != null ? updatedStudent.current_class.toString() : undefined;

      return {
        id: updatedStudent.id.toString(),
        user: convertDjangoUser(updatedStudent.user_details),
        studentId: updatedStudent.student_id,
        class: className,
        classId,
        classAcademicYearId: updatedStudent.current_class?.academic_year?.toString(),
        section,
        rollNumber: 0,
        admissionDate: updatedStudent.admission_date,
        gender: updatedStudent.gender || '',
        department: updatedStudent.department || '',
        studentType: updatedStudent.student_type || 'new',
      };
    } catch (error) {
      console.error('Error in updateStudent API:', error);
      throw error;
    }
  },

  // Delete a student (management only)
  // What deleting a student would also delete (results, fee payments, attendance).
  getStudentDeleteImpact: async (
    id: string
  ): Promise<{ results: number; feePayments: number; attendance: number }> => {
    const response = await fetch(`${API_BASE_URL}/students/${id}/delete-impact/`, {
      headers: getAuthHeaders(),
    });
    const data = await handleApiResponse<any>(response);
    return {
      results: data.counts?.results ?? 0,
      feePayments: data.counts?.fee_payments ?? 0,
      attendance: data.counts?.attendance ?? 0,
    };
  },

  // `confirmStudentId` is required by the server when the student has any records.
  deleteStudent: async (id: string, confirmStudentId?: string): Promise<void> => {
    const query = confirmStudentId ? `?confirm=${encodeURIComponent(confirmStudentId)}` : '';
    const response = await fetch(`${API_BASE_URL}/students/${id}/${query}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(formatApiError(errorData, response.status));
    }
  },

  // Create a new staff user + profile and assign initial details
  createStaff: async (data: {
    username: string;
    password: string;
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    address?: string;
    staffId: string;
    designation: string;
    qualification?: string;
    classId?: string;
  }): Promise<Staff> => {
    try {
      // 1) Create the auth user with role=staff
      const userPayload = {
        username: data.username,
        password: data.password,
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email || '',  // Send empty string instead of undefined
        phone_number: data.phone || '',
        address: data.address || '',
        role: 'staff',
      };

      const userResponse = await fetch(`${API_BASE_URL}/users/`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(userPayload),
      });

      const createdUser = await handleApiResponse<any>(userResponse);

      // 2) Create the staff profile linked to that user.
      // Leave the join date unset so the backend default is used.
      const staffPayload = {
        user: createdUser.id,
        staff_id: data.staffId,
        designation: data.designation,
        qualification: data.qualification || '',
      };

      const staffResponse = await fetch(`${API_BASE_URL}/staff/`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(staffPayload),
      });

      const createdStaff = await handleApiResponse<any>(staffResponse);

      // 3) Optionally assign this staff as class teacher for a class
      if (data.classId) {
        try {
          await fetch(`${API_BASE_URL}/staff/${createdStaff.id}/assign-class/`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ class_id: data.classId }),
          });
        } catch (assignError) {
          console.error('Failed to assign class to staff on create:', assignError);
          // Don't block staff creation if class assignment fails
        }
      }

      // 4) Normalize into our Staff type
      return {
        id: createdStaff.id.toString(),
        user: convertDjangoUser(createdStaff.user_details),
        staffId: createdStaff.staff_id,
        designation: createdStaff.designation,
        department: createdStaff.department || '',
        assignedClasses: createdStaff.assigned_classes?.map((c: any) => c.name) || [],
        assignedClassId: createdStaff.assigned_classes?.[0]?.id?.toString(),
        signatureUrl: createdStaff.signature || undefined,
        assignedClassAcademicYearId: createdStaff.assigned_classes?.[0]?.academic_year?.toString(),
        assignedSubjects: createdStaff.subjects?.map((s: any) => s.name) || [],
        joiningDate: createdStaff.joining_date,
        qualification: createdStaff.qualification || '',
        bankName: createdStaff.bank_name || '',
        accountNumber: createdStaff.account_number || '',
      };
    } catch (error) {
      console.error('Error in createStaff API:', error);
      throw error; // Re-throw to let the calling code handle it
    }
  },

  // Update an existing staff member (basic details + class assignments)
  updateStaff: async (
    id: string,
    data: {
      userId: string;
      username?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      address?: string;
      staffId?: string;
      designation?: string;
      joiningDate?: string;
      qualification?: string;
      bankName?: string;
      accountNumber?: string;
      classId?: string | null;
    }
  ): Promise<Staff> => {
    try {
      // 1) Optionally update the linked auth user
      const userPayload: any = {};
      if (data.username !== undefined) userPayload.username = data.username;
      if (data.firstName !== undefined) userPayload.first_name = data.firstName;
      if (data.lastName !== undefined) userPayload.last_name = data.lastName;
      if (data.email !== undefined) userPayload.email = data.email;
      if (data.phone !== undefined) userPayload.phone_number = data.phone;
      if (data.address !== undefined) userPayload.address = data.address;

      if (Object.keys(userPayload).length > 0) {
        const userResponse = await fetch(`${API_BASE_URL}/users/${data.userId}/`, {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify(userPayload),
        });
        await handleApiResponse<any>(userResponse);
      }

      // 2) Update the staff profile
      const staffPayload: any = {};
      if (data.staffId !== undefined) staffPayload.staff_id = data.staffId;
      if (data.designation !== undefined) staffPayload.designation = data.designation;
      if (data.joiningDate !== undefined) staffPayload.joining_date = data.joiningDate;
      if (data.qualification !== undefined) staffPayload.qualification = data.qualification;
      if (data.bankName !== undefined) staffPayload.bank_name = data.bankName;
      if (data.accountNumber !== undefined) staffPayload.account_number = data.accountNumber;
      // Class assignment is handled via a dedicated endpoint, not via staff payload

      const staffResponse = await fetch(`${API_BASE_URL}/staff/${id}/`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(staffPayload),
      });

      let updatedStaff = await handleApiResponse<any>(staffResponse);

      // 3) Optionally assign/unassign class teacher for this staff
      if (data.classId !== undefined) {
        try {
          const assignResponse = await fetch(`${API_BASE_URL}/staff/${id}/assign-class/`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ class_id: data.classId }),
          });
          updatedStaff = await handleApiResponse<any>(assignResponse);
        } catch (assignError) {
          console.error('Failed to assign class to staff on update:', assignError);
          // e.g. the class already has two class teachers: let the form show why.
          throw assignError;
        }
      }

      // Normalize into our Staff type using the latest representation
      return {
        id: updatedStaff.id.toString(),
        user: convertDjangoUser(updatedStaff.user_details),
        staffId: updatedStaff.staff_id,
        designation: updatedStaff.designation,
        department: updatedStaff.department || '',
        assignedClasses: updatedStaff.assigned_classes?.map((c: any) => c.name) || [],
        assignedClassId: updatedStaff.assigned_classes?.[0]?.id?.toString(),
        signatureUrl: updatedStaff.signature || undefined,
        assignedClassAcademicYearId: updatedStaff.assigned_classes?.[0]?.academic_year?.toString(),
        assignedSubjects: updatedStaff.subjects?.map((s: any) => s.name) || [],
        joiningDate: updatedStaff.joining_date,
        qualification: updatedStaff.qualification || '',
        bankName: updatedStaff.bank_name || '',
        accountNumber: updatedStaff.account_number || '',
      };
    } catch (error) {
      console.error('Error in updateStaff API:', error);
      throw error;
    }
  },

  // Delete a staff member (management only)
  deleteStaff: async (id: string): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/staff/${id}/`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Failed to delete staff member' }));
      throw new Error(errorData.message || `HTTP ${response.status}`);
    }
  },

  getStaff: async (): Promise<Staff[]> => {
    const results = await fetchAllResults(`${API_BASE_URL}/staff/`);

    // Convert Django format to frontend format
    return results.map((item: any) => ({
      id: item.id.toString(),
      user: convertDjangoUser(item.user_details),
      staffId: item.staff_id,
      designation: item.designation,
      department: '', // Django doesn't have department field
      assignedClasses: item.assigned_classes?.map((c: any) => c.name) || [],
      assignedClassId: item.assigned_classes?.[0]?.id?.toString(),
      assignedClassAcademicYearId: item.assigned_classes?.[0]?.academic_year?.toString(),
      assignedSubjects: item.subjects?.map((s: any) => s.name) || [],
      joiningDate: item.joining_date,
      qualification: item.qualification,
      bankName: item.bank_name || '',
      accountNumber: item.account_number || '',
      signatureUrl: item.signature || undefined,
    }));
  },

  /** Upload (or replace) a staff member's report-card signature. */
  uploadSignature: async (id: string, file: File): Promise<string | undefined> => {
    const form = new FormData();
    form.append('signature', file);
    const headers = { ...getAuthHeaders() } as Record<string, string>;
    delete headers['Content-Type']; // the browser sets the multipart boundary
    const response = await fetch(`${API_BASE_URL}/staff/${id}/signature/`, { method: 'POST', headers, body: form });
    const data = await handleApiResponse<any>(response);
    return data.signature || undefined;
  },

  removeSignature: async (id: string): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/staff/${id}/signature/`, { method: 'DELETE', headers: getAuthHeaders() });
    await handleApiResponse<any>(response);
  },

  getParents: async (): Promise<Parent[]> => {
    const results = await fetchAllResults(`${API_BASE_URL}/parents/`);

    // Convert Django format to frontend format
    return results.map((item: any) => ({
      id: item.id.toString(),
      user: convertDjangoUser(item.user_details),
      children: item.children_details?.map((child: any) => ({
        id: child.id.toString(),
        user: convertDjangoUser(child.user_details),
        studentId: child.student_id,
        class: child.current_class_name || '',
        section: '',
        rollNumber: 0,
        admissionDate: child.admission_date,
      })) || [],
    }));
  },

  linkChildren: async (parentId: string, studentIds: string[]) => {
    const response = await fetch(`${API_BASE_URL}/parents/${parentId}/`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ children: studentIds.map(Number) }),
    });
    return handleApiResponse<any>(response);
  },

  createParent: async (data: {
    firstName: string;
    lastName: string;
    email: string;
    username: string;
    password: string;
    phone?: string;
    occupation?: string;
  }) => {
    // 1. Create user account
    const userResponse = await fetch(`${API_BASE_URL}/users/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email,
        username: data.username,
        password: data.password,
        phone_number: data.phone || '',
        role: 'parent',
      }),
    });
    const createdUser = await handleApiResponse<any>(userResponse);

    // 2. Create parent profile (backend auto-generates parent_id)
    const parentResponse = await fetch(`${API_BASE_URL}/parents/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        user: createdUser.id,
        occupation: data.occupation || '',
      }),
    });
    return handleApiResponse<any>(parentResponse);
  },

  carryForward: async (payload: {
    academic_year: string;
    month: number;
    target_academic_year?: string;
  }): Promise<{ created: number; skipped: number; month: number; academic_year: string }> => {
    const response = await fetch(`${API_BASE_URL}/staff-salaries/carry-forward/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    return handleApiResponse(response);
  },
};

// Classes API
export const attendanceApi = {
  getByDate: async (date: string) => {
    const items = await fetchAllResults(`${API_BASE_URL}/attendance/?date=${date}`);
    return items.map((a: any) => ({
      id: a.id.toString(),
      studentId: a.student.toString(),
      studentName: a.student_name,
      date: a.date,
      status: a.status as 'present' | 'absent' | 'late' | 'excused',
      classPeriodId: a.class_period.toString(),
      remarks: a.remarks || '',
    }));
  },

  mark: async (payload: {
    student: number;
    date: string;
    status: string;
    class_period: number;
    remarks?: string;
  }) => {
    const response = await fetch(`${API_BASE_URL}/attendance/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  update: async (id: string, payload: { status: string; remarks?: string }) => {
    const response = await fetch(`${API_BASE_URL}/attendance/${id}/`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  // Days present/absent per student for one academic year (report cards), counted by the server.
  // Present includes late, absent includes excused, so present + absent = totalDays.
  getSummary: async (params: { academicYearId?: string; classId?: string; studentId?: string }): Promise<
    Record<string, { totalDays: number; present: number; absent: number; percentage: number }>
  > => {
    const query = new URLSearchParams();
    if (params.academicYearId) query.set('academic_year', params.academicYearId);
    if (params.classId) query.set('class_id', params.classId);
    if (params.studentId) query.set('student', params.studentId);
    const response = await fetch(`${API_BASE_URL}/attendance/summary/?${query}`, { headers: getAuthHeaders() });
    const data = await handleApiResponse<any>(response);
    return Object.fromEntries(
      (data.students || []).map((s: any) => [
        String(s.student),
        { totalDays: s.total_days, present: s.present, absent: s.absent, percentage: s.percentage },
      ])
    );
  },

  // Remove a whole day's attendance for one class (e.g. a weekend marked by mistake).
  deleteDay: async (date: string, classId: string): Promise<{ deleted: number }> => {
    const response = await fetch(`${API_BASE_URL}/attendance/delete-day/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ date, class_period: parseInt(classId) }),
    });
    return handleApiResponse<{ deleted: number }>(response);
  },

  getAll: async () => {
    const items = await fetchAllResults(`${API_BASE_URL}/attendance/`);
    return items.map((a: any) => ({
      id: a.id.toString(),
      studentId: a.student.toString(),
      studentName: a.student_name,
      date: a.date,
      status: a.status as 'present' | 'absent' | 'late' | 'excused',
      classPeriodId: a.class_period.toString(),
      remarks: a.remarks || '',
    }));
  },
};

export interface ReportSignatories {
  reportDate: string | null;
  classTeachers: { name: string; signature: string | null }[];
  head: { title: string; name: string; signature: string | null };
}

export const reportApi = {
  /** Who signs a class's report card, their signatures, and the term's report date. */
  getSignatories: async (params: { classId: string; academicYearId?: string; term?: string }): Promise<ReportSignatories> => {
    const query = new URLSearchParams({ class_id: params.classId });
    if (params.academicYearId) query.set('academic_year', params.academicYearId);
    if (params.term) query.set('term', params.term);
    const response = await fetch(`${API_BASE_URL}/report-signatories/?${query}`, { headers: getAuthHeaders() });
    const data = await handleApiResponse<any>(response);
    return {
      reportDate: data.report_date || null,
      classTeachers: data.class_teachers || [],
      head: data.head || { title: 'Principal', name: '', signature: null },
    };
  },
};

export const classesApi = {
  getAll: async (): Promise<Class[]> => {
    const results = await fetchAllResults(`${API_BASE_URL}/classes/`);
    return results.map((item: any) => ({
      id: item.id.toString(),
      name: item.name,
      grade: item.grade,
      section: item.section,
      academicYear: item.academic_year_name,
      academicYearId: item.academic_year.toString(),
      classTeacher: item.class_teacher?.toString(),
      classTeacherName: item.class_teacher_name,
      studentCount: item.student_count || 0,
    }));
  },

  create: async (payload: {
    name: string;
    grade: number;
    section: string;
    academic_year: string;
  }) => {
    const response = await fetch(`${API_BASE_URL}/classes/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  update: async (id: string, payload: { name?: string; section?: string; grade?: number }) => {
    const response = await fetch(`${API_BASE_URL}/classes/${id}/`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return handleApiResponse<any>(response);
  },

  delete: async (id: string) => {
    const response = await fetch(`${API_BASE_URL}/classes/${id}/`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Failed to delete class');
  },
};

// Promotion API
export const promotionApi = {
  preview: async (fromYearId: number, toYearId: number) => {
    const params = new URLSearchParams({
      from_academic_year: fromYearId.toString(),
      to_academic_year: toYearId.toString(),
    });
    const response = await fetch(`${API_BASE_URL}/promote-students/?${params}`, {
      headers: getAuthHeaders(),
    });
    return handleApiResponse<{
      students: {
        student_id: number;
        student_name: string;
        student_number: string;
        current_class: string | null;
        current_grade: number | null;
        next_class: string | null;
        next_class_id: number | null;
        can_promote: boolean;
      }[];
      from_year: string;
      to_year: string;
      total: number;
    }>(response);
  },

  execute: async (data: {
    from_academic_year: number;
    to_academic_year: number;
    repeated_student_ids: number[];
    graduated_student_ids: number[];
  }) => {
    const response = await fetch(`${API_BASE_URL}/promote-students/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleApiResponse<{
      promoted: number;
      repeated: number;
      graduated: number;
      no_class_found: string[];
      message: string;
    }>(response);
  },
};

// Generic API error handler
export const handleApiError = (error: any): string => {
  if (error.message) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'An unexpected error occurred';
};