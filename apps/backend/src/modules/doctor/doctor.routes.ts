import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { VALID_TOOTH_NUMBERS } from '@dental/shared';
import { prisma } from '../../lib/prisma';
import { asyncHandler, authenticate, requireRoles } from '../../middleware/auth';
import { badRequest, notFound } from '../../lib/errors';
import {
  allocateClinicCode,
  assertDentistAssignedToPatient,
  serializePatientProfile,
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

export const doctorRouter = Router();

doctorRouter.use(authenticate, requireRoles('DENTIST'));

async function requireDentist(userId: string, clinicId: string) {
  const dentist = await prisma.dentistProfile.findFirst({
    where: { userId, clinicId },
    include: { user: true, schedules: true, leaves: { orderBy: { startDate: 'desc' } } },
  });
  if (!dentist) throw notFound('Dentist profile not found');
  return dentist;
}

doctorRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [
      assignedPatientsCount,
      todayAppointments,
      upcomingAppointments,
      recentVisits,
      followUpPatients,
    ] = await Promise.all([
      prisma.patient.count({
        where: {
          clinicId,
          OR: [
            { primaryDentistId: dentist.id },
            { consultingDentists: { some: { dentistId: dentist.id, isActive: true } } },
          ],
        },
      }),
      prisma.appointment.findMany({
        where: {
          clinicId,
          dentistId: dentist.id,
          status: { in: ['CONFIRMED', 'RESCHEDULED'] },
          OR: [
            { scheduledStart: { gte: startOfToday, lte: endOfToday } },
            { scheduledStart: null, requestedDate: { gte: startOfToday, lte: endOfToday } },
          ],
        },
        include: { branch: true, patient: true, dentist: { include: { user: true } } },
        orderBy: { scheduledStart: 'asc' },
      }),
      prisma.appointment.findMany({
        where: {
          clinicId,
          dentistId: dentist.id,
          status: { in: ['PENDING_CONFIRMATION', 'CONFIRMED', 'RESCHEDULED'] },
          requestedDate: { gt: endOfToday },
        },
        include: { branch: true, patient: true, dentist: { include: { user: true } } },
        orderBy: { requestedDate: 'asc' },
        take: 15,
      }),
      prisma.dentalVisit.findMany({
        where: { clinicId, dentistId: dentist.id },
        include: { branch: true, dentist: { include: { user: true } }, patient: true },
        orderBy: { visitDate: 'desc' },
        take: 8,
      }),
      prisma.dentalVisit.findMany({
        where: {
          clinicId,
          dentistId: dentist.id,
          nextFollowUpDate: { gte: startOfToday },
        },
        include: { patient: true },
        orderBy: { nextFollowUpDate: 'asc' },
        take: 10,
      }),
    ]);

    const pendingConsultationsCount = todayAppointments.filter(
      (a) => a.status === 'CONFIRMED' || a.status === 'RESCHEDULED'
    ).length;

    res.json({
      stats: {
        assignedPatientsCount,
        todayAppointmentsCount: todayAppointments.length,
        upcomingAppointmentsCount: upcomingAppointments.length,
        pendingConsultationsCount,
        followUpPatientsCount: followUpPatients.length,
      },
      todayAppointments: todayAppointments.map(serializeAppointment),
      upcomingAppointments: upcomingAppointments.map(serializeAppointment),
      recentVisits: recentVisits.map((v) => ({
        ...serializeVisit(v),
        patientName: v.patient.fullName,
        patientCode: v.patient.patientCode,
      })),
      followUpPatients: followUpPatients.map((f) => ({
        visitId: f.id,
        patientId: f.patientId,
        patientName: f.patient.fullName,
        patientCode: f.patient.patientCode,
        nextFollowUpDate: f.nextFollowUpDate?.toISOString(),
        recommendedTreatment: f.recommendedTreatment,
      })),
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
        leaves: dentist.leaves.map((l) => ({
          id: l.id,
          startDate: l.startDate.toISOString(),
          endDate: l.endDate.toISOString(),
          reason: l.reason,
          status: l.status,
        })),
      },
    });
  })
);

