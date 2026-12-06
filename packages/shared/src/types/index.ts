import type { DentitionType, ToothCondition } from '../constants/odontogram';

export type UserRole =
  | 'SUPER_ADMIN'
  | 'CLINIC_ADMIN'
  | 'RECEPTION_STAFF'
  | 'DENTIST'
  | 'PATIENT';

export type AppointmentStatus =
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'RESCHEDULED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW';

export type TreatmentStatus =
  | 'PLANNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'ON_HOLD'
  | 'CANCELLED';

export type MealTiming = 'BEFORE_FOOD' | 'AFTER_FOOD' | 'WITH_FOOD' | 'ANYTIME';

export type MediaCategory = 'XRAY' | 'BEFORE_PHOTO' | 'AFTER_PHOTO' | 'REPORT' | 'DOCUMENT';

export interface PublicClinicSummary {
  id: string;
  code: string;
  slug: string;
  name: string;
  phone: string;
  address: string;
  branches: Array<{
    id: string;
    name: string;
    code: string;
    city: string;
    address: string;
    isMainBranch: boolean;
  }>;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    clinicId: string;
    clinicCode: string;
    clinicName: string;
    mobileNumber: string;
    fullName: string;
    email?: string | null;
    role: UserRole;
  };
  patient?: PatientProfile | null;
  dentist?: DentistSummary | null;
  requiresProfileCompletion?: boolean;
}

export interface DentistSummary {
  id: string;
  userId: string;
  branchId: string;
  fullName: string;
  mobileNumber: string;
  registrationNo: string;
  specialties: string[];
  consultationFeeCents: number;
  slotDurationMins: number;
  isActive: boolean;
  schedules?: Array<{
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isWorkingDay: boolean;
  }>;
  leaves?: Array<{
    id: string;
    startDate: string;
    endDate: string;
    reason: string;
    status: string;
  }>;
}

export interface PatientProfile {
  id: string;
  clinicId: string;
  branchId: string;
  patientCode: string;
  fullName: string;
  dateOfBirth?: string | null;
  age?: number | null;
  gender?: string | null;
  mobileNumber: string;
  email?: string | null;
  address?: string | null;
  registrationDate: string;
  profileCompleted: boolean;
  allergiesSummary?: string | null;
  medicalAlerts?: string | null;
  primaryDentistId?: string | null;
  primaryDentist?: {
    id: string;
    fullName: string;
    specialties: string[];
  } | null;
  consultingDentists?: Array<{
    dentistId: string;
    fullName: string;
    specialties: string[];
    reason?: string | null;
  }>;
}

export interface AppointmentRecord {
  id: string;
  clinicId: string;
  branchId: string;
  branchName?: string;
  patientId: string;
  patientName?: string;
  patientCode?: string;
  patientMobile?: string;
  dentistId: string;
  dentistName?: string;
  requestedDate: string;
  preferredSlotLabel?: string | null;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  status: AppointmentStatus;
  chiefComplaint?: string | null;
  patientNotes?: string | null;
  adminNotes?: string | null;
  callLogNotes?: string | null;
  cancelledReason?: string | null;
  createdAt: string;
}

export interface ToothChartEntry {
  id: string;
  toothNumber: string;
  dentitionType: DentitionType;
  condition: ToothCondition;
  surfaces?: string | null;
  notes?: string | null;
  updatedAt: string;
}

export interface PrescriptionItemInput {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  mealTiming: MealTiming;
  specialInstructions?: string;
}

export interface PrescriptionRecord {
  id: string;
  prescriptionNumber: string;
  version: number;
  visitId: string;
  patientId: string;
  dentistId: string;
  dentistName?: string;
  notes?: string | null;
  issuedAt: string;
  items: Array<PrescriptionItemInput & { id: string }>;
  amendments: Array<{
    id: string;
    versionNumber: number;
    reason: string;
    amendedByDentistName?: string;
    amendedItemsJson: PrescriptionItemInput[];
    notes?: string | null;
    createdAt: string;
  }>;
}

export interface TreatmentSessionRecord {
  id: string;
  sessionNumber: number;
  procedureName: string;
  toothNumbers: string[];
  description?: string | null;
  status: TreatmentStatus;
  treatmentDate?: string | null;
  costCents: number;
  nextSessionDate?: string | null;
}

export interface TreatmentPlanRecord {
  id: string;
  patientId: string;
  dentistId: string;
  dentistName?: string;
  title: string;
  description?: string | null;
  status: TreatmentStatus;
  estimatedCostCents: number;
  startDate?: string | null;
  expectedEndDate?: string | null;
  sessions: TreatmentSessionRecord[];
}

export interface DentalVisitRecord {
  id: string;
  visitDate: string;
  dentistId: string;
  dentistName?: string;
  branchName?: string;
  chiefComplaint: string;
  medicalHistory?: string | null;
  dentalHistory?: string | null;
  allergies?: string | null;
  currentMedications?: string | null;
  clinicalObservations?: string | null;
  gumCondition?: string | null;
  oralHygiene?: string | null;
  dentalFindings?: string | null;
  diagnosis?: string | null;
  nextFollowUpDate?: string | null;
  recommendedTreatment?: string | null;
  doctorNotes?: string | null;
  patientInstructions?: string | null;
  toothObservations?: Array<{
    id: string;
    toothNumber: string;
    dentitionType: DentitionType;
    condition: ToothCondition;
    surface?: string | null;
    notes?: string | null;
  }>;
  treatmentSessions?: TreatmentSessionRecord[];
  prescriptions?: PrescriptionRecord[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  referenceId?: string | null;
  isRead: boolean;
  createdAt: string;
}
