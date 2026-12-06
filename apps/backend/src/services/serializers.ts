import type {
  Appointment,
  Branch,
  DentalVisit,
  DentistProfile,
  Patient,
  Prescription,
  PrescriptionAmendment,
  PrescriptionItem,
  TreatmentPlan,
  TreatmentSession,
  User,
  VisitToothObservation,
} from '@prisma/client';

type AppointmentWithRelations = Appointment & {
  branch?: Branch | null;
  patient?: Patient | null;
  dentist?: (DentistProfile & { user: User }) | null;
};

export function serializeAppointment(a: AppointmentWithRelations) {
  return {
    id: a.id,
    clinicId: a.clinicId,
    branchId: a.branchId,
    branchName: a.branch?.name,
    patientId: a.patientId,
    patientName: a.patient?.fullName,
    patientCode: a.patient?.patientCode,
    patientMobile: a.patient?.mobileNumber,
    dentistId: a.dentistId,
    dentistName: a.dentist?.user?.fullName,
    requestedDate: a.requestedDate.toISOString(),
    preferredSlotLabel: a.preferredSlotLabel,
    scheduledStart: a.scheduledStart?.toISOString() ?? null,
    scheduledEnd: a.scheduledEnd?.toISOString() ?? null,
    status: a.status,
    chiefComplaint: a.chiefComplaint,
    patientNotes: a.patientNotes,
    adminNotes: a.adminNotes,
    callLogNotes: a.callLogNotes,
    cancelledReason: a.cancelledReason,
    createdAt: a.createdAt.toISOString(),
  };
}

type PrescriptionWithRelations = Prescription & {
  dentist?: (DentistProfile & { user: User }) | null;
  items: PrescriptionItem[];
  amendments: Array<PrescriptionAmendment & { amendedByDentist?: DentistProfile & { user: User } }>;
};

export function serializePrescription(rx: PrescriptionWithRelations) {
  return {
    id: rx.id,
    prescriptionNumber: rx.prescriptionNumber,
    version: rx.version,
    visitId: rx.visitId,
    patientId: rx.patientId,
    dentistId: rx.dentistId,
    dentistName: rx.dentist?.user?.fullName,
    notes: rx.notes,
    issuedAt: rx.issuedAt.toISOString(),
    items: rx.items.map((item) => ({
      id: item.id,
      medicineName: item.medicineName,
      dosage: item.dosage,
      frequency: item.frequency,
      duration: item.duration,
      mealTiming: item.mealTiming,
      specialInstructions: item.specialInstructions ?? undefined,
    })),
    amendments: rx.amendments.map((am) => ({
      id: am.id,
      versionNumber: am.versionNumber,
      reason: am.reason,
      amendedByDentistName: am.amendedByDentist?.user?.fullName,
      amendedItemsJson: am.amendedItemsJson,
      notes: am.notes,
      createdAt: am.createdAt.toISOString(),
    })),
  };
}

export function serializeTreatmentSession(s: TreatmentSession) {
  return {
    id: s.id,
    sessionNumber: s.sessionNumber,
    procedureName: s.procedureName,
    toothNumbers: s.toothNumbers,
    description: s.description,
    status: s.status,
    treatmentDate: s.treatmentDate?.toISOString() ?? null,
    costCents: s.costCents,
    nextSessionDate: s.nextSessionDate?.toISOString() ?? null,
  };
}

export function serializeTreatmentPlan(
  p: TreatmentPlan & { dentist?: (DentistProfile & { user: User }) | null; sessions: TreatmentSession[] }
) {
  return {
    id: p.id,
    patientId: p.patientId,
    dentistId: p.dentistId,
    dentistName: p.dentist?.user?.fullName,
    title: p.title,
    description: p.description,
    status: p.status,
    estimatedCostCents: p.estimatedCostCents,
    startDate: p.startDate?.toISOString() ?? null,
    expectedEndDate: p.expectedEndDate?.toISOString() ?? null,
    sessions: p.sessions.sort((a, b) => a.sessionNumber - b.sessionNumber).map(serializeTreatmentSession),
  };
}

type VisitWithRelations = DentalVisit & {
  dentist?: (DentistProfile & { user: User }) | null;
  branch?: Branch | null;
  toothObservations?: VisitToothObservation[];
  treatmentSessions?: TreatmentSession[];
  prescriptions?: PrescriptionWithRelations[];
};

export function serializeVisit(v: VisitWithRelations) {
  return {
    id: v.id,
    visitDate: v.visitDate.toISOString(),
    dentistId: v.dentistId,
    dentistName: v.dentist?.user?.fullName,
    branchName: v.branch?.name,
    chiefComplaint: v.chiefComplaint,
    medicalHistory: v.medicalHistory,
    dentalHistory: v.dentalHistory,
    allergies: v.allergies,
    currentMedications: v.currentMedications,
    clinicalObservations: v.clinicalObservations,
    gumCondition: v.gumCondition,
    oralHygiene: v.oralHygiene,
    dentalFindings: v.dentalFindings,
    diagnosis: v.diagnosis,
    nextFollowUpDate: v.nextFollowUpDate?.toISOString() ?? null,
    recommendedTreatment: v.recommendedTreatment,
    doctorNotes: v.doctorNotes,
    patientInstructions: v.patientInstructions,
    toothObservations: v.toothObservations ?? [],
    treatmentSessions: v.treatmentSessions?.map(serializeTreatmentSession) ?? [],
    prescriptions: v.prescriptions?.map(serializePrescription) ?? [],
  };
}