doctorRouter.get(
  '/patients',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const patients = await prisma.patient.findMany({
      where: {
        clinicId,
        AND: [
          {
            OR: [
              { primaryDentistId: dentist.id },
              { consultingDentists: { some: { dentistId: dentist.id, isActive: true } } },
            ],
          },
          ...(search
            ? [
                {
                  OR: [
                    { patientCode: { contains: search, mode: 'insensitive' as const } },
                    { fullName: { contains: search, mode: 'insensitive' as const } },
                    { mobileNumber: { contains: search } },
                  ],
                },
              ]
            : []),
        ],
      },
      include: {
        primaryDentist: { include: { user: true } },
        consultingDentists: {
          where: { isActive: true },
          include: { dentist: { include: { user: true } } },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.json({
      patients: patients.map((p) => ({
        ...serializePatientProfile(p),
        assignmentRole: p.primaryDentistId === dentist.id ? 'PRIMARY' : 'CONSULTING',
      })),
    });
  })
);

doctorRouter.get(
  '/patients/:patientId',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const patientId = String(req.params.patientId);

    await assertDentistAssignedToPatient(clinicId, dentist.id, patientId);

    const [
      patient,
      odontogram,
      visits,
      treatmentPlans,
      prescriptions,
      media,
      endodontic,
      orthodontic,
      implants,
      periodontal,
      consents,
    ] = await Promise.all([
      prisma.patient.findUniqueOrThrow({
        where: { id: patientId },
        include: {
          primaryDentist: { include: { user: true } },
          consultingDentists: {
            where: { isActive: true },
            include: { dentist: { include: { user: true } } },
          },
        },
      }),
      prisma.patientToothChart.findMany({
        where: { clinicId, patientId },
        orderBy: { toothNumber: 'asc' },
      }),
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
      prisma.treatmentPlan.findMany({
        where: { clinicId, patientId },
        include: { dentist: { include: { user: true } }, sessions: true },
        orderBy: { createdAt: 'desc' },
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
      prisma.dentalMedia.findMany({ where: { clinicId, patientId }, orderBy: { createdAt: 'desc' } }),
      prisma.endodonticRecord.findMany({ where: { clinicId, patientId } }),
      prisma.orthodonticRecord.findMany({ where: { clinicId, patientId } }),
      prisma.implantRecord.findMany({ where: { clinicId, patientId } }),
      prisma.periodontalExam.findMany({ where: { clinicId, patientId }, orderBy: { examDate: 'desc' } }),
      prisma.consentRecord.findMany({ where: { clinicId, patientId }, orderBy: { createdAt: 'desc' } }),
    ]);

    res.json({
      patient: serializePatientProfile(patient),
      odontogram,
      visits: visits.map(serializeVisit),
      treatmentPlans: treatmentPlans.map(serializeTreatmentPlan),
      prescriptions: prescriptions.map(serializePrescription),
      media: media.map((m) => ({ ...m, url: storageProvider.getPublicUrl(m.storageKey) })),
      specialized: { endodontic, orthodontic, implants, periodontal },
      consents,
    });
  })
);

const toothConditionEnum = z.enum([
  'HEALTHY',
  'DENTAL_CARIES',
  'MISSING_TEETH',
  'TOOTH_EXTRACTION',
  'ROOT_CANAL_TREATMENT',
  'DENTAL_FILLING',
  'CROWN_AND_BRIDGE',
  'TOOTH_FRACTURE',
  'GUM_PROBLEMS',
  'IMPLANT',
  'OTHER',
]);

doctorRouter.put(
  '/patients/:patientId/odontogram',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const patientId = String(req.params.patientId);
    await assertDentistAssignedToPatient(clinicId, dentist.id, patientId);

    const input = z
      .object({
        toothNumber: z.string().refine((v) => VALID_TOOTH_NUMBERS.has(v), 'Invalid FDI tooth number'),
        dentitionType: z.enum(['ADULT', 'PRIMARY']).default('ADULT'),
        condition: toothConditionEnum,
        surfaces: z.string().optional(),
        notes: z.string().optional(),
      })
      .parse(req.body);

    const tooth = await prisma.patientToothChart.upsert({
      where: {
        clinicId_patientId_toothNumber: {
          clinicId,
          patientId,
          toothNumber: input.toothNumber,
        },
      },
      update: {
        dentitionType: input.dentitionType,
        condition: input.condition,
        surfaces: input.surfaces,
        notes: input.notes,
        lastUpdatedByDentistId: dentist.id,
      },
      create: {
        clinicId,
        patientId,
        toothNumber: input.toothNumber,
        dentitionType: input.dentitionType,
        condition: input.condition,
        surfaces: input.surfaces,
        notes: input.notes,
        lastUpdatedByDentistId: dentist.id,
      },
    });

    await recordAuditLog({
      clinicId,
      actorUserId: req.auth!.sub,
      actorRole: 'DENTIST',
      action: 'ODONTOGRAM_TOOTH_UPDATED',
      entityType: 'PatientToothChart',
      entityId: tooth.id,
      metadata: { toothNumber: input.toothNumber, condition: input.condition },
      ipAddress: req.ip,
    });

    res.json({ tooth });
  })
);

