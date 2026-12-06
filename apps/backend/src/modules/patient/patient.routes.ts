import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { asyncHandler, authenticate, requireRoles } from '../../middleware/auth';
import { badRequest, conflict, notFound } from '../../lib/errors';
import {
  serializePatientProfile,
  validateSevenDayAdvanceWindow,
} from '../../services/clinical-rules.service';
import {
  serializeAppointment,
  serializePrescription,
  serializeTreatmentPlan,
  serializeVisit,
} from '../../services/serializers';
import { dispatchNotification } from '../../providers/notifications';
import { recordAuditLog } from '../../services/audit.service';
import { storageProvider } from '../../providers/storage';

export const patientRouter = Router();

patientRouter.use(authenticate, requireRoles('PATIENT'));

async function requirePatientRecord(userId: string, clinicId: string) {
  const patient = await prisma.patient.findFirst({
    where: { userId, clinicId },
    include: {
      primaryDentist: { include: { user: true } },
      consultingDentists: {
        where: { isActive: true },
        include: { dentist: { include: { user: true } } },
      },
    },
  });
  if (!patient) throw notFound('Patient profile not found in this clinic');
  return patient;
}

patientRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const patient = await requirePatientRecord(req.auth!.sub, clinicId);

    const [
      upcomingAppointments,
      recentVisits,
      treatmentPlans,
      prescriptions,
      invoices,
      mediaCount,
      unreadNotifications,
    ] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          clinicId,
          patientId: patient.id,
          status: { in: ['PENDING_CONFIRMATION', 'CONFIRMED', 'RESCHEDULED'] },
        },
        include: { branch: true, dentist: { include: { user: true } }, patient: true },
        orderBy: { requestedDate: 'asc' },
        take: 10,
      }),
      prisma.dentalVisit.findMany({
        where: { clinicId, patientId: patient.id },
        include: {
          branch: true,
          dentist: { include: { user: true } },
          toothObservations: true,
          treatmentSessions: true,
          prescriptions: {
            include: {
              dentist: { include: { user: true } },
              items: true,
              amendments: { include: { amendedByDentist: { include: { user: true } } } },
            },
          },
        },
        orderBy: { visitDate: 'desc' },
        take: 10,
      }),
      prisma.treatmentPlan.findMany({
        where: { clinicId, patientId: patient.id },
        include: { dentist: { include: { user: true } }, sessions: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.prescription.findMany({
        where: { clinicId, patientId: patient.id },
        include: {
          dentist: { include: { user: true } },
          items: true,
          amendments: {
            include: { amendedByDentist: { include: { user: true } } },
            orderBy: { versionNumber: 'asc' },
          },
        },
        orderBy: { issuedAt: 'desc' },
        take: 10,
      }),
      prisma.invoice.findMany({
        where: { clinicId, patientId: patient.id },
        include: { items: true, payments: true },
        orderBy: { issuedAt: 'desc' },
        take: 10,
      }),
      prisma.dentalMedia.count({ where: { clinicId, patientId: patient.id } }),
      prisma.notification.count({ where: { clinicId, userId: req.auth!.sub, isRead: false } }),
    ]);

    res.json({
      profile: serializePatientProfile(patient),
      upcomingAppointments: upcomingAppointments.map(serializeAppointment),
      recentVisits: recentVisits.map(serializeVisit),
      treatmentPlans: treatmentPlans.map(serializeTreatmentPlan),
      prescriptions: prescriptions.map(serializePrescription),
      invoices,
      mediaCount,
      unreadNotifications,
    });
  })
);

patientRouter.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const patient = await requirePatientRecord(req.auth!.sub, req.auth!.clinicId);
    res.json({ profile: serializePatientProfile(patient) });
  })
);

const updateProfileSchema = z.object({
  fullName: z.string().min(2),
  dateOfBirth: z.string().optional(),
  age: z.coerce.number().int().min(0).max(120).optional(),
  gender: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
});

patientRouter.put(
  '/profile',
  asyncHandler(async (req, res) => {
    const input = updateProfileSchema.parse(req.body);
    const clinicId = req.auth!.clinicId;
    const existing = await requirePatientRecord(req.auth!.sub, clinicId);

    const dob = input.dateOfBirth ? new Date(input.dateOfBirth) : existing.dateOfBirth;
    let computedAge = input.age ?? existing.age;
    if (dob && !input.age) {
      const diff = Date.now() - dob.getTime();
      computedAge = Math.max(0, Math.floor(diff / (365.25 * 24 * 3600 * 1000)));
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: req.auth!.sub },
        data: { fullName: input.fullName, email: input.email || null },
      });
      return tx.patient.update({
        where: { id: existing.id },
        data: {
          fullName: input.fullName,
          dateOfBirth: dob,
          age: computedAge,
          gender: input.gender ?? existing.gender,
          email: input.email || null,
          address: input.address ?? existing.address,
          profileCompleted: true,
        },
        include: {
          primaryDentist: { include: { user: true } },
          consultingDentists: {
            where: { isActive: true },
            include: { dentist: { include: { user: true } } },
          },
        },
      });
    });

    res.json({ profile: serializePatientProfile(updated) });
  })
);

