import type {
  AppointmentRecord,
  AuthSession,
  DentalVisitRecord,
  DentistSummary,
  NotificationItem,
  PatientProfile,
  PrescriptionItemInput,
  PrescriptionRecord,
  PublicClinicSummary,
  ToothChartEntry,
  TreatmentPlanRecord,
  TreatmentStatus,
} from '../types';
import type { DentitionType, ToothCondition } from '../constants/odontogram';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getToken?: () => string | null;
  onUnauthorized?: () => void;
}

export class DentalApiClient {
  private baseUrl: string;
  private getToken?: () => string | null;
  private onUnauthorized?: () => void;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.getToken = config.getToken;
    this.onUnauthorized = config.onUnauthorized;
  }

  setBaseUrl(url: string) {
    this.baseUrl = url.replace(/\/$/, '');
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = this.getToken?.();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const contentType = res.headers.get('content-type') || '';
    const payload = contentType.includes('application/json') ? await res.json() : await res.text();

    if (!res.ok) {
      if (res.status === 401) {
        this.onUnauthorized?.();
      }
      const msg =
        typeof payload === 'object' && payload !== null && 'error' in payload
          ? String((payload as { error: unknown }).error)
          : `Request failed with status ${res.status}`;
      throw new ApiError(
        msg,
        res.status,
        typeof payload === 'object' && payload !== null && 'code' in payload
          ? String((payload as { code: unknown }).code)
          : undefined,
        payload
      );
    }

    return payload as T;
  }

  // Public & Auth
  listPublicClinics() {
    return this.request<{ clinics: PublicClinicSummary[] }>('/api/v1/public/clinics');
  }

  listSubscriptionPlans() {
    return this.request<{ plans: Array<Record<string, unknown>> }>('/api/v1/public/plans');
  }

  onboardClinic(body: {
    clinicName: string;
    clinicCode: string;
    phone: string;
    email: string;
    address: string;
    branchName: string;
    adminName: string;
    adminMobile: string;
    planCode: string;
    billingCycle: 'MONTHLY' | 'YEARLY';
  }) {
    return this.request<{ clinic: Record<string, unknown>; adminUser: Record<string, unknown> }>(
      '/api/v1/public/clinics/onboard',
      { method: 'POST', body: JSON.stringify(body) }
    );
  }

  requestOtp(body: {
    clinicCode: string;
    mobileNumber: string;
    portalType: 'PATIENT' | 'DOCTOR' | 'ADMIN' | 'STAFF_DOCTOR';
  }) {
    return this.request<{ message: string; expiresInSeconds: number; devOtpHint?: string }>(
      '/api/v1/auth/otp/request',
      { method: 'POST', body: JSON.stringify(body) }
    );
  }

  verifyOtp(body: {
    clinicCode: string;
    mobileNumber: string;
    otp: string;
    portalType: 'PATIENT' | 'DOCTOR' | 'ADMIN' | 'STAFF_DOCTOR';
  }) {
    return this.request<AuthSession>('/api/v1/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  getMe() {
    return this.request<AuthSession['user'] & { patient?: PatientProfile; dentist?: DentistSummary }>(
      '/api/v1/auth/me'
    );
  }

  getNotifications() {
    return this.request<{ notifications: NotificationItem[] }>('/api/v1/notifications');
  }

  markNotificationRead(id: string) {
    return this.request<{ notification: NotificationItem }>(`/api/v1/notifications/${id}/read`, {
      method: 'PATCH',
    });
  }

  // Patient endpoints
  getPatientDashboard() {
    return this.request<{
      profile: PatientProfile;
      upcomingAppointments: AppointmentRecord[];
      recentVisits: DentalVisitRecord[];
      treatmentPlans: TreatmentPlanRecord[];
      prescriptions: PrescriptionRecord[];
      invoices?: Array<Record<string, unknown>>;
      mediaCount: number;
      unreadNotifications: number;
    }>('/api/v1/patient/dashboard');
  }

  updatePatientProfile(body: {
    fullName: string;
    dateOfBirth?: string;
    age?: number;
    gender?: string;
    email?: string;
    address?: string;
  }) {
    return this.request<{ profile: PatientProfile }>('/api/v1/patient/profile', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  getPatientAvailability(branchId?: string) {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return this.request<{
      maxBookingDate: string;
      dentists: DentistSummary[];
      branches: Array<{ id: string; name: string; code: string; address: string }>;
    }>(`/api/v1/patient/availability${q}`);
  }

  getPatientAppointments() {
    return this.request<{ appointments: AppointmentRecord[] }>('/api/v1/patient/appointments');
  }

  requestPatientAppointment(body: {
    branchId: string;
    dentistId: string;
    requestedDate: string;
    preferredSlotLabel: string;
    chiefComplaint?: string;
    patientNotes?: string;
  }) {
    return this.request<{ appointment: AppointmentRecord }>('/api/v1/patient/appointments', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  cancelPatientAppointment(id: string, reason?: string) {
    return this.request<{ appointment: AppointmentRecord }>(
      `/api/v1/patient/appointments/${id}/cancel`,
      { method: 'PATCH', body: JSON.stringify({ reason }) }
    );
  }

  getPatientVisits() {
    return this.request<{ visits: DentalVisitRecord[] }>('/api/v1/patient/visits');
  }

  getPatientOdontogram() {
    return this.request<{ teeth: ToothChartEntry[] }>('/api/v1/patient/odontogram');
  }

  getPatientPrescriptions() {
    return this.request<{ prescriptions: PrescriptionRecord[] }>('/api/v1/patient/prescriptions');
  }

  getPatientTreatmentPlans() {
    return this.request<{ treatmentPlans: TreatmentPlanRecord[] }>('/api/v1/patient/treatment-plans');
  }

  getPatientMedia() {
    return this.request<{ media: Array<Record<string, unknown>> }>('/api/v1/patient/media');
  }

  getPatientInvoices() {
    return this.request<{ invoices: Array<Record<string, unknown>> }>('/api/v1/patient/invoices');
  }

  // Doctor endpoints
  getDoctorDashboard() {
    return this.request<{
      stats: {
        assignedPatientsCount: number;
        todayAppointmentsCount: number;
        upcomingAppointmentsCount: number;
        pendingConsultationsCount: number;
        followUpPatientsCount: number;
      };
      todayAppointments: AppointmentRecord[];
      upcomingAppointments: AppointmentRecord[];
      recentVisits: DentalVisitRecord[];
      followUpPatients: Array<Record<string, unknown>>;
      dentist: DentistSummary;
    }>('/api/v1/doctor/dashboard');
  }

  getDoctorPatients(search = '') {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.request<{ patients: Array<PatientProfile & { assignmentRole: string }> }>(
      `/api/v1/doctor/patients${q}`
    );
  }

  getDoctorPatientChart(patientId: string) {
    return this.request<{
      patient: PatientProfile;
      odontogram: ToothChartEntry[];
      visits: DentalVisitRecord[];
      treatmentPlans: TreatmentPlanRecord[];
      prescriptions: PrescriptionRecord[];
      media: Array<Record<string, unknown>>;
      specialized: {
        endodontic: Array<Record<string, unknown>>;
        orthodontic: Array<Record<string, unknown>>;
        implants: Array<Record<string, unknown>>;
        periodontal: Array<Record<string, unknown>>;
      };
      consents: Array<Record<string, unknown>>;
    }>(`/api/v1/doctor/patients/${patientId}`);
  }

  updateToothChart(
    patientId: string,
    body: {
      toothNumber: string;
      dentitionType: DentitionType;
      condition: ToothCondition;
      surfaces?: string;
      notes?: string;
    }
  ) {
    return this.request<{ tooth: ToothChartEntry }>(
      `/api/v1/doctor/patients/${patientId}/odontogram`,
      { method: 'PUT', body: JSON.stringify(body) }
    );
  }

  createConsultation(body: {
    patientId: string;
    appointmentId?: string;
    chiefComplaint: string;
    medicalHistory?: string;
    dentalHistory?: string;
    allergies?: string;
    currentMedications?: string;
    clinicalObservations?: string;
    gumCondition?: string;
    oralHygiene?: string;
    dentalFindings?: string;
    diagnosis?: string;
    nextFollowUpDate?: string;
    recommendedTreatment?: string;
    doctorNotes?: string;
    patientInstructions?: string;
    toothObservations?: Array<{
      toothNumber: string;
      dentitionType: DentitionType;
      condition: ToothCondition;
      surface?: string;
      notes?: string;
    }>;
    procedures?: Array<{
      procedureName: string;
      toothNumbers: string[];
      description?: string;
      status: TreatmentStatus;
      costCents?: number;
      nextSessionDate?: string;
    }>;
    prescriptionItems?: PrescriptionItemInput[];
    prescriptionNotes?: string;
  }) {
    return this.request<{ visit: DentalVisitRecord }>('/api/v1/doctor/consultations', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  createTreatmentPlan(body: {
    patientId: string;
    title: string;
    description?: string;
    estimatedCostCents?: number;
    expectedEndDate?: string;
    sessions: Array<{
      sessionNumber: number;
      procedureName: string;
      toothNumbers: string[];
      description?: string;
      status?: TreatmentStatus;
      costCents?: number;
    }>;
  }) {
    return this.request<{ treatmentPlan: TreatmentPlanRecord }>('/api/v1/doctor/treatment-plans', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  updateTreatmentPlanStatus(
    planId: string,
    body: { status?: TreatmentStatus; sessionId?: string; sessionStatus?: TreatmentStatus }
  ) {
    return this.request<{ treatmentPlan: TreatmentPlanRecord }>(
      `/api/v1/doctor/treatment-plans/${planId}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  }

  amendPrescription(
    prescriptionId: string,
    body: { reason: string; items: PrescriptionItemInput[]; notes?: string }
  ) {
    return this.request<{ prescription: PrescriptionRecord }>(
      `/api/v1/doctor/prescriptions/${prescriptionId}/amendments`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  }

  createPrescription(body: {
    patientId: string;
    visitId?: string;
    notes?: string;
    items: PrescriptionItemInput[];
  }) {
    return this.request<{ prescription: PrescriptionRecord }>('/api/v1/doctor/prescriptions', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  createDoctorLeave(body: { startDate: string; endDate: string; reason: string }) {
    return this.request<{ leave: Record<string, unknown> }>('/api/v1/doctor/leaves', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  addSpecializedRecord(
    patientId: string,
    body: {
      type: 'ENDODONTIC' | 'ORTHODONTIC' | 'IMPLANT' | 'PERIODONTAL';
      data: Record<string, unknown>;
    }
  ) {
    return this.request<{ record: Record<string, unknown> }>(
      `/api/v1/doctor/patients/${patientId}/specialized`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  }

  addPatientMedia(
    patientId: string,
    body: {
      category: 'XRAY' | 'BEFORE_PHOTO' | 'AFTER_PHOTO' | 'REPORT' | 'DOCUMENT';
      title: string;
      toothNumber?: string;
      fileBase64?: string;
      fileName?: string;
      mimeType?: string;
    }
  ) {
    return this.request<{ media: Record<string, unknown> }>(
      `/api/v1/doctor/patients/${patientId}/media`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  }

  // Admin endpoints
  getAdminDashboard() {
    return this.request<{
      stats: {
        totalPatients: number;
        totalDentists: number;
        pendingConfirmations: number;
        todayConfirmed: number;
        totalRevenueCents: number;
        outstandingCents: number;
      };
      pendingAppointments: AppointmentRecord[];
      todayAppointments: AppointmentRecord[];
    }>('/api/v1/admin/dashboard');
  }

  getAdminClinic() {
    return this.request<{
      clinic: Record<string, unknown>;
      branches: Array<Record<string, unknown>>;
      subscription: Record<string, unknown> | null;
    }>('/api/v1/admin/clinic');
  }

  createBranch(body: { name: string; code: string; phone: string; address: string; city: string }) {
    return this.request<{ branch: Record<string, unknown> }>('/api/v1/admin/branches', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  getAdminPatients(search = '') {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.request<{ patients: PatientProfile[] }>(`/api/v1/admin/patients${q}`);
  }

  getAdminPatientDetail(patientId: string) {
    return this.request<{
      patient: PatientProfile;
      visits: DentalVisitRecord[];
      prescriptions: PrescriptionRecord[];
      invoices: Array<Record<string, unknown>>;
      assignmentHistory: Array<Record<string, unknown>>;
    }>(`/api/v1/admin/patients/${patientId}`);
  }

  getAdminPrescriptions() {
    return this.request<{
      prescriptions: Array<
        PrescriptionRecord & {
          patientName: string;
          patientCode: string;
          patientAge?: number | null;
          patientGender?: string | null;
          dentistRegistrationNo?: string;
          dentistSpecialties?: string[];
        }
      >;
    }>('/api/v1/admin/prescriptions');
  }

  createAdminAppointment(body: {
    branchId: string;
    patientId: string;
    dentistId: string;
    scheduledStart: string;
    scheduledEnd: string;
    chiefComplaint?: string;
    adminNotes?: string;
  }) {
    return this.request<{ appointment: AppointmentRecord }>('/api/v1/admin/appointments', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  registerAdminPatient(body: {
    branchId: string;
    fullName: string;
    mobileNumber: string;
    dateOfBirth?: string;
    age?: number;
    gender?: string;
    email?: string;
    address?: string;
    primaryDentistId?: string;
  }) {
    return this.request<{ patient: PatientProfile }>('/api/v1/admin/patients', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  assignPatientDentist(
    patientId: string,
    body: {
      primaryDentistId?: string;
      addConsultingDentistId?: string;
      removeConsultingDentistId?: string;
      reason?: string;
    }
  ) {
    return this.request<{ patient: PatientProfile }>(
      `/api/v1/admin/patients/${patientId}/assign-dentist`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  }

  getAdminDentists() {
    return this.request<{ dentists: DentistSummary[] }>('/api/v1/admin/dentists');
  }

  createAdminDentist(body: {
    branchId: string;
    fullName: string;
    mobileNumber: string;
    email?: string;
    registrationNo: string;
    specialties: string[];
    consultationFeeCents: number;
    slotDurationMins: number;
  }) {
    return this.request<{ dentist: DentistSummary }>('/api/v1/admin/dentists', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  addAdminDentistLeave(
    dentistId: string,
    body: { startDate: string; endDate: string; reason: string }
  ) {
    return this.request<{ leave: Record<string, unknown> }>(
      `/api/v1/admin/dentists/${dentistId}/leaves`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  }

  getAdminAppointments(status?: string) {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ appointments: AppointmentRecord[] }>(`/api/v1/admin/appointments${q}`);
  }

  confirmAdminAppointment(
    appointmentId: string,
    body: {
      dentistId?: string;
      scheduledStart: string;
      scheduledEnd: string;
      callLogNotes?: string;
      adminNotes?: string;
    }
  ) {
    return this.request<{ appointment: AppointmentRecord }>(
      `/api/v1/admin/appointments/${appointmentId}/confirm`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  }

  updateAdminAppointmentStatus(
    appointmentId: string,
    body: {
      status: 'RESCHEDULED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
      scheduledStart?: string;
      scheduledEnd?: string;
      reason?: string;
    }
  ) {
    return this.request<{ appointment: AppointmentRecord }>(
      `/api/v1/admin/appointments/${appointmentId}/status`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  }

  getAdminInvoices() {
    return this.request<{ invoices: Array<Record<string, unknown>> }>('/api/v1/admin/invoices');
  }

  createAdminInvoice(body: {
    patientId: string;
    items: Array<{ description: string; toothNumber?: string; quantity: number; unitPriceCents: number }>;
    notes?: string;
  }) {
    return this.request<{ invoice: Record<string, unknown> }>('/api/v1/admin/invoices', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  recordInvoicePayment(
    invoiceId: string,
    body: { amountCents: number; method: 'CASH' | 'CARD' | 'UPI' | 'INSURANCE'; reference?: string }
  ) {
    return this.request<{ payment: Record<string, unknown> }>(
      `/api/v1/admin/invoices/${invoiceId}/payments`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  }

  getOperationalReports() {
    return this.request<Record<string, unknown>>('/api/v1/admin/reports/operations');
  }

  getAuditLogs() {
    return this.request<{ logs: Array<Record<string, unknown>> }>('/api/v1/admin/audit-logs');
  }
}