const rxItemSchema = z.object({
  medicineName: z.string().min(1),
  dosage: z.string().min(1),
  frequency: z.string().min(1),
  duration: z.string().min(1),
  mealTiming: z.enum(['BEFORE_FOOD', 'AFTER_FOOD', 'WITH_FOOD', 'ANYTIME']).default('AFTER_FOOD'),
  specialInstructions: z.string().optional(),
});

const consultationSchema = z.object({
  patientId: z.string().min(1),
  appointmentId: z.string().optional(),
  chiefComplaint: z.string().min(2),
  medicalHistory: z.string().optional(),
  dentalHistory: z.string().optional(),
  allergies: z.string().optional(),
  currentMedications: z.string().optional(),
  clinicalObservations: z.string().optional(),
  gumCondition: z.string().optional(),
  oralHygiene: z.string().optional(),
  dentalFindings: z.string().optional(),
  diagnosis: z.string().optional(),
  nextFollowUpDate: z.string().optional(),
  recommendedTreatment: z.string().optional(),
  doctorNotes: z.string().optional(),
  patientInstructions: z.string().optional(),
  toothObservations: z
    .array(
      z.object({
        toothNumber: z.string().refine((v) => VALID_TOOTH_NUMBERS.has(v), 'Invalid tooth number'),
        dentitionType: z.enum(['ADULT', 'PRIMARY']).default('ADULT'),
        condition: toothConditionEnum,
        surface: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .optional(),
  procedures: z
    .array(
      z.object({
        procedureName: z.string().min(2),
        toothNumbers: z.array(z.string()).default([]),
        description: z.string().optional(),
        status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED']).default('COMPLETED'),
        costCents: z.coerce.number().int().min(0).default(0),
        nextSessionDate: z.string().optional(),
      })
    )
    .optional(),
  prescriptionItems: z.array(rxItemSchema).optional(),
  prescriptionNotes: z.string().optional(),
});

doctorRouter.post(
  '/consultations',
  asyncHandler(async (req, res) => {
    const input = consultationSchema.parse(req.body);
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const { patient } = await assertDentistAssignedToPatient(clinicId, dentist.id, input.patientId);

    const nextFollowUp = input.nextFollowUpDate ? new Date(input.nextFollowUpDate) : null;

    const visit = await prisma.$transaction(async (tx) => {
      const createdVisit = await tx.dentalVisit.create({
        data: {
          clinicId,
          branchId: dentist.branchId,
          patientId: patient.id,
          dentistId: dentist.id,
          appointmentId: input.appointmentId,
          chiefComplaint: input.chiefComplaint,
          medicalHistory: input.medicalHistory,
          dentalHistory: input.dentalHistory,
          allergies: input.allergies,
          currentMedications: input.currentMedications,
          clinicalObservations: input.clinicalObservations,
          gumCondition: input.gumCondition,
          oralHygiene: input.oralHygiene,
          dentalFindings: input.dentalFindings,
          diagnosis: input.diagnosis,
          nextFollowUpDate: nextFollowUp,
          recommendedTreatment: input.recommendedTreatment,
          doctorNotes: input.doctorNotes,
          patientInstructions: input.patientInstructions,
        },
      });

      if (input.toothObservations?.length) {
        for (const obs of input.toothObservations) {
          await tx.visitToothObservation.create({
            data: {
              clinicId,
              visitId: createdVisit.id,
              patientId: patient.id,
              toothNumber: obs.toothNumber,
              dentitionType: obs.dentitionType,
              condition: obs.condition,
              surface: obs.surface,
              notes: obs.notes,
            },
          });

          await tx.patientToothChart.upsert({
            where: {
              clinicId_patientId_toothNumber: {
                clinicId,
                patientId: patient.id,
                toothNumber: obs.toothNumber,
              },
            },
            update: {
              dentitionType: obs.dentitionType,
              condition: obs.condition,
              surfaces: obs.surface,
              notes: obs.notes,
              lastUpdatedByDentistId: dentist.id,
              lastVisitId: createdVisit.id,
            },
            create: {
              clinicId,
              patientId: patient.id,
              toothNumber: obs.toothNumber,
              dentitionType: obs.dentitionType,
              condition: obs.condition,
              surfaces: obs.surface,
              notes: obs.notes,
              lastUpdatedByDentistId: dentist.id,
              lastVisitId: createdVisit.id,
            },
          });
        }
      }

      if (input.procedures?.length) {
        let idx = 1;
        for (const proc of input.procedures) {
          await tx.treatmentSession.create({
            data: {
              clinicId,
              visitId: createdVisit.id,
              patientId: patient.id,
              dentistId: dentist.id,
              sessionNumber: idx++,
              procedureName: proc.procedureName,
              toothNumbers: proc.toothNumbers,
              description: proc.description,
              status: proc.status,
              treatmentDate: new Date(),
              costCents: proc.costCents,
              nextSessionDate: proc.nextSessionDate ? new Date(proc.nextSessionDate) : null,
            },
          });
        }
      }

      if (input.prescriptionItems?.length) {
        const rxNumber = await allocateClinicCode(tx, clinicId, 'RX');
        await tx.prescription.create({
          data: {
            clinicId,
            visitId: createdVisit.id,
            patientId: patient.id,
            dentistId: dentist.id,
            prescriptionNumber: rxNumber,
            version: 1,
            notes: input.prescriptionNotes,
            items: {
              create: input.prescriptionItems.map((item) => ({
                clinicId,
                medicineName: item.medicineName,
                dosage: item.dosage,
                frequency: item.frequency,
                duration: item.duration,
                mealTiming: item.mealTiming,
                specialInstructions: item.specialInstructions,
              })),
            },
          },
        });
      }

      if (input.appointmentId) {
        await tx.appointment.updateMany({
          where: { id: input.appointmentId, clinicId },
          data: { status: 'COMPLETED' },
        });
      }

      if (nextFollowUp) {
        await tx.recallReminder.create({
          data: {
            clinicId,
            patientId: patient.id,
            dentistId: dentist.id,
            dueDate: nextFollowUp,
            reason: input.recommendedTreatment || 'Dental follow-up visit',
          },
        });
      }

      return tx.dentalVisit.findUniqueOrThrow({
        where: { id: createdVisit.id },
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
      });
    });

    await dispatchNotification({
      clinicId,
      userId: patient.userId,
      title: 'Consultation & Visit Summary Ready',
      body: `Dr. ${dentist.user.fullName} recorded your visit summary${input.diagnosis ? `: ${input.diagnosis}` : ''}.`,
      type: 'CONSULTATION_ADDED',
      referenceId: visit.id,
    });

    await recordAuditLog({
      clinicId,
      actorUserId: req.auth!.sub,
      actorRole: 'DENTIST',
      action: 'CONSULTATION_CREATED',
      entityType: 'DentalVisit',
      entityId: visit.id,
      metadata: { patientId: patient.id },
      ipAddress: req.ip,
    });

    res.status(201).json({ visit: serializeVisit(visit) });
  })
);

doctorRouter.post(
  '/treatment-plans',
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        patientId: z.string().min(1),
        title: z.string().min(2),
        description: z.string().optional(),
        estimatedCostCents: z.coerce.number().int().min(0).default(0),
        expectedEndDate: z.string().optional(),
        sessions: z
          .array(
            z.object({
              sessionNumber: z.coerce.number().int().positive(),
              procedureName: z.string().min(2),
              toothNumbers: z.array(z.string()).default([]),
              description: z.string().optional(),
              status: z
                .enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED'])
                .default('PLANNED'),
              costCents: z.coerce.number().int().min(0).default(0),
            })
          )
          .min(1),
      })
      .parse(req.body);

    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    await assertDentistAssignedToPatient(clinicId, dentist.id, input.patientId);

    const plan = await prisma.treatmentPlan.create({
      data: {
        clinicId,
        patientId: input.patientId,
        dentistId: dentist.id,
        title: input.title,
        description: input.description,
        status: 'PLANNED',
        estimatedCostCents: input.estimatedCostCents,
        startDate: new Date(),
        expectedEndDate: input.expectedEndDate ? new Date(input.expectedEndDate) : null,
        sessions: {
          create: input.sessions.map((s) => ({
            clinicId,
            patientId: input.patientId,
            dentistId: dentist.id,
            sessionNumber: s.sessionNumber,
            procedureName: s.procedureName,
            toothNumbers: s.toothNumbers,
            description: s.description,
            status: s.status,
            costCents: s.costCents,
          })),
        },
      },
      include: { dentist: { include: { user: true } }, sessions: true },
    });

    res.status(201).json({ treatmentPlan: serializeTreatmentPlan(plan) });
  })
);

