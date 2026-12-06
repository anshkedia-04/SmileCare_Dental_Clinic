import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { asyncHandler, authenticate, requireRoles } from '../../middleware/auth';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { normalizeMobile } from '../../lib/jwt';
import {
  allocateClinicCode,
  ensureDentistSlotAvailable,
  serializePatientProfile,
} from '../../services/clinical-rules.service';
import { serializeAppointment, serializePrescription, serializeVisit } from '../../services/serializers';
import { dispatchNotification } from '../../providers/notifications';
import { recordAuditLog } from '../../services/audit.service';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRoles('CLINIC_ADMIN', 'RECEPTION_STAFF', 'SUPER_ADMIN'));

adminRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [
      totalPatients,
      totalDentists,
      pendingAppointments,
      todayAppointments,
      invoiceAgg,
    ] = await Promise.all([
      prisma.patient.count({ where: { clinicId } }),
      prisma.dentistProfile.count({ where: { clinicId, isActive: true } }),
      prisma.appointment.findMany({
        where: { clinicId, status: 'PENDING_CONFIRMATION' },
        include: { branch: true, patient: true, dentist: { include: { user: true } } },
        orderBy: { requestedDate: 'asc' },
        take: 25,
      }),
      prisma.appointment.findMany({
        where: {
          clinicId,
          status: { in: ['CONFIRMED', 'RESCHEDULED', 'COMPLETED'] },
          scheduledStart: { gte: startOfToday, lte: endOfToday },
        },
        include: { branch: true, patient: true, dentist: { include: { user: true } } },
        orderBy: { scheduledStart: 'asc' },
      }),
      prisma.invoice.aggregate({
        where: { clinicId },
        _sum: { totalCents: true, paidCents: true },
      }),
    ]);

    const totalBilled = invoiceAgg._sum.totalCents ?? 0;
    const totalPaid = invoiceAgg._sum.paidCents ?? 0;

    res.json({
      stats: {
        totalPatients,
        totalDentists,
        pendingConfirmations: pendingAppointments.length,
        todayConfirmed: todayAppointments.length,
        totalRevenueCents: totalPaid,
        outstandingCents: Math.max(0, totalBilled - totalPaid),
      },
      pendingAppointments: pendingAppointments.map(serializeAppointment),
      todayAppointments: todayAppointments.map(serializeAppointment),
    });
  })
);