patientRouter.get(
  '/availability',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;

    const now = new Date();
    const maxDate = new Date(now);
    maxDate.setDate(maxDate.getDate() + 7);

    const [branches, dentists] = await Promise.all([
      prisma.branch.findMany({
        where: { clinicId, isActive: true },
        select: { id: true, name: true, code: true, address: true },
      }),
      prisma.dentistProfile.findMany({
        where: { clinicId, isActive: true, ...(branchId ? { branchId } : {}) },
        include: {
          user: true,
          schedules: { orderBy: { dayOfWeek: 'asc' } },
          leaves: {
            where: { status: 'APPROVED', endDate: { gte: now } },
            orderBy: { startDate: 'asc' },
          },
        },
      }),
    ]);

    res.json({
      maxBookingDate: maxDate.toISOString(),
      branches,
      dentists: dentists.map((d) => ({
        id: d.id,
        userId: d.userId,
        branchId: d.branchId,
        fullName: d.user.fullName,
        mobileNumber: d.user.mobileNumber,
        registrationNo: d.registrationNo,
        specialties: d.specialties,
        consultationFeeCents: d.consultationFeeCents,
        slotDurationMins: d.slotDurationMins,
        isActive: d.isActive,
        schedules: d.schedules,
        leaves: d.leaves.map((l) => ({
          id: l.id,
          startDate: l.startDate.toISOString(),
          endDate: l.endDate.toISOString(),
          reason: l.reason,
          status: l.status,
        })),
      })),
    });
  })
);

patientRouter.get(
  '/appointments',
  asyncHandler(async (req, res) => {
    const patient = await requirePatientRecord(req.auth!.sub, req.auth!.clinicId);
    const appointments = await prisma.appointment.findMany({
      where: { clinicId: req.auth!.clinicId, patientId: patient.id },
      include: { branch: true, dentist: { include: { user: true } }, patient: true },
      orderBy: { requestedDate: 'desc' },
    });
    res.json({ appointments: appointments.map(serializeAppointment) });
  })
);

const bookAppointmentSchema = z.object({
  branchId: z.string().min(1),
  dentistId: z.string().min(1),
  requestedDate: z.string().min(8),
  preferredSlotLabel: z.string().min(2),
  chiefComplaint: z.string().optional(),
  patientNotes: z.string().optional(),
});

patientRouter.post(
  '/appointments',
  asyncHandler(async (req, res) => {
    const input = bookAppointmentSchema.parse(req.body);
    const clinicId = req.auth!.clinicId;
    const patient = await requirePatientRecord(req.auth!.sub, clinicId);
    const requestedDate = new Date(input.requestedDate);

    // Business Rule 7: Patients can only request up to 7 days in advance
    validateSevenDayAdvanceWindow(requestedDate);

    const [branch, dentist] = await Promise.all([
      prisma.branch.findFirst({ where: { id: input.branchId, clinicId, isActive: true } }),
      prisma.dentistProfile.findFirst({
        where: { id: input.dentistId, clinicId, isActive: true },
        include: { user: true },
      }),
    ]);

    if (!branch) throw notFound('Selected clinic branch not found');
    if (!dentist) throw notFound('Selected dentist not found');

    const dayStart = new Date(requestedDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(requestedDate);
    dayEnd.setHours(23, 59, 59, 999);

    const leaveOnDate = await prisma.dentistLeave.findFirst({
      where: {
        clinicId,
        dentistId: dentist.id,
        status: 'APPROVED',
        startDate: { lte: dayEnd },
        endDate: { gte: dayStart },
      },
    });
    if (leaveOnDate) {
      throw conflict(`Dr. ${dentist.user.fullName} is on leave on the selected date`, 'DENTIST_ON_LEAVE');
    }

    const appointment = await prisma.appointment.create({
      data: {
        clinicId,
        branchId: branch.id,
        patientId: patient.id,
        dentistId: dentist.id,
        requestedDate,
        preferredSlotLabel: input.preferredSlotLabel,
        status: 'PENDING_CONFIRMATION',
        chiefComplaint: input.chiefComplaint,
        patientNotes: input.patientNotes,
      },
      include: { branch: true, dentist: { include: { user: true } }, patient: true },
    });

    // Notify admin/reception staff to call patient and confirm exact timing
    const admins = await prisma.user.findMany({
      where: { clinicId, role: { in: ['CLINIC_ADMIN', 'RECEPTION_STAFF'] }, isActive: true },
      select: { id: true },
    });
    await Promise.all(
      admins.map((admin) =>
        dispatchNotification({
          clinicId,
          userId: admin.id,
          title: 'New Appointment Request',
          body: `${patient.fullName} (${patient.patientCode}) requested ${input.preferredSlotLabel} with ${dentist.user.fullName}`,
          type: 'APPOINTMENT_REQUESTED',
          referenceId: appointment.id,
        })
      )
    );

    await recordAuditLog({
      clinicId,
      actorUserId: req.auth!.sub,
      actorRole: 'PATIENT',
      action: 'APPOINTMENT_REQUESTED',
      entityType: 'Appointment',
      entityId: appointment.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ appointment: serializeAppointment(appointment) });
  })
);

patientRouter.patch(
  '/appointments/:id/cancel',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const patient = await requirePatientRecord(req.auth!.sub, clinicId);
    const appt = await prisma.appointment.findFirst({
      where: { id: String(req.params.id), clinicId, patientId: patient.id },
    });
    if (!appt) throw notFound('Appointment not found');
    if (!['PENDING_CONFIRMATION', 'CONFIRMED', 'RESCHEDULED'].includes(appt.status)) {
      throw badRequest('This appointment can no longer be cancelled');
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason : 'Cancelled by patient';
    const updated = await prisma.appointment.update({
      where: { id: appt.id },
      data: { status: 'CANCELLED', cancelledReason: reason },
      include: { branch: true, dentist: { include: { user: true } }, patient: true },
    });
    res.json({ appointment: serializeAppointment(updated) });
  })
);

