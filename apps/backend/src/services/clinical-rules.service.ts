import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';

type TxClient = Prisma.TransactionClient | PrismaClient;

/**
 * Validates that a patient-requested date is between today (start of day)
 * and 7 calendar days ahead (inclusive end of 7th day).
 */
export function validateSevenDayAdvanceWindow(requestedDate: Date, referenceNow = new Date()): void {
  const startOfToday = new Date(referenceNow);
  startOfToday.setHours(0, 0, 0, 0);

  const maxAllowedEnd = new Date(startOfToday);
  maxAllowedEnd.setDate(maxAllowedEnd.getDate() + 7);
  maxAllowedEnd.setHours(23, 59, 59, 999);

  if (Number.isNaN(requestedDate.getTime())) {
    throw badRequest('Invalid requested appointment date', 'INVALID_DATE');
  }
  if (requestedDate < startOfToday) {
    throw badRequest('Appointment date cannot be in the past', 'PAST_DATE');
  }
  if (requestedDate > maxAllowedEnd) {
    throw badRequest(
      'Patients can only request appointments up to 7 days in advance',
      'BOOKING_WINDOW_EXCEEDED'
    );
  }
}

/**
 * Generates sequential clinic-scoped human-readable IDs (Patient ID, Rx #, Invoice #).
 */
export async function allocateClinicCode(
  tx: TxClient,
  clinicId: string,
  kind: 'PATIENT' | 'RX' | 'INVOICE'
): Promise<string> {
  const clinic = await tx.clinic.findUnique({ where: { id: clinicId } });
  if (!clinic) throw notFound('Clinic not found');

  if (kind === 'PATIENT') {
    const seq = clinic.nextPatientSeq;
    await tx.clinic.update({ where: { id: clinicId }, data: { nextPatientSeq: { increment: 1 } } });
    return `${clinic.patientIdPrefix}-${String(seq).padStart(4, '0')}`;
  }
  if (kind === 'RX') {
    const seq = clinic.nextRxSeq;
    await tx.clinic.update({ where: { id: clinicId }, data: { nextRxSeq: { increment: 1 } } });
    return `RX-${clinic.code}-${String(seq).padStart(5, '0')}`;
  }
  const seq = clinic.nextInvoiceSeq;
  await tx.clinic.update({ where: { id: clinicId }, data: { nextInvoiceSeq: { increment: 1 } } });
  return `INV-${clinic.code}-${String(seq).padStart(5, '0')}`;
}

/**
 * Ensures a dentist is neither on approved leave nor double-booked during [start, end].
 */
export async function ensureDentistSlotAvailable(
  tx: TxClient,
  params: {
    clinicId: string;
    dentistId: string;
    scheduledStart: Date;
    scheduledEnd: Date;
    excludeAppointmentId?: string;
  }
): Promise<void> {
  const { clinicId, dentistId, scheduledStart, scheduledEnd, excludeAppointmentId } = params;

  if (scheduledEnd <= scheduledStart) {
    throw badRequest('Appointment end time must be after start time', 'INVALID_TIME_RANGE');
  }

  const overlappingLeave = await tx.dentistLeave.findFirst({
    where: {
      clinicId,
      dentistId,
      status: 'APPROVED',
      startDate: { lte: scheduledEnd },
      endDate: { gte: scheduledStart },
    },
  });

  if (overlappingLeave) {
    throw conflict(
      `Dentist is on approved leave during this window (${overlappingLeave.reason})`,
      'DENTIST_ON_LEAVE'
    );
  }

  const overlappingAppointment = await tx.appointment.findFirst({
    where: {
      clinicId,
      dentistId,
      id: excludeAppointmentId ? { not: excludeAppointmentId } : undefined,
      status: { in: ['CONFIRMED', 'RESCHEDULED'] },
      scheduledStart: { lt: scheduledEnd },
      scheduledEnd: { gt: scheduledStart },
    },
  });

  if (overlappingAppointment) {
    throw conflict(
      'Double booking prevented: dentist already has a confirmed appointment in this time slot',
      'DOUBLE_BOOKING_CONFLICT'
    );
  }
}

/**
 * Verifies that a dentist is authorized to view/treat a patient within the same clinic
 * either as the primary assigned dentist or as an active authorized consulting dentist.
 */
export async function assertDentistAssignedToPatient(
  clinicId: string,
  dentistId: string,
  patientId: string
) {
  const patient = await prisma.patient.findFirst({
    where: { id: patientId, clinicId },
    include: {
      consultingDentists: {
        where: { dentistId, isActive: true },
      },
    },
  });

  if (!patient) {
    throw notFound('Patient not found in this clinic');
  }

  const isPrimary = patient.primaryDentistId === dentistId;
  const isConsulting = patient.consultingDentists.length > 0;

  if (!isPrimary && !isConsulting) {
    throw forbidden(
      'Access denied: patient is not assigned to you as primary or consulting dentist',
      'PATIENT_NOT_ASSIGNED'
    );
  }

  return { patient, assignmentRole: isPrimary ? 'PRIMARY' : 'CONSULTING' };
}

export function serializePatientProfile(patient: {
  id: string;
  clinicId: string;
  branchId: string;
  patientCode: string;
  fullName: string;
  dateOfBirth: Date | null;
  age: number | null;
  gender: string | null;
  mobileNumber: string;
  email: string | null;
  address: string | null;
  registrationDate: Date;
  profileCompleted: boolean;
  allergiesSummary: string | null;
  medicalAlerts: string | null;
  primaryDentistId: string | null;
  primaryDentist?: {
    id: string;
    specialties: string[];
    user: { fullName: string };
  } | null;
  consultingDentists?: Array<{
    dentistId: string;
    reason: string | null;
    dentist: { specialties: string[]; user: { fullName: string } };
  }>;
}) {
  return {
    id: patient.id,
    clinicId: patient.clinicId,
    branchId: patient.branchId,
    patientCode: patient.patientCode,
    fullName: patient.fullName,
    dateOfBirth: patient.dateOfBirth?.toISOString() ?? null,
    age: patient.age,
    gender: patient.gender,
    mobileNumber: patient.mobileNumber,
    email: patient.email,
    address: patient.address,
    registrationDate: patient.registrationDate.toISOString(),
    profileCompleted: patient.profileCompleted,
    allergiesSummary: patient.allergiesSummary,
    medicalAlerts: patient.medicalAlerts,
    primaryDentistId: patient.primaryDentistId,
    primaryDentist: patient.primaryDentist
      ? {
          id: patient.primaryDentist.id,
          fullName: patient.primaryDentist.user.fullName,
          specialties: patient.primaryDentist.specialties,
        }
      : null,
    consultingDentists:
      patient.consultingDentists?.map((c) => ({
        dentistId: c.dentistId,
        fullName: c.dentist.user.fullName,
        specialties: c.dentist.specialties,
        reason: c.reason,
      })) ?? [],
  };
}
