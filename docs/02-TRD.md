# 02. Technical Requirements Document (TRD)
## Dental Clinic Management System

### 1. Technology Stack
| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Mobile Apps (3x)** | React Native, Expo SDK 52+, TypeScript | Single codebase per persona (Patient, Doctor, Staff) compiling natively to Android & iOS with OTA updates and shared `@dental/shared` SDK. |
| **Web Dashboards (2x)** | React 18, Vite, TypeScript, Responsive CSS | High-speed SPA builds for `web-doctor` and `web-admin` with zero runtime CSS bloat and responsive grid/drawer layouts. |
| **Backend API** | Node.js 22 LTS, Express.js, TypeScript, Zod | Modular REST API with strict runtime schema validation (`zod`), helmet/cors/rate-limiting, and clean controller-service-repository layering. |
| **Database & ORM** | PostgreSQL 16, Prisma ORM | Relational ACID guarantees for appointment overlap checks, immutable prescription versions, and tenant-scoped foreign keys. |
| **Authentication** | Mobile OTP (Firebase Auth adapter + Dev OTP provider), JWT (Access + Refresh) | Pluggable `IOtpProvider`: uses hashed OTP + attempt tracking locally or Firebase Phone Auth ID token verification in production. |
| **Notifications** | Pluggable `INotificationProvider` (FCM + APNs + In-App DB Inbox) | Guaranteed in-app audit trail persisted in `Notification` table, dispatched via FCM/APNs device tokens when configured. |
| **File Storage** | Pluggable `IStorageProvider` (Local disk dev / S3-compatible presigned URLs prod) | Stores X-rays, intraoral photos, PDF consents, and dental reports outside database blobs. |

### 2. Multi-Tenancy Technical Design
- **Model**: Shared database, shared schema with mandatory `clinicId` discriminator column on all tenant-owned tables.
- **Enforcement**:
  1. Authenticated JWT embeds `clinicId`, `userId`, `role`, and (when applicable) `patientId` or `dentistId`.
  2. Express middleware `requireTenantContext` injects `req.tenantId` exclusively from the verified token (or explicit clinic selection during OTP login).
  3. Service layer passes `clinicId` into every Prisma `where` clause; cross-tenant ID lookups return `404` / `403`.

### 3. Authentication & Session Lifecycle
1. **Clinic Resolution**: Client selects clinic by `clinicSlug` or `clinicCode` (or lists clinics for Patient/Staff login).
2. **OTP Request (`POST /api/v1/auth/otp/request`)**:
   - Normalizes E.164/local mobile number.
   - Generates 6-digit OTP (or fixed dev OTP in `OTP_PROVIDER=dev`), stores SHA-256 hash in `OtpVerification` with 5-minute TTL and max 5 attempts.
3. **OTP Verify (`POST /api/v1/auth/otp/verify`)**:
   - Validates OTP hash (or Firebase Phone ID Token).
   - For `PATIENT`: locates `(clinicId, mobileNumber)`. If new, marks `requiresProfileCompletion: true` and creates provisional patient account or completes onboarding via `POST /api/v1/patient/profile/complete`.
   - For `DENTIST` / `CLINIC_ADMIN` / `RECEPTION_STAFF`: verifies active `User` membership in `clinicId`.
   - Issues short-lived Access JWT (`15m`) and rotating Refresh JWT (`30d`) persisted hashed in `RefreshToken`.

### 4. Critical Algorithmic Rules
- **7-Day Advance Booking Validation**:
  ```ts
  const minDate = startOfDay(clinicNow);
  const maxDate = addDays(minDate, 7); // inclusive of 7th day endOfDay
  if (preferredDate < minDate || preferredDate > endOfDay(maxDate)) throw BadRequest("Appointments can only be requested up to 7 days in advance");
  ```
- **Double-Booking Prevention**:
  Inside a serializable/atomic Prisma transaction (`prisma.$transaction`), when confirming or rescheduling an appointment for `(dentistId, scheduledStart, scheduledEnd)`:
  - Check dentist is not on approved `DentistLeave` overlapping `[scheduledStart, scheduledEnd]`.
  - Check no existing appointment for `dentistId` with status in `['CONFIRMED', 'RESCHEDULED']` satisfies `existingStart < scheduledEnd AND existingEnd > scheduledStart`.
- **Prescription Immutability**:
  - No `PUT/PATCH/DELETE` endpoints exist for `Prescription` or `PrescriptionItem`.
  - `POST /api/v1/doctor/prescriptions/:id/amendments` increments `version`, creates a `PrescriptionAmendment` row containing diff/snapshot + reason, and writes an `AuditLog` entry.

### 5. Security, Logging & Testing Requirements
- **RBAC Guard**: Declarative `requireRoles(...)` middleware on every route group + resource-level ownership check (`assertDentistAssignedToPatient`, `assertPatientOwnsRecord`).
- **Audit Logging**: Centralized `auditService.log(...)` records `clinicId`, `actorUserId`, `actorRole`, `action`, `entityType`, `entityId`, `metadata`, `ipAddress`, `createdAt`.
- **Automated Tests**: Vitest / Supertest integration & unit tests verifying tenant isolation, 7-day booking window, double-booking rejection, dentist assignment authorization, and prescription immutability.
