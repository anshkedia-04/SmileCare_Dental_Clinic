# 04. Database Schema Specification
## Dental Clinic Management System (PostgreSQL + Prisma)

### 1. Multi-Tenancy & SaaS Governance
- **`SubscriptionPlan`**: `id`, `code` (`STARTER`, `GROWTH`, `ENTERPRISE`), `name`, `monthlyPriceCents`, `yearlyPriceCents`, `maxBranches`, `maxDentists`, `featuresJson`.
- **`Clinic`**: `id`, `code` (unique short tenant code, e.g., `SMILE01`), `slug`, `name`, `phone`, `email`, `address`, `logoUrl`, `timezone`, `patientIdPrefix`, `nextPatientSeq`, `isActive`, `createdAt`.
- **`ClinicSubscription`**: `id`, `clinicId`, `planId`, `billingCycle` (`MONTHLY`, `YEARLY`), `status` (`TRIAL`, `ACTIVE`, `PAST_DUE`, `CANCELLED`), `currentPeriodStart`, `currentPeriodEnd`.
- **`Branch`**: `id`, `clinicId`, `name`, `code`, `phone`, `address`, `city`, `isMainBranch`, `isActive`.

### 2. Identity, RBAC & Personnel
- **`User`**: `id`, `clinicId`, `mobileNumber`, `fullName`, `email`, `role` (`SUPER_ADMIN`, `CLINIC_ADMIN`, `RECEPTION_STAFF`, `DENTIST`, `PATIENT`), `isActive`, `lastLoginAt`. Unique constraint: `@@unique([clinicId, mobileNumber, role])` or `@@unique([clinicId, mobileNumber])` with clear role assignment per clinic. (We enforce unique `(clinicId, mobileNumber)` per account within a clinic so each phone maps cleanly to one identity per clinic, while patients can register independently in multiple clinics!).
- **`OtpVerification`**: `id`, `clinicId`, `mobileNumber`, `otpHash`, `purpose`, `attempts`, `expiresAt`, `consumedAt`.
- **`RefreshToken`**: `id`, `userId`, `clinicId`, `tokenHash`, `deviceInfo`, `expiresAt`, `revokedAt`.
- **`DevicePushToken`**: `id`, `userId`, `clinicId`, `platform` (`IOS`, `ANDROID`, `WEB`), `token`, `updatedAt`.
- **`DentistProfile`**: `id`, `clinicId`, `userId`, `branchId`, `registrationNo`, `specialties` (String[]), `consultationFeeCents`, `slotDurationMins`, `bio`, `isActive`.
- **`DentistSchedule`**: `id`, `clinicId`, `dentistId`, `branchId`, `dayOfWeek` (0–6), `startTime` (`"09:00"`), `endTime` (`"17:00"`), `isWorkingDay`.
- **`DentistLeave`**: `id`, `clinicId`, `dentistId`, `startDate`, `endDate`, `reason`, `status` (`APPROVED`, `PENDING`, `CANCELLED`).

### 3. Patients & Dentist Assignments
- **`Patient`**: `id`, `clinicId`, `userId`, `branchId`, `patientCode` (unique per clinic, e.g. `SMILE01-P0001`), `fullName`, `dateOfBirth`, `age`, `gender` (`MALE`, `FEMALE`, `OTHER`), `mobileNumber`, `email`, `address`, `registrationDate`, `primaryDentistId`, `profileCompleted`, `allergiesSummary`, `medicalAlerts`.
  - Unique constraints: `@@unique([clinicId, patientCode])`, `@@unique([clinicId, mobileNumber])`.
- **`PatientConsultingDentist`**: `id`, `clinicId`, `patientId`, `dentistId`, `authorizedByUserId`, `reason`, `isActive`, `authorizedAt`.
- **`DentistAssignmentHistory`**: `id`, `clinicId`, `patientId`, `previousDentistId`, `newDentistId`, `assignmentType` (`PRIMARY`, `CONSULTING`), `changedByUserId`, `reason`, `createdAt`.

### 4. Appointments & Scheduling
- **`Appointment`**: `id`, `clinicId`, `branchId`, `patientId`, `dentistId`, `requestedDate`, `preferredSlotLabel`, `scheduledStart`, `scheduledEnd`, `status` (`PENDING_CONFIRMATION`, `CONFIRMED`, `RESCHEDULED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`), `chiefComplaint`, `patientNotes`, `adminNotes`, `callLogNotes`, `confirmedByUserId`, `cancelledReason`, `createdAt`, `updatedAt`.
  - Indexes on `(clinicId, dentistId, scheduledStart, scheduledEnd)` for overlap validation and `(clinicId, patientId, requestedDate)`.

### 5. Clinical Consultations, Odontogram & Treatment Planning
- **`DentalVisit`** (Visit-wise clinical record):
  - `id`, `clinicId`, `branchId`, `patientId`, `dentistId`, `appointmentId` (optional), `visitDate`
  - **A. General Exam**: `chiefComplaint`, `medicalHistory`, `dentalHistory`, `allergies`, `currentMedications`, `clinicalObservations`
  - **B. Dental Exam**: `gumCondition`, `oralHygiene`, `dentalFindings`, `diagnosis`
  - **E. Follow-up**: `nextFollowUpDate`, `recommendedTreatment`, `doctorNotes`, `patientInstructions`