doctorRouter.patch(
  '/treatment-plans/:planId',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const planId = String(req.params.planId);

    const existing = await prisma.treatmentPlan.findFirst({ where: { id: planId, clinicId } });
    if (!existing) throw notFound('Treatment plan not found');
    await assertDentistAssignedToPatient(clinicId, dentist.id, existing.patientId);

    const input = z
      .object({
        status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED']).optional(),
        sessionId: z.string().optional(),
        sessionStatus: z
          .enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED'])
          .optional(),
      })
      .parse(req.body);

    await prisma.$transaction(async (tx) => {
      if (input.status) {
        await tx.treatmentPlan.update({
          where: { id: planId },
          data: { status: input.status },
        });
      }
      if (input.sessionId && input.sessionStatus) {
        await tx.treatmentSession.updateMany({
          where: { id: input.sessionId, treatmentPlanId: planId, clinicId },
          data: {
            status: input.sessionStatus,
            treatmentDate: input.sessionStatus === 'COMPLETED' ? new Date() : undefined,
          },
        });
      }
    });

    const updated = await prisma.treatmentPlan.findUniqueOrThrow({
      where: { id: planId },
      include: { dentist: { include: { user: true } }, sessions: true },
    });
    res.json({ treatmentPlan: serializeTreatmentPlan(updated) });
  })
);