adminRouter.get(
  '/clinic',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const [clinic, branches, subscription] = await Promise.all([
      prisma.clinic.findUniqueOrThrow({ where: { id: clinicId } }),
      prisma.branch.findMany({ where: { clinicId }, orderBy: { isMainBranch: 'desc' } }),
      prisma.clinicSubscription.findFirst({
        where: { clinicId },
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    res.json({ clinic, branches, subscription });
  })
);

adminRouter.post(
  '/branches',
  requireRoles('CLINIC_ADMIN', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const input = z
      .object({
        name: z.string().min(2),
        code: z.string().min(2).max(10),
        phone: z.string().min(7),
        address: z.string().min(3),
        city: z.string().min(2),
      })
      .parse(req.body);

    const branch = await prisma.branch.create({
      data: {
        clinicId,
        name: input.name,
        code: input.code.toUpperCase(),
        phone: normalizeMobile(input.phone),
        address: input.address,
        city: input.city,
      },
    });
    res.status(201).json({ branch });
  })
);

adminRouter.get(
  '/staff',
  asyncHandler(async (req, res) => {
    const staff = await prisma.user.findMany({
      where: {
        clinicId: req.auth!.clinicId,
        role: { in: ['CLINIC_ADMIN', 'RECEPTION_STAFF'] },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ staff });
  })
);

adminRouter.post(
  '/staff',
  requireRoles('CLINIC_ADMIN', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const input = z
      .object({
        fullName: z.string().min(2),
        mobileNumber: z.string().min(7),
        email: z.string().email().optional(),
        role: z.enum(['CLINIC_ADMIN', 'RECEPTION_STAFF']).default('RECEPTION_STAFF'),
      })
      .parse(req.body);

    const mobile = normalizeMobile(input.mobileNumber);
    const existing = await prisma.user.findUnique({
      where: { clinicId_mobileNumber: { clinicId, mobileNumber: mobile } },
    });
    if (existing) throw conflict('Mobile number already registered in this clinic');

    const staff = await prisma.user.create({
      data: {
        clinicId,
        fullName: input.fullName,
        mobileNumber: mobile,
        email: input.email,
        role: input.role,
      },
    });
    res.status(201).json({ staff });
  })
);

adminRouter.get(
  '/dentists',
  asyncHandler(async (req, res) => {
    const dentists = await prisma.dentistProfile.findMany({
      where: { clinicId: req.auth!.clinicId },
      include: {
        user: true,
        schedules: { orderBy: { dayOfWeek: 'asc' } },
        leaves: { orderBy: { startDate: 'desc' } },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json({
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

adminRouter.post(
  '/dentists',
  requireRoles('CLINIC_ADMIN', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const input = z
      .object({
        branchId: z.string().min(1),
        fullName: z.string().min(2),
        mobileNumber: z.string().min(7),
        email: z.string().email().optional(),
        registrationNo: z.string().min(2),
        specialties: z.array(z.string()).min(1),
        consultationFeeCents: z.coerce.number().int().min(0).default(50000),
        slotDurationMins: z.coerce.number().int().min(10).max(120).default(30),
      })
      .parse(req.body);

    const mobile = normalizeMobile(input.mobileNumber);
    const existing = await prisma.user.findUnique({
      where: { clinicId_mobileNumber: { clinicId, mobileNumber: mobile } },
    });
    if (existing) throw conflict('A user with this mobile number already exists in this clinic');

    const dentist = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          clinicId,
          fullName: input.fullName,
          mobileNumber: mobile,
          email: input.email,
          role: 'DENTIST',
        },
      });
      const profile = await tx.dentistProfile.create({
        data: {
          clinicId,
          userId: user.id,
          branchId: input.branchId,
          registrationNo: input.registrationNo,
          specialties: input.specialties,
          consultationFeeCents: input.consultationFeeCents,
          slotDurationMins: input.slotDurationMins,
        },
      });
      // Default Mon-Sat 09:00-17:00 schedule
      for (const day of [1, 2, 3, 4, 5, 6]) {
        await tx.dentistSchedule.create({
          data: {
            clinicId,
            dentistId: profile.id,
            dayOfWeek: day,
            startTime: '09:00',
            endTime: '17:00',
            isWorkingDay: true,
          },
        });
      }
      return tx.dentistProfile.findUniqueOrThrow({
        where: { id: profile.id },
        include: { user: true, schedules: true, leaves: true },
      });
    });

    res.status(201).json({
      dentist: {
        id: dentist.id,
        userId: dentist.userId,
        branchId: dentist.branchId,
        fullName: dentist.user.fullName,
        mobileNumber: dentist.user.mobileNumber,
        registrationNo: dentist.registrationNo,
        specialties: dentist.specialties,
        consultationFeeCents: dentist.consultationFeeCents,
        slotDurationMins: dentist.slotDurationMins,
        isActive: dentist.isActive,
        schedules: dentist.schedules,
        leaves: dentist.leaves,
      },
    });
  })
);

adminRouter.post(
  '/dentists/:id/leaves',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await prisma.dentistProfile.findFirst({
      where: { id: String(req.params.id), clinicId },
    });
    if (!dentist) throw notFound('Dentist not found');

    const input = z
      .object({
        startDate: z.string().min(8),
        endDate: z.string().min(8),
        reason: z.string().min(2),
      })
      .parse(req.body);

    const leave = await prisma.dentistLeave.create({
      data: {
        clinicId,
        dentistId: dentist.id,
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        reason: input.reason,
        status: 'APPROVED',
      },
    });
    res.status(201).json({ leave });
  })
);

adminRouter.get(
  '/patients',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const patients = await prisma.patient.findMany({
      where: {
        clinicId,
        ...(search
          ? {
              OR: [
                { patientCode: { contains: search, mode: 'insensitive' } },
                { fullName: { contains: search, mode: 'insensitive' } },
                { mobileNumber: { contains: search } },
              ],
            }
          : {}),
      },
      include: {
        primaryDentist: { include: { user: true } },
        consultingDentists: {
          where: { isActive: true },
          include: { dentist: { include: { user: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ patients: patients.map(serializePatientProfile) });
  })
);

adminRouter.post(
  '/patients',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const input = z
      .object({
        branchId: z.string().min(1),
        fullName: z.string().min(2),
        mobileNumber: z.string().min(7),
        dateOfBirth: z.string().optional(),
        age: z.coerce.number().int().min(0).max(120).optional(),
        gender: z.string().optional(),
        email: z.string().email().optional().or(z.literal('')),
        address: z.string().optional(),
        primaryDentistId: z.string().optional(),
      })
      .parse(req.body);

    const mobile = normalizeMobile(input.mobileNumber);
    const existing = await prisma.user.findUnique({
      where: { clinicId_mobileNumber: { clinicId, mobileNumber: mobile } },
    });
    if (existing) throw conflict('A patient/user with this mobile number already exists in this clinic');

    const patient = await prisma.$transaction(async (tx) => {
      const patientCode = await allocateClinicCode(tx, clinicId, 'PATIENT');
      const user = await tx.user.create({
        data: {
          clinicId,
          fullName: input.fullName,
          mobileNumber: mobile,
          email: input.email || null,
          role: 'PATIENT',
        },
      });
      const created = await tx.patient.create({
        data: {
          clinicId,
          userId: user.id,
          branchId: input.branchId,
          patientCode,
          fullName: input.fullName,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          age: input.age ?? null,
          gender: input.gender,
          mobileNumber: mobile,
          email: input.email || null,
          address: input.address,
          primaryDentistId: input.primaryDentistId || null,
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

      if (input.primaryDentistId) {
        await tx.dentistAssignmentHistory.create({
          data: {
            clinicId,
            patientId: created.id,
            newDentistId: input.primaryDentistId,
            assignmentType: 'PRIMARY',
            changedByUserId: req.auth!.sub,
            reason: 'Initial primary dentist assignment during registration',
          },
        });
      }
      return created;
    });

    await recordAuditLog({
      clinicId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'PATIENT_REGISTERED',
      entityType: 'Patient',
      entityId: patient.id,
      metadata: { patientCode: patient.patientCode },
      ipAddress: req.ip,
    });

    res.status(201).json({ patient: serializePatientProfile(patient) });
  })
);

adminRouter.patch(
  '/patients/:id/assign-dentist',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const patientId = String(req.params.id);
    const patient = await prisma.patient.findFirst({ where: { id: patientId, clinicId } });
    if (!patient) throw notFound('Patient not found');

    const input = z
      .object({
        primaryDentistId: z.string().optional(),
        addConsultingDentistId: z.string().optional(),
        removeConsultingDentistId: z.string().optional(),
        reason: z.string().optional(),
      })
      .parse(req.body);

    await prisma.$transaction(async (tx) => {
      if (input.primaryDentistId && input.primaryDentistId !== patient.primaryDentistId) {
        const dentist = await tx.dentistProfile.findFirst({
          where: { id: input.primaryDentistId, clinicId, isActive: true },
        });
        if (!dentist) throw notFound('Target primary dentist not found');

        await tx.patient.update({
          where: { id: patient.id },
          data: { primaryDentistId: dentist.id },
        });

        await tx.dentistAssignmentHistory.create({
          data: {
            clinicId,
            patientId: patient.id,
            previousDentistId: patient.primaryDentistId,
            newDentistId: dentist.id,
            assignmentType: 'PRIMARY',
            changedByUserId: req.auth!.sub,
            reason: input.reason || 'Primary dentist transfer',
          },
        });
      }

      if (input.addConsultingDentistId) {
        await tx.patientConsultingDentist.upsert({
          where: {
            patientId_dentistId: {
              patientId: patient.id,
              dentistId: input.addConsultingDentistId,
            },
          },
          update: { isActive: true, reason: input.reason },
          create: {
            clinicId,
            patientId: patient.id,
            dentistId: input.addConsultingDentistId,
            authorizedByUserId: req.auth!.sub,
            reason: input.reason,
          },
        });
      }

      if (input.removeConsultingDentistId) {
        await tx.patientConsultingDentist.updateMany({
          where: {
            clinicId,
            patientId: patient.id,
            dentistId: input.removeConsultingDentistId,
          },
          data: { isActive: false },
        });
      }
    });

    const updated = await prisma.patient.findUniqueOrThrow({
      where: { id: patient.id },
      include: {
        primaryDentist: { include: { user: true } },
        consultingDentists: {
          where: { isActive: true },
          include: { dentist: { include: { user: true } } },
        },
      },
    });
    res.json({ patient: serializePatientProfile(updated) });
  })
);

adminRouter.get(
  '/patients/:id',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const patientId = String(req.params.id);

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, clinicId },
      include: {
        primaryDentist: { include: { user: true } },
        consultingDentists: {
          where: { isActive: true },
          include: { dentist: { include: { user: true } } },
        },
      },
    });
    if (!patient) throw notFound('Patient not found');

    const [visits, prescriptions, invoices, assignmentHistory] = await Promise.all([
      prisma.dentalVisit.findMany({
        where: { clinicId, patientId },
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
      }),
      prisma.prescription.findMany({
        where: { clinicId, patientId },
        include: {
          dentist: { include: { user: true } },
          items: true,
          amendments: {
            include: { amendedByDentist: { include: { user: true } } },
            orderBy: { versionNumber: 'asc' },
          },
        },
        orderBy: { issuedAt: 'desc' },
      }),
      prisma.invoice.findMany({
        where: { clinicId, patientId },
        include: { items: true, payments: true },
        orderBy: { issuedAt: 'desc' },
      }),
      prisma.dentistAssignmentHistory.findMany({
        where: { clinicId, patientId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      patient: serializePatientProfile(patient),
      visits: visits.map(serializeVisit),
      prescriptions: prescriptions.map(serializePrescription),
      invoices,
      assignmentHistory,
    });
  })
);

adminRouter.get(
  '/prescriptions',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const prescriptions = await prisma.prescription.findMany({
      where: { clinicId },
      include: {
        patient: true,
        dentist: { include: { user: true } },
        items: true,
        amendments: {
          include: { amendedByDentist: { include: { user: true } } },
          orderBy: { versionNumber: 'asc' },
        },
      },
      orderBy: { issuedAt: 'desc' },
      take: 50,
    });

    res.json({
      prescriptions: prescriptions.map((rx) => ({
        ...serializePrescription(rx),
        patientName: rx.patient.fullName,
        patientCode: rx.patient.patientCode,
        patientAge: rx.patient.age,
        patientGender: rx.patient.gender,
        dentistRegistrationNo: rx.dentist.registrationNo,
        dentistSpecialties: rx.dentist.specialties,
      })),
    });
  })
);