- **`VisitToothObservation`**: `id`, `clinicId`, `visitId`, `patientId`, `toothNumber` (FDI 11–48 / 51–85), `dentitionType` (`ADULT`, `PRIMARY`), `condition` (10 standardized enum values), `surface` (e.g. `MOD`, `OCCLUSAL`, `FULL`), `severity`, `notes`.
- **`PatientToothChart`** (Latest authoritative tooth state per patient, updated from visits/odontogram edits): `id`, `clinicId`, `patientId`, `toothNumber`, `dentitionType`, `condition`, `surfaces`, `notes`, `lastUpdatedByDentistId`, `lastVisitId`, `updatedAt`. Unique: `@@unique([clinicId, patientId, toothNumber])`.
- **`TreatmentPlan`**: `id`, `clinicId`, `patientId`, `dentistId`, `title`, `description`, `status` (`PLANNED`, `IN_PROGRESS`, `COMPLETED`, `ON_HOLD`, `CANCELLED`), `estimatedCostCents`, `startDate`, `expectedEndDate`.
- **`TreatmentSession`** (Visit-wise steps in plan or standalone procedures): `id`, `clinicId`, `treatmentPlanId` (optional), `visitId` (optional), `patientId`, `dentistId`, `sessionNumber`, `procedureName`, `toothNumbers` (String[]), `description`, `status` (`PLANNED`, `IN_PROGRESS`, `COMPLETED`, `ON_HOLD`, `CANCELLED`), `treatmentDate`, `costCents`, `nextSessionDate`.

### 6. Immutable Prescriptions & Amendments
- **`Prescription`**: `id`, `clinicId`, `visitId`, `patientId`, `dentistId`, `prescriptionNumber` (unique per clinic), `version` (starts at 1), `notes`, `issuedAt`. (Never updated in place except incrementing `version` only via amendment service, or better: `PrescriptionItem` rows are immutable and `PrescriptionAmendment` holds every correction snapshot).
- **`PrescriptionItem`**: `id`, `clinicId`, `prescriptionId`, `medicineName`, `dosage`, `frequency`, `duration`, `mealTiming` (`BEFORE_FOOD`, `AFTER_FOOD`, `WITH_FOOD`, `ANYTIME`), `specialInstructions`.
- **`PrescriptionAmendment`**: `id`, `clinicId`, `prescriptionId`, `amendedByDentistId`, `versionNumber`, `reason`, `previousSnapshotJson`, `amendedItemsJson`, `notes`, `createdAt`.

### 7. Specialized Dental Modules, Media, Consents, Billing & Audit
- **`EndodonticRecord`** (Root Canal tracking): `id`, `clinicId`, `patientId`, `dentistId`, `toothNumber`, `canalCount`, `workingLengthNotes`, `obturationStatus`, `currentStage`, `updatedAt`.
- **`OrthodonticRecord`** (Braces/Aligners tracking): `id`, `clinicId`, `patientId`, `dentistId`, `applianceType`, `arch` (`UPPER`, `LOWER`, `BOTH`), `malocclusionClass`, `startDate`, `nextAdjustmentDate`, `progressNotes`.
- **`ImplantRecord`**: `id`, `clinicId`, `patientId`, `dentistId`, `toothNumber`, `implantBrand`, `fixtureSize`, `placementDate`, `osseointegrationStatus`, `crownPlacedDate`.
- **`PeriodontalExam`**: `id`, `clinicId`, `patientId`, `dentistId`, `examDate`, `bleedingOnProbing`, `plaqueIndex`, `pocketDepthSummaryJson`, `notes`.
- **`DentalMedia`**: `id`, `clinicId`, `patientId`, `visitId`, `uploadedByUserId`, `category` (`XRAY`, `BEFORE_PHOTO`, `AFTER_PHOTO`, `REPORT`, `DOCUMENT`), `toothNumber`, `title`, `storageKey`, `mimeType`, `sizeBytes`, `createdAt`.
- **`ConsentRecord`**: `id`, `clinicId`, `patientId`, `dentistId`, `visitId`, `title`, `procedureName`, `contentText`, `signedByName`, `signedAt`, `status` (`PENDING`, `SIGNED`, `REVOKED`).
- **`Invoice` & `InvoiceItem` & `Payment`**: Cost estimates, line items, paid/outstanding balances, payment method (`CASH`, `CARD`, `UPI`, `INSURANCE`).
- **`RecallReminder`**: `id`, `clinicId`, `patientId`, `dentistId`, `dueDate`, `reason`, `status` (`SCHEDULED`, `SENT`, `COMPLETED`, `DISMISSED`).
- **`Notification`**: `id`, `clinicId`, `userId`, `title`, `body`, `type`, `referenceId`, `isRead`, `createdAt`.
- **`AuditLog`**: `id`, `clinicId`, `actorUserId`, `actorRole`, `action`, `entityType`, `entityId`, `metadataJson`, `ipAddress`, `createdAt`.