/**
 * Issue a new immutable prescription directly from the interactive Rx Builder.
 * If no visitId is specified, attaches to the patient's latest visit or creates a Quick Rx Visit.
 */
doctorRouter.post(
  '/prescriptions',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const input = z
      .object({
        patientId: z.string().min(1),
        visitId: z.string().optional(),
        notes: z.string().optional(),
        items: z.array(rxItemSchema).min(1),
      })
      .parse(req.body);

    const { patient } = await assertDentistAssignedToPatient(clinicId, dentist.id, input.patientId);

    const prescription = await prisma.$transaction(async (tx) => {
      let targetVisitId = input.visitId;
      if (!targetVisitId) {
        const latestVisit = await tx.dentalVisit.findFirst({
          where: { clinicId, patientId: patient.id },
          orderBy: { visitDate: 'desc' },
        });
        if (latestVisit) {
          targetVisitId = latestVisit.id;
        } else {
          const quickVisit = await tx.dentalVisit.create({
            data: {
              clinicId,
              branchId: dentist.branchId,
              patientId: patient.id,
              dentistId: dentist.id,
              chiefComplaint: 'Prescription Consultation',
            },
          });
          targetVisitId = quickVisit.id;
        }
      }

      const rxNumber = await allocateClinicCode(tx, clinicId, 'RX');
      return tx.prescription.create({
        data: {
          clinicId,
          visitId: targetVisitId,
          patientId: patient.id,
          dentistId: dentist.id,
          prescriptionNumber: rxNumber,
          version: 1,
          notes: input.notes,
          items: {
            create: input.items.map((item) => ({
              clinicId,
              medicineName: item.medicineName,
              dosage: item.dosage,
              frequency: item.frequency,
              duration: item.duration,
              mealTiming: item.mealTiming,
              specialInstructions: item.specialInstructions,
            })),
          },
        },
        include: {
          dentist: { include: { user: true } },
          items: true,
          amendments: { include: { amendedByDentist: { include: { user: true } } } },
        },
      });
    });

    await dispatchNotification({
      clinicId,
      userId: patient.userId,
      title: `New Prescription ${prescription.prescriptionNumber}`,
      body: `Dr. ${dentist.user.fullName} issued a new digital prescription.`,
      type: 'PRESCRIPTION_ISSUED',
      referenceId: prescription.id,
    });

    await recordAuditLog({
      clinicId,
      actorUserId: req.auth!.sub,
      actorRole: 'DENTIST',
      action: 'PRESCRIPTION_ISSUED',
      entityType: 'Prescription',
      entityId: prescription.id,
      metadata: { prescriptionNumber: prescription.prescriptionNumber },
      ipAddress: req.ip,
    });

    res.status(201).json({ prescription: serializePrescription(prescription) });
  })
);