adminRouter.post(
  '/appointments',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const input = z
      .object({
        branchId: z.string().min(1),
        patientId: z.string().min(1),
        dentistId: z.string().min(1),
        scheduledStart: z.string().min(8),
        scheduledEnd: z.string().min(8),
        chiefComplaint: z.string().optional(),
        adminNotes: z.string().optional(),
      })
      .parse(req.body);

    const scheduledStart = new Date(input.scheduledStart);
    const scheduledEnd = new Date(input.scheduledEnd);

    const created = await prisma.$transaction(async (tx) => {
      await ensureDentistSlotAvailable(tx, {
        clinicId,
        dentistId: input.dentistId,
        scheduledStart,
        scheduledEnd,
      });

      return tx.appointment.create({
        data: {
          clinicId,
          branchId: input.branchId,
          patientId: input.patientId,
          dentistId: input.dentistId,
          requestedDate: scheduledStart,
          preferredSlotLabel: scheduledStart.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          scheduledStart,
          scheduledEnd,
          status: 'CONFIRMED',
          chiefComplaint: input.chiefComplaint,
          adminNotes: input.adminNotes || 'Walk-in / Desk booked appointment',
          confirmedByUserId: req.auth!.sub,
        },
        include: { branch: true, patient: true, dentist: { include: { user: true } } },
      });
    });

    await dispatchNotification({
      clinicId,
      userId: created.patient.userId,
      title: 'Appointment Booked & Confirmed',
      body: `Appointment with Dr. ${created.dentist.user.fullName} scheduled for ${scheduledStart.toLocaleString()}.`,
      type: 'APPOINTMENT_CONFIRMED',
      referenceId: created.id,
    });

    res.status(201).json({ appointment: serializeAppointment(created) });
  })
);