patientRouter.get(
  '/visits',
  asyncHandler(async (req, res) => {
    const patient = await requirePatientRecord(req.auth!.sub, req.auth!.clinicId);
    const visits = await prisma.dentalVisit.findMany({
      where: { clinicId: req.auth!.clinicId, patientId: patient.id },
      include: {
        branch: true,
        dentist: { include: { user: true } },
        toothObservations: true,
        treatmentSessions: true,
        prescriptions: {
          include: {
            dentist: { include: { user: true } },
            items: true,
            amendments: { include: { amendedByDentist: { include: { user: true } } } },
          },
        },
      },
      orderBy: { visitDate: 'desc' },
    });
    res.json({ visits: visits.map(serializeVisit) });
  })
);

patientRouter.get(
  '/odontogram',
  asyncHandler(async (req, res) => {
    const patient = await requirePatientRecord(req.auth!.sub, req.auth!.clinicId);
    const teeth = await prisma.patientToothChart.findMany({
      where: { clinicId: req.auth!.clinicId, patientId: patient.id },
      orderBy: { toothNumber: 'asc' },
    });
    res.json({ teeth });
  })
);

patientRouter.get(
  '/prescriptions',
  asyncHandler(async (req, res) => {
    const patient = await requirePatientRecord(req.auth!.sub, req.auth!.clinicId);
    const prescriptions = await prisma.prescription.findMany({
      where: { clinicId: req.auth!.clinicId, patientId: patient.id },
      include: {
        dentist: { include: { user: true } },
        items: true,
        amendments: {
          include: { amendedByDentist: { include: { user: true } } },
          orderBy: { versionNumber: 'asc' },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });
    res.json({ prescriptions: prescriptions.map(serializePrescription) });
  })
);

patientRouter.get(
  '/treatment-plans',
  asyncHandler(async (req, res) => {
    const patient = await requirePatientRecord(req.auth!.sub, req.auth!.clinicId);
    const treatmentPlans = await prisma.treatmentPlan.findMany({
      where: { clinicId: req.auth!.clinicId, patientId: patient.id },
      include: { dentist: { include: { user: true } }, sessions: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ treatmentPlans: treatmentPlans.map(serializeTreatmentPlan) });
  })
);

patientRouter.get(
  '/media',
  asyncHandler(async (req, res) => {
    const patient = await requirePatientRecord(req.auth!.sub, req.auth!.clinicId);
    const media = await prisma.dentalMedia.findMany({
      where: { clinicId: req.auth!.clinicId, patientId: patient.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({
      media: media.map((m) => ({
        ...m,
        url: storageProvider.getPublicUrl(m.storageKey),
      })),
    });
  })
);

patientRouter.get(
  '/invoices',
  asyncHandler(async (req, res) => {
    const patient = await requirePatientRecord(req.auth!.sub, req.auth!.clinicId);
    const invoices = await prisma.invoice.findMany({
      where: { clinicId: req.auth!.clinicId, patientId: patient.id },
      include: { items: true, payments: true },
      orderBy: { issuedAt: 'desc' },
    });
    res.json({ invoices });
  })
);