/**
 * Prescription immutability rule:
 * Original PrescriptionItem rows are never overwritten or deleted.
 * Corrections append a versioned PrescriptionAmendment with audit log.
 */
doctorRouter.post(
  '/prescriptions/:id/amendments',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const rxId = String(req.params.id);

    const rx = await prisma.prescription.findFirst({
      where: { id: rxId, clinicId },
      include: { items: true, amendments: { orderBy: { versionNumber: 'desc' } }, patient: true },
    });
    if (!rx) throw notFound('Prescription not found');
    await assertDentistAssignedToPatient(clinicId, dentist.id, rx.patientId);

    const input = z
      .object({
        reason: z.string().min(3),
        items: z.array(rxItemSchema).min(1),
        notes: z.string().optional(),
      })
      .parse(req.body);

    const nextVersion = rx.version + 1;
    const previousSnapshot =
      rx.amendments[0]?.amendedItemsJson ??
      rx.items.map((i) => ({
        medicineName: i.medicineName,
        dosage: i.dosage,
        frequency: i.frequency,
        duration: i.duration,
        mealTiming: i.mealTiming,
        specialInstructions: i.specialInstructions,
      }));

    const updated = await prisma.$transaction(async (tx) => {
      await tx.prescriptionAmendment.create({
        data: {
          clinicId,
          prescriptionId: rx.id,
          amendedByDentistId: dentist.id,
          versionNumber: nextVersion,
          reason: input.reason,
          previousSnapshotJson: previousSnapshot as Prisma.InputJsonValue,
          amendedItemsJson: input.items as Prisma.InputJsonValue,
          notes: input.notes,
        },
      });

      return tx.prescription.update({
        where: { id: rx.id },
        data: { version: nextVersion },
        include: {
          dentist: { include: { user: true } },
          items: true,
          amendments: {
            include: { amendedByDentist: { include: { user: true } } },
            orderBy: { versionNumber: 'asc' },
          },
        },
      });
    });

    await dispatchNotification({
      clinicId,
      userId: rx.patient.userId,
      title: `Prescription ${rx.prescriptionNumber} Amended (v${nextVersion})`,
      body: `Dr. ${dentist.user.fullName} issued an amendment: ${input.reason}`,
      type: 'PRESCRIPTION_AMENDED',
      referenceId: rx.id,
    });

    await recordAuditLog({
      clinicId,
      actorUserId: req.auth!.sub,
      actorRole: 'DENTIST',
      action: 'PRESCRIPTION_AMENDED',
      entityType: 'Prescription',
      entityId: rx.id,
      metadata: { versionNumber: nextVersion, reason: input.reason },
      ipAddress: req.ip,
    });

    res.status(201).json({ prescription: serializePrescription(updated) });
  })
);