adminRouter.get(
  '/appointments',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId,
        ...(status ? { status: status as never } : {}),
      },
      include: { branch: true, patient: true, dentist: { include: { user: true } } },
      orderBy: [{ requestedDate: 'asc' }, { createdAt: 'desc' }],
    });
    res.json({ appointments: appointments.map(serializeAppointment) });
  })
);

adminRouter.patch(
  '/appointments/:id/confirm',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const appointmentId = String(req.params.id);
    const input = z
      .object({
        dentistId: z.string().optional(),
        scheduledStart: z.string().min(8),
        scheduledEnd: z.string().min(8),
        callLogNotes: z.string().optional(),
        adminNotes: z.string().optional(),
      })
      .parse(req.body);

    const existing = await prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId },
      include: { patient: true, dentist: { include: { user: true } } },
    });
    if (!existing) throw notFound('Appointment not found');

    const targetDentistId = input.dentistId || existing.dentistId;
    const scheduledStart = new Date(input.scheduledStart);
    const scheduledEnd = new Date(input.scheduledEnd);

    const updated = await prisma.$transaction(async (tx) => {
      await ensureDentistSlotAvailable(tx, {
        clinicId,
        dentistId: targetDentistId,
        scheduledStart,
        scheduledEnd,
        excludeAppointmentId: existing.id,
      });

      return tx.appointment.update({
        where: { id: existing.id },
        data: {
          dentistId: targetDentistId,
          scheduledStart,
          scheduledEnd,
          status: 'CONFIRMED',
          callLogNotes: input.callLogNotes,
          adminNotes: input.adminNotes,
          confirmedByUserId: req.auth!.sub,
        },
        include: { branch: true, patient: true, dentist: { include: { user: true } } },
      });
    });

    await Promise.all([
      dispatchNotification({
        clinicId,
        userId: existing.patient.userId,
        title: 'Appointment Confirmed',
        body: `Your appointment with Dr. ${updated.dentist.user.fullName} is confirmed for ${scheduledStart.toLocaleString()}.`,
        type: 'APPOINTMENT_CONFIRMED',
        referenceId: updated.id,
      }),
      dispatchNotification({
        clinicId,
        userId: updated.dentist.userId,
        title: 'New Confirmed Appointment',
        body: `${updated.patient.fullName} (${updated.patient.patientCode}) scheduled at ${scheduledStart.toLocaleString()}.`,
        type: 'APPOINTMENT_CONFIRMED',
        referenceId: updated.id,
      }),
    ]);

    await recordAuditLog({
      clinicId,
      actorUserId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'APPOINTMENT_CONFIRMED',
      entityType: 'Appointment',
      entityId: updated.id,
      ipAddress: req.ip,
    });

    res.json({ appointment: serializeAppointment(updated) });
  })
);

