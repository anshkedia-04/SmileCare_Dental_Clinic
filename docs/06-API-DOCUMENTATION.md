# 06. REST API Documentation
## Base URL: `/api/v1`

All protected endpoints require `Authorization: Bearer <accessToken>` and automatically scope every query to `req.auth.clinicId`.

### 1. Public & SaaS Onboarding
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health & DB readiness check. |
| `GET` | `/public/plans` | List available SaaS monthly/yearly subscription plans. |
| `GET` | `/public/clinics` | Search/list active clinics (`code`, `slug`, `name`, `branches`) for client selection. |
| `POST` | `/public/clinics/onboard` | Register a new independent dental clinic tenant, main branch, initial admin user, and subscription. |

### 2. Authentication & Notifications
| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/otp/request` | Public | Request OTP for `(clinicCode, mobileNumber, portalType)`. Returns dev hint in `OTP_PROVIDER=dev`. |
| `POST` | `/auth/otp/verify` | Public | Verify OTP (or Firebase ID token) and issue `{ accessToken, refreshToken, user, profile }`. |
| `POST` | `/auth/refresh` | Public | Rotate refresh token and issue fresh access token. |
| `POST` | `/auth/logout` | Authenticated | Revoke active refresh token. |
| `GET` | `/auth/me` | Authenticated | Get current user, clinic, branch, and role profile. |
| `POST` | `/notifications/push-token` | Authenticated | Register FCM / APNs / Web push token. |
| `GET` | `/notifications` | Authenticated | List in-app notifications for current user. |
| `PATCH` | `/notifications/:id/read` | Authenticated | Mark notification as read. |

### 3. Patient Portal (`/patient/*` — Role: `PATIENT`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/patient/dashboard` | Summary: upcoming appointments, recent visits, active treatment plans, pending follow-ups, recent prescriptions, media count, unread notifications. |
| `GET` | `/patient/profile` | View patient profile + assigned primary dentist + consulting dentists. |
| `PUT` | `/patient/profile` | Complete or update first-time profile (`fullName`, `dateOfBirth`/`age`, `gender`, `email`, `address`). |
| `GET` | `/patient/visits` | Complete visit-wise dental history with exams, tooth observations, treatments, prescriptions, follow-ups. |
| `GET` | `/patient/odontogram` | Read-only adult & primary interactive dental chart state + history. |
| `GET` | `/patient/treatment-plans` | Multi-visit treatment plans and session progress. |
| `GET` | `/patient/prescriptions` | Prescriptions with full amendment audit history. |
| `GET` | `/patient/media` | Dental X-rays, before/after photos, and uploaded reports. |
| `GET` | `/patient/availability` | View branch dentists, working schedules, and leave dates for next 7 days. |
| `GET` | `/patient/appointments` | List patient appointments. |
| `POST` | `/patient/appointments` | Request appointment up to **7 days in advance** (`branchId`, `dentistId`, `requestedDate`, `preferredSlotLabel`, `chiefComplaint`). |
| `PATCH` | `/patient/appointments/:id/cancel` | Cancel own pending/confirmed appointment. |

### 4. Doctor Portal (`/doctor/*` — Role: `DENTIST`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/doctor/dashboard` | Total assigned patients, today's appointments, upcoming appointments, pending consultations, follow-up patients, recently visited patients, leave/availability status. |
| `GET` | `/doctor/patients` | Search assigned patients (primary OR authorized consulting) by Patient ID, name, or mobile. |
| `GET` | `/doctor/patients/:patientId` | Full patient chart: profile, visits, odontogram, treatment plans, prescriptions, media, specialized trackers (RCT/Ortho/Implant/Perio), consents. |
| `GET` | `/doctor/appointments` | Today's & upcoming schedule for this dentist. |
| `POST` | `/doctor/consultations` | Create a visit-wise Dental Consultation (Sections A–E: General Exam, Dental Exam, Tooth Observations, Treatments, Prescription, Follow-up). |
| `PUT` | `/doctor/patients/:patientId/odontogram` | Update tooth-specific condition(s) on Adult or Primary chart (creates/updates `PatientToothChart` + audit log). |
| `POST` | `/doctor/treatment-plans` | Create multi-visit treatment plan with ordered sessions (`Visit 1..N`). |
| `PATCH` | `/doctor/treatment-plans/:planId` | Update treatment plan or session status (`PLANNED`, `IN_PROGRESS`, `COMPLETED`, `ON_HOLD`, `CANCELLED`). |
| `POST` | `/doctor/prescriptions` | Issue immutable digital prescription linked to visit/patient. |
| `POST` | `/doctor/prescriptions/:id/amendments` | Append an audited prescription amendment (never overwrites original). |
| `GET` | `/doctor/prescriptions/:id/document` | Return structured/printable digital Rx HTML/JSON document. |
| `POST` | `/doctor/patients/:patientId/specialized` | Add Endodontic (RCT), Orthodontic, Implant, or Periodontal record. |
| `POST` | `/doctor/patients/:patientId/media` | Upload X-ray / before-after photo / report. |
| `POST` | `/doctor/patients/:patientId/consents` | Create or record signed digital consent form. |
| `GET` | `/doctor/leaves` | View own leave & schedule. |
| `POST` | `/doctor/leaves` | Request leave dates. |

### 5. Administrative & Clinic Operations (`/admin/*` — Roles: `CLINIC_ADMIN`, `RECEPTION_STAFF`, `SUPER_ADMIN`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/admin/dashboard` | Clinic KPIs: patient count, today's appointments, pending confirmations, revenue summary, dentist utilization. |
| `GET` | `/admin/clinic` | Get clinic profile, SaaS subscription, branches. |
| `PATCH` | `/admin/clinic` | Update clinic profile (`CLINIC_ADMIN`). |
| `POST` | `/admin/branches` | Create clinic branch (`CLINIC_ADMIN`). |
| `PATCH` | `/admin/branches/:id` | Update branch (`CLINIC_ADMIN`). |
| `GET` | `/admin/staff` | List clinic staff & admins. |
| `POST` | `/admin/staff` | Create admin/reception staff account (`CLINIC_ADMIN`). |
| `GET` | `/admin/dentists` | List dentists, specialties, schedules, leaves. |
| `POST` | `/admin/dentists` | Onboard dentist with user account, specialties, slot duration, schedules. |
| `PATCH` | `/admin/dentists/:id` | Update dentist profile, working hours, consultation slots. |
| `POST` | `/admin/dentists/:id/leaves` | Add/approve/cancel dentist leave. |
| `GET` | `/admin/patients` | Search all clinic patients by Patient ID, name, or mobile. |
| `POST` | `/admin/patients` | Register patient, auto-generate clinic Patient ID, assign primary dentist. |
| `PATCH` | `/admin/patients/:id/assign-dentist` | Transfer primary dentist (records `DentistAssignmentHistory`) or authorize/revoke consulting dentist. |
| `GET` | `/admin/appointments` | Filter appointment requests & confirmed schedule. |
| `POST` | `/admin/appointments` | Create walk-in / admin-booked appointment (with overlap check). |
| `PATCH` | `/admin/appointments/:id/confirm` | Confirm exact `scheduledStart` & `scheduledEnd` after calling patient (enforces double-booking & leave lock). |
| `PATCH` | `/admin/appointments/:id/status` | Reschedule, Cancel, Complete, or Mark No-Show. |
| `GET` | `/admin/invoices` | List invoices & payments. |
| `POST` | `/admin/invoices` | Generate treatment estimate / invoice. |
| `POST` | `/admin/invoices/:id/payments` | Record payment against invoice. |
| `GET` | `/admin/reports/operations` | Operational analytics (appointments by status, revenue, dentist load, recall reminders). |
| `GET` | `/admin/audit-logs` | View immutable clinic audit trail (`CLINIC_ADMIN`). |
