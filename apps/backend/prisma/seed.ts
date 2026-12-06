import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Dental Clinic SaaS database...');

  // 1. SaaS Plans
  const plans = [
    {
      code: 'STARTER',
      name: 'Starter Clinic',
      monthlyPriceCents: 4900,
      yearlyPriceCents: 49000,
      maxBranches: 1,
      maxDentists: 3,
      featuresJson: { odontogram: true, appointments: true, prescriptions: true },
    },
    {
      code: 'GROWTH',
      name: 'Growth Multi-Branch',
      monthlyPriceCents: 12900,
      yearlyPriceCents: 129000,
      maxBranches: 5,
      maxDentists: 20,
      featuresJson: { odontogram: true, multiBranch: true, billing: true, imaging: true },
    },
    {
      code: 'ENTERPRISE',
      name: 'Dental Hospital Enterprise',
      monthlyPriceCents: 29900,
      yearlyPriceCents: 299000,
      maxBranches: 50,
      maxDentists: 200,
      featuresJson: { unlimited: true, auditLogs: true, customSla: true },
    },
  ];

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: plan,
      create: plan,
    });
  }

  const growthPlan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: 'GROWTH' } });

  // Clean existing demo clinics if re-seeding
  const existingSmile = await prisma.clinic.findUnique({ where: { code: 'SMILE01' } });
  if (existingSmile) {
    console.log('Demo clinics already seeded. Skipping duplicate seed.');
    return;
  }

  // 2. Clinic 1: SmileCraft Dental Hospital (Multi-branch)
  const smileClinic = await prisma.clinic.create({
    data: {
      code: 'SMILE01',
      slug: 'smilecraft-dental',
      name: 'SmileCraft Dental Hospital',
      phone: '+919800000001',
      email: 'care@smilecraft.dental',
      address: '42 Healthcare Avenue, Indiranagar, Bengaluru',
      patientIdPrefix: 'SMILE01',
      nextPatientSeq: 3,
      nextRxSeq: 2,
      nextInvoiceSeq: 2,
    },
  });

  await prisma.clinicSubscription.create({
    data: {
      clinicId: smileClinic.id,
      planId: growthPlan.id,
      billingCycle: 'YEARLY',
      status: 'ACTIVE',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 3600 * 1000),
    },
  });

  const branchMain = await prisma.branch.create({
    data: {
      clinicId: smileClinic.id,
      name: 'Indiranagar Flagship',
      code: 'MAIN',
      phone: '+919800000001',
      address: '42 Healthcare Avenue, Indiranagar',
      city: 'Bengaluru',
      isMainBranch: true,
    },
  });

  const branchNorth = await prisma.branch.create({
    data: {
      clinicId: smileClinic.id,
      name: 'Whitefield Specialty Wing',
      code: 'WHT',
      phone: '+919800000002',
      address: '108 ITPL Main Road, Whitefield',
      city: 'Bengaluru',
      isMainBranch: false,
    },
  });

  // Admin & Reception Staff
  const adminUser = await prisma.user.create({
    data: {
      clinicId: smileClinic.id,
      mobileNumber: '+919000000001',
      fullName: 'Meera Nair (Clinic Admin)',
      email: 'admin@smilecraft.dental',
      role: 'CLINIC_ADMIN',
    },
  });

  await prisma.user.create({
    data: {
      clinicId: smileClinic.id,
      mobileNumber: '+919000000002',
      fullName: 'Rohan Kulkarni (Front Desk)',
      email: 'desk@smilecraft.dental',
      role: 'RECEPTION_STAFF',
    },
  });

  // Dentists
  const drArjunUser = await prisma.user.create({
    data: {
      clinicId: smileClinic.id,
      mobileNumber: '+919000000010',
      fullName: 'Arjun Deshmukh',
      email: 'arjun@smilecraft.dental',
      role: 'DENTIST',
    },
  });
  const drArjun = await prisma.dentistProfile.create({
    data: {
      clinicId: smileClinic.id,
      userId: drArjunUser.id,
      branchId: branchMain.id,
      registrationNo: 'DCI-KA-44921',
      specialties: ['Endodontics', 'Restorative Dentistry'],
      consultationFeeCents: 60000,
      slotDurationMins: 30,
    },
  });

  const drPriyaUser = await prisma.user.create({
    data: {
      clinicId: smileClinic.id,
      mobileNumber: '+919000000011',
      fullName: 'Priya Menon',
      email: 'priya@smilecraft.dental',
      role: 'DENTIST',
    },
  });
  const drPriya = await prisma.dentistProfile.create({
    data: {
      clinicId: smileClinic.id,
      userId: drPriyaUser.id,
      branchId: branchNorth.id,
      registrationNo: 'DCI-KA-51804',
      specialties: ['Prosthodontics', 'Implantology'],
      consultationFeeCents: 80000,
      slotDurationMins: 45,
    },
  });

  for (const dentist of [drArjun, drPriya]) {
    for (const day of [1, 2, 3, 4, 5, 6]) {
      await prisma.dentistSchedule.create({
        data: {
          clinicId: smileClinic.id,
          dentistId: dentist.id,
          dayOfWeek: day,
          startTime: '09:30',
          endTime: '18:00',
          isWorkingDay: true,
        },
      });
    }
  }

  // Upcoming Leave for Dr. Priya (3 days from now)
  const leaveDate = new Date();
  leaveDate.setDate(leaveDate.getDate() + 3);
  await prisma.dentistLeave.create({
    data: {
      clinicId: smileClinic.id,
      dentistId: drPriya.id,
      startDate: new Date(leaveDate.setHours(0, 0, 0, 0)),
      endDate: new Date(leaveDate.setHours(23, 59, 59, 999)),
      reason: 'Dental Implantology Conference',
      status: 'APPROVED',
    },
  });

  // Patients
  const patUser1 = await prisma.user.create({
    data: {
      clinicId: smileClinic.id,
      mobileNumber: '+919000000100',
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      role: 'PATIENT',
    },
  });
  const pat1 = await prisma.patient.create({
    data: {
      clinicId: smileClinic.id,
      userId: patUser1.id,
      branchId: branchMain.id,
      patientCode: 'SMILE01-0001',
      fullName: 'Aarav Sharma',
      dateOfBirth: new Date('1994-05-14'),
      age: 32,
      gender: 'MALE',
      mobileNumber: '+919000000100',
      email: 'aarav@example.com',
      address: '14 Palm Grove, Indiranagar',
      primaryDentistId: drArjun.id,
      profileCompleted: true,
      allergiesSummary: 'Penicillin mild rash',
    },
  });

  // Authorize Dr. Priya as consulting dentist for Aarav
  await prisma.patientConsultingDentist.create({
    data: {
      clinicId: smileClinic.id,
      patientId: pat1.id,
      dentistId: drPriya.id,
      authorizedByUserId: adminUser.id,
      reason: 'Crown evaluation post RCT',
    },
  });

  // Appointments (1 confirmed today, 1 pending confirmation)
  const todayStart = new Date();
  todayStart.setHours(11, 0, 0, 0);
  const todayEnd = new Date(todayStart.getTime() + 30 * 60000);

  await prisma.appointment.create({
    data: {
      clinicId: smileClinic.id,
      branchId: branchMain.id,
      patientId: pat1.id,
      dentistId: drArjun.id,
      requestedDate: todayStart,
      preferredSlotLabel: '11:00 AM',
      scheduledStart: todayStart,
      scheduledEnd: todayEnd,
      status: 'CONFIRMED',
      chiefComplaint: 'Root canal session 2 on lower right molar',
      confirmedByUserId: adminUser.id,
    },
  });

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  await prisma.appointment.create({
    data: {
      clinicId: smileClinic.id,
      branchId: branchNorth.id,
      patientId: pat1.id,
      dentistId: drPriya.id,
      requestedDate: tomorrow,
      preferredSlotLabel: '04:00 PM',
      status: 'PENDING_CONFIRMATION',
      chiefComplaint: 'Crown shade consultation',
    },
  });

  // Visit + Odontogram + Multi-Visit Treatment Plan + Immutable Prescription + Amendment
  const visit = await prisma.dentalVisit.create({
    data: {
      clinicId: smileClinic.id,
      branchId: branchMain.id,
      patientId: pat1.id,
      dentistId: drArjun.id,
      visitDate: new Date(Date.now() - 4 * 24 * 3600 * 1000),
      chiefComplaint: 'Severe throbbing pain in lower right molar on hot drinks',
      medicalHistory: 'No hypertension or diabetes',
      dentalHistory: 'Composite filling 2 years ago',
      allergies: 'Penicillin',
      gumCondition: 'Mild localized gingivitis',
      oralHygiene: 'Fair',
      dentalFindings: 'Deep occlusal caries in #46 with percussion tenderness',
      diagnosis: 'Symptomatic Irreversible Pulpitis #46; Occlusal Caries #16',
      nextFollowUpDate: new Date(Date.now() + 3 * 24 * 3600 * 1000),
      recommendedTreatment: 'Complete Root Canal Therapy #46 followed by Zirconia Crown',
      doctorNotes: 'Access opening and biomechanical preparation started',
      patientInstructions: 'Avoid chewing hard food on right side until crown placement',
    },
  });

  await prisma.patientToothChart.createMany({
    data: [
      {
        clinicId: smileClinic.id,
        patientId: pat1.id,
        toothNumber: '46',
        dentitionType: 'ADULT',
        condition: 'ROOT_CANAL_TREATMENT',
        surfaces: 'O,M',
        notes: 'RCT in progress (Visit 2/4)',
        lastUpdatedByDentistId: drArjun.id,
        lastVisitId: visit.id,
      },
      {
        clinicId: smileClinic.id,
        patientId: pat1.id,
        toothNumber: '16',
        dentitionType: 'ADULT',
        condition: 'DENTAL_CARIES',
        surfaces: 'O',
        notes: 'Requires composite restoration',
        lastUpdatedByDentistId: drArjun.id,
        lastVisitId: visit.id,
      },
      {
        clinicId: smileClinic.id,
        patientId: pat1.id,
        toothNumber: '26',
        dentitionType: 'ADULT',
        condition: 'DENTAL_FILLING',
        surfaces: 'O',
        notes: 'Intact composite restoration',
        lastUpdatedByDentistId: drArjun.id,
      },
    ],
  });

  await prisma.treatmentPlan.create({
    data: {
      clinicId: smileClinic.id,
      patientId: pat1.id,
      dentistId: drArjun.id,
      title: 'Tooth #46 Endodontic & Crown Rehabilitation',
      description: '4-visit root canal and full-coverage zirconia crown plan',
      status: 'IN_PROGRESS',
      estimatedCostCents: 1850000,
      startDate: new Date(Date.now() - 4 * 24 * 3600 * 1000),
      sessions: {
        create: [
          {
            clinicId: smileClinic.id,
            visitId: visit.id,
            patientId: pat1.id,
            dentistId: drArjun.id,
            sessionNumber: 1,
            procedureName: 'Initial Examination & Pulp Extirpation',
            toothNumbers: ['46'],
            status: 'COMPLETED',
            treatmentDate: new Date(Date.now() - 4 * 24 * 3600 * 1000),
            costCents: 250000,
          },
          {
            clinicId: smileClinic.id,
            patientId: pat1.id,
            dentistId: drArjun.id,
            sessionNumber: 2,
            procedureName: 'Root Canal Shaping & Cleaning',
            toothNumbers: ['46'],
            status: 'IN_PROGRESS',
            costCents: 450000,
          },
          {
            clinicId: smileClinic.id,
            patientId: pat1.id,
            dentistId: drArjun.id,
            sessionNumber: 3,
            procedureName: 'Obturation & Core Build-up',
            toothNumbers: ['46'],
            status: 'PLANNED',
            costCents: 350000,
          },
          {
            clinicId: smileClinic.id,
            patientId: pat1.id,
            dentistId: drPriya.id,
            sessionNumber: 4,
            procedureName: 'Zirconia Crown Placement',
            toothNumbers: ['46'],
            status: 'PLANNED',
            costCents: 800000,
          },
        ],
      },
    },
  });

  const rxItemsV1 = [
    {
      medicineName: 'Azithromycin',
      dosage: '500mg',
      frequency: '1-0-0 (Once Daily)',
      duration: '3 Days',
      mealTiming: 'AFTER_FOOD' as const,
      specialInstructions: 'Penicillin-safe antibiotic choice',
    },
    {
      medicineName: 'Ketorolac Tromethamine',
      dosage: '10mg',
      frequency: '1-0-1 (Twice Daily)',
      duration: '3 Days',
      mealTiming: 'AFTER_FOOD' as const,
      specialInstructions: 'Take only if pain persists',
    },
  ];

  const rx = await prisma.prescription.create({
    data: {
      clinicId: smileClinic.id,
      visitId: visit.id,
      patientId: pat1.id,
      dentistId: drArjun.id,
      prescriptionNumber: 'RX-SMILE01-00001',
      version: 2,
      notes: 'Warm saline gargle 3x daily',
      items: {
        create: rxItemsV1.map((item) => ({ ...item, clinicId: smileClinic.id })),
      },
      amendments: {
        create: {
          clinicId: smileClinic.id,
          amendedByDentistId: drArjun.id,
          versionNumber: 2,
          reason: 'Adjusted analgesic to gentler option per patient stomach sensitivity',
          previousSnapshotJson: rxItemsV1,
          amendedItemsJson: [
            rxItemsV1[0],
            {
              medicineName: 'Paracetamol + Aceclofenac',
              dosage: '325mg / 100mg',
              frequency: '1-0-1',
              duration: '3 Days',
              mealTiming: 'AFTER_FOOD',
              specialInstructions: 'Take after meals',
            },
          ],
        },
      },
    },
  });

  await prisma.invoice.create({
    data: {
      clinicId: smileClinic.id,
      patientId: pat1.id,
      invoiceNumber: 'INV-SMILE01-00001',
      status: 'PARTIALLY_PAID',
      totalCents: 700000,
      paidCents: 250000,
      items: {
        create: [
          { clinicId: smileClinic.id, description: 'Initial Exam & Access Opening #46', toothNumber: '46', quantity: 1, unitPriceCents: 250000 },
          { clinicId: smileClinic.id, description: 'RCT Instrumentation Session 2', toothNumber: '46', quantity: 1, unitPriceCents: 450000 },
        ],
      },
      payments: {
        create: {
          clinicId: smileClinic.id,
          amountCents: 250000,
          method: 'UPI',
          reference: 'UPI-8829104',
        },
      },
    },
  });

  // 3. Second Independent Tenant: Pearl Dental Studio (proves strict tenant isolation)
  const pearlClinic = await prisma.clinic.create({
    data: {
      code: 'PEARL02',
      slug: 'pearl-dental-studio',
      name: 'Pearl Dental Studio',
      phone: '+919811111111',
      email: 'hello@pearldental.in',
      address: '19 Marine Drive, Mumbai',
      patientIdPrefix: 'PEARL02',
    },
  });
  await prisma.branch.create({
    data: {
      clinicId: pearlClinic.id,
      name: 'Marine Drive Studio',
      code: 'MAIN',
      phone: '+919811111111',
      address: '19 Marine Drive',
      city: 'Mumbai',
      isMainBranch: true,
    },
  });
  await prisma.user.create({
    data: {
      clinicId: pearlClinic.id,
      mobileNumber: '+919111111001',
      fullName: 'Kavita Shah (Admin)',
      role: 'CLINIC_ADMIN',
    },
  });

  console.log(`Seed complete! SmileCraft Rx: ${rx.prescriptionNumber}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