adminRouter.patch(
  '/appointments/:id/status',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const appointmentId = String(req.params.id);
    const input = z
      .object({
        status: z.enum(['RESCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW']),
        scheduledStart: z.string().optional(),
        scheduledEnd: z.string().optional(),
        reason: z.string().optional(),
      })
      .parse(req.body);

    const existing = await prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId },
      include: { patient: true },
    });
    if (!existing) throw notFound('Appointment not found');

    const updated = await prisma.$transaction(async (tx) => {
      if (input.status === 'RESCHEDULED') {
        if (!input.scheduledStart || !input.scheduledEnd) {
          throw badRequest('Rescheduling requires scheduledStart and scheduledEnd');
        }
        await ensureDentistSlotAvailable(tx, {
          clinicId,
          dentistId: existing.dentistId,
          scheduledStart: new Date(input.scheduledStart),
          scheduledEnd: new Date(input.scheduledEnd),
          excludeAppointmentId: existing.id,
        });
      }

      return tx.appointment.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          scheduledStart: input.scheduledStart ? new Date(input.scheduledStart) : existing.scheduledStart,
          scheduledEnd: input.scheduledEnd ? new Date(input.scheduledEnd) : existing.scheduledEnd,
          cancelledReason: input.status === 'CANCELLED' ? input.reason : existing.cancelledReason,
          adminNotes: input.reason ?? existing.adminNotes,
        },
        include: { branch: true, patient: true, dentist: { include: { user: true } } },
      });
    });

    await dispatchNotification({
      clinicId,
      userId: existing.patient.userId,
      title: `Appointment ${input.status}`,
      body: `Your appointment status is now ${input.status}.`,
      type: 'APPOINTMENT_STATUS_CHANGED',
      referenceId: updated.id,
    });

    res.json({ appointment: serializeAppointment(updated) });
  })
);