doctorRouter.get(
  '/prescriptions/:id/document',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const rx = await prisma.prescription.findFirst({
      where: { id: String(req.params.id), clinicId },
      include: {
        clinic: true,
        patient: true,
        dentist: { include: { user: true } },
        items: true,
        amendments: { orderBy: { versionNumber: 'asc' } },
      },
    });
    if (!rx) throw notFound('Prescription not found');
    await assertDentistAssignedToPatient(clinicId, dentist.id, rx.patientId);

    const activeItems =
      rx.amendments.length > 0
        ? (rx.amendments[rx.amendments.length - 1].amendedItemsJson as Array<Record<string, string>>)
        : rx.items;

    const rowsHtml = activeItems
      .map(
        (m, idx) =>
          `<tr><td>${idx + 1}</td><td>${m.medicineName}</td><td>${m.dosage}</td><td>${m.frequency}</td><td>${m.duration}</td><td>${m.mealTiming}</td></tr>`
      )
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${rx.prescriptionNumber}</title><style>body{font-family:sans-serif;padding:32px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}</style></head><body><h2>${rx.clinic.name}</h2><p>Rx #: <strong>${rx.prescriptionNumber}</strong> (Version ${rx.version})</p><p>Patient: ${rx.patient.fullName} (${rx.patient.patientCode}) | Dentist: Dr. ${rx.dentist.user.fullName} (Reg: ${rx.dentist.registrationNo})</p><table><thead><tr><th>#</th><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;

    res.json({ prescription: serializePrescription(rx), printableHtml: html });
  })
);

doctorRouter.post(
  '/patients/:patientId/specialized',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const patientId = String(req.params.patientId);
    await assertDentistAssignedToPatient(clinicId, dentist.id, patientId);

    const input = z
      .object({
        type: z.enum(['ENDODONTIC', 'ORTHODONTIC', 'IMPLANT', 'PERIODONTAL']),
        data: z.record(z.unknown()),
      })
      .parse(req.body);

    let record: unknown;
    if (input.type === 'ENDODONTIC') {
      record = await prisma.endodonticRecord.create({
        data: {
          clinicId,
          patientId,
          dentistId: dentist.id,
          toothNumber: String(input.data.toothNumber || '16'),
          canalCount: Number(input.data.canalCount || 3),
          workingLengthNotes: String(input.data.workingLengthNotes || ''),
          obturationStatus: String(input.data.obturationStatus || 'Pending'),
          currentStage: String(input.data.currentStage || 'Access Opening'),
        },
      });
    } else if (input.type === 'ORTHODONTIC') {
      record = await prisma.orthodonticRecord.create({
        data: {
          clinicId,
          patientId,
          dentistId: dentist.id,
          applianceType: String(input.data.applianceType || 'Metal Braces'),
          arch: String(input.data.arch || 'BOTH'),
          malocclusionClass: String(input.data.malocclusionClass || 'Class I'),
          progressNotes: String(input.data.progressNotes || ''),
        },
      });
    } else if (input.type === 'IMPLANT') {
      record = await prisma.implantRecord.create({
        data: {
          clinicId,
          patientId,
          dentistId: dentist.id,
          toothNumber: String(input.data.toothNumber || '36'),
          implantBrand: String(input.data.implantBrand || 'Straumann'),
          fixtureSize: String(input.data.fixtureSize || '4.1 x 10 mm'),
          placementDate: input.data.placementDate ? new Date(String(input.data.placementDate)) : new Date(),
          osseointegrationStatus: String(input.data.osseointegrationStatus || 'Healing'),
        },
      });
    } else {
      record = await prisma.periodontalExam.create({
        data: {
          clinicId,
          patientId,
          dentistId: dentist.id,
          bleedingOnProbing: Boolean(input.data.bleedingOnProbing),
          plaqueIndex: String(input.data.plaqueIndex || 'Mild'),
          pocketDepthSummaryJson: (input.data.pocketDepthSummaryJson || { maxMm: 3 }) as Prisma.InputJsonValue,
          notes: String(input.data.notes || ''),
        },
      });
    }

    res.status(201).json({ record });
  })
);