adminRouter.get(
  '/invoices',
  asyncHandler(async (req, res) => {
    const invoices = await prisma.invoice.findMany({
      where: { clinicId: req.auth!.clinicId },
      include: { patient: true, items: true, payments: true },
      orderBy: { issuedAt: 'desc' },
    });
    res.json({ invoices });
  })
);

adminRouter.post(
  '/invoices',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const input = z
      .object({
        patientId: z.string().min(1),
        notes: z.string().optional(),
        items: z
          .array(
            z.object({
              description: z.string().min(2),
              toothNumber: z.string().optional(),
              quantity: z.coerce.number().int().positive().default(1),
              unitPriceCents: z.coerce.number().int().min(0),
            })
          )
          .min(1),
      })
      .parse(req.body);

    const patient = await prisma.patient.findFirst({ where: { id: input.patientId, clinicId } });
    if (!patient) throw notFound('Patient not found');

    const totalCents = input.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);

    const invoice = await prisma.$transaction(async (tx) => {
      const invoiceNumber = await allocateClinicCode(tx, clinicId, 'INVOICE');
      return tx.invoice.create({
        data: {
          clinicId,
          patientId: patient.id,
          invoiceNumber,
          totalCents,
          notes: input.notes,
          items: {
            create: input.items.map((i) => ({
              clinicId,
              description: i.description,
              toothNumber: i.toothNumber,
              quantity: i.quantity,
              unitPriceCents: i.unitPriceCents,
            })),
          },
        },
        include: { patient: true, items: true, payments: true },
      });
    });

    res.status(201).json({ invoice });
  })
);

adminRouter.post(
  '/invoices/:id/payments',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const invoice = await prisma.invoice.findFirst({
      where: { id: String(req.params.id), clinicId },
    });
    if (!invoice) throw notFound('Invoice not found');

    const input = z
      .object({
        amountCents: z.coerce.number().int().positive(),
        method: z.enum(['CASH', 'CARD', 'UPI', 'INSURANCE']),
        reference: z.string().optional(),
      })
      .parse(req.body);

    const payment = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          clinicId,
          invoiceId: invoice.id,
          amountCents: input.amountCents,
          method: input.method,
          reference: input.reference,
        },
      });
      const newPaid = invoice.paidCents + input.amountCents;
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidCents: newPaid,
          status: newPaid >= invoice.totalCents ? 'PAID' : 'PARTIALLY_PAID',
        },
      });
      return p;
    });

    res.status(201).json({ payment });
  })
);

adminRouter.get(
  '/reports/operations',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const [appointmentsByStatus, upcomingRecalls, activePlans, dentistLoad] = await Promise.all([
      prisma.appointment.groupBy({
        by: ['status'],
        where: { clinicId },
        _count: { _all: true },
      }),
      prisma.recallReminder.findMany({
        where: { clinicId, status: 'SCHEDULED' },
        include: { patient: true, dentist: { include: { user: true } } },
        orderBy: { dueDate: 'asc' },
        take: 20,
      }),
      prisma.treatmentPlan.groupBy({
        by: ['status'],
        where: { clinicId },
        _count: { _all: true },
      }),
      prisma.dentistProfile.findMany({
        where: { clinicId, isActive: true },
        include: {
          user: true,
          _count: { select: { primaryPatients: true, appointments: true, visits: true } },
        },
      }),
    ]);

    res.json({
      appointmentsByStatus,
      treatmentPlansByStatus: activePlans,
      upcomingRecalls,
      dentistLoad: dentistLoad.map((d) => ({
        id: d.id,
        fullName: d.user.fullName,
        specialties: d.specialties,
        primaryPatients: d._count.primaryPatients,
        totalAppointments: d._count.appointments,
        totalVisits: d._count.visits,
      })),
    });
  })
);

adminRouter.get(
  '/audit-logs',
  requireRoles('CLINIC_ADMIN', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const logs = await prisma.auditLog.findMany({
      where: { clinicId: req.auth!.clinicId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ logs });
  })
);