doctorRouter.post(
  '/patients/:patientId/media',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const patientId = String(req.params.patientId);
    await assertDentistAssignedToPatient(clinicId, dentist.id, patientId);

    const input = z
      .object({
        category: z.enum(['XRAY', 'BEFORE_PHOTO', 'AFTER_PHOTO', 'REPORT', 'DOCUMENT']),
        title: z.string().min(2),
        toothNumber: z.string().optional(),
        fileBase64: z.string().optional(),
        fileName: z.string().default('dental-image.png'),
        mimeType: z.string().default('image/png'),
      })
      .parse(req.body);

    const stored = await storageProvider.saveBase64(clinicId, input.fileName, input.fileBase64);
    const media = await prisma.dentalMedia.create({
      data: {
        clinicId,
        patientId,
        uploadedByUserId: req.auth!.sub,
        category: input.category,
        toothNumber: input.toothNumber,
        title: input.title,
        storageKey: stored.storageKey,
        mimeType: input.mimeType,
        sizeBytes: stored.sizeBytes,
      },
    });

    res.status(201).json({ media: { ...media, url: storageProvider.getPublicUrl(media.storageKey) } });
  })
);

doctorRouter.post(
  '/patients/:patientId/consents',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const patientId = String(req.params.patientId);
    await assertDentistAssignedToPatient(clinicId, dentist.id, patientId);

    const input = z
      .object({
        title: z.string().min(2),
        procedureName: z.string().min(2),
        contentText: z.string().min(10),
        signedByName: z.string().optional(),
      })
      .parse(req.body);

    const consent = await prisma.consentRecord.create({
      data: {
        clinicId,
        patientId,
        dentistId: dentist.id,
        title: input.title,
        procedureName: input.procedureName,
        contentText: input.contentText,
        signedByName: input.signedByName,
        signedAt: input.signedByName ? new Date() : null,
        status: input.signedByName ? 'SIGNED' : 'PENDING',
      },
    });

    res.status(201).json({ consent });
  })
);

doctorRouter.get(
  '/leaves',
  asyncHandler(async (req, res) => {
    const dentist = await requireDentist(req.auth!.sub, req.auth!.clinicId);
    res.json({ leaves: dentist.leaves });
  })
);

doctorRouter.post(
  '/leaves',
  asyncHandler(async (req, res) => {
    const clinicId = req.auth!.clinicId;
    const dentist = await requireDentist(req.auth!.sub, clinicId);
    const input = z
      .object({
        startDate: z.string().min(8),
        endDate: z.string().min(8),
        reason: z.string().min(2),
      })
      .parse(req.body);

    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    if (endDate < startDate) {
      throw badRequest('Leave end date cannot be before start date');
    }

    const leave = await prisma.dentistLeave.create({
      data: {
        clinicId,
        dentistId: dentist.id,
        startDate,
        endDate,
        reason: input.reason,
        status: 'APPROVED',
      },
    });

    res.status(201).json({ leave });
  })
);
