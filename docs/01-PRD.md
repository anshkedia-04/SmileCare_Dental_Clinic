# 01. Product Requirements Document (PRD)
## Dental Clinic Management System (Multi-Tenant SaaS)

### 1. Executive Summary
The **Dental Clinic Management System (DCMS)** is a multi-tenant, commercial SaaS platform engineered exclusively for independent dental practitioners, multi-specialty dental clinics, and multi-branch dental hospitals. It unifies clinical workflows (odontogram charting, multi-visit treatment planning, immutable prescriptions with amendment auditing, dental imaging) with administrative operations (patient registration, 7-day advance appointment requests with admin confirmation, dentist scheduling/leave management, billing/invoicing) across five purpose-built client applications backed by a single centralized API and PostgreSQL database.

### 2. Target Personas & Applications
| Persona | Applications | Primary Goals |
| :--- | :--- | :--- |
| **Patient** | Patient Mobile App (iOS & Android) | Authenticate per clinic via Mobile + OTP, view dental chart & visit history, track multi-visit treatment plans, view/download prescriptions & X-rays, request appointments up to 7 days ahead. |
| **Dentist** | Doctor Mobile App & Doctor Web Dashboard | Manage assigned & authorized consulting patients, record General & Dental Exams, chart tooth-specific conditions (Adult & Primary FDI), manage multi-visit treatment plans, issue immutable digital prescriptions & amendments, manage leave/availability. |
| **Administrative / Reception Staff** | Staff Mobile App & Admin Web Dashboard | Register/search patients, generate clinic-scoped Patient IDs, assign/transfer primary & consulting dentists, verify/confirm appointment requests with double-booking prevention, configure clinic branches, dentist working hours, slots, billing, and operational reports. |
| **Clinic Owner / SaaS Tenant Admin** | Admin Web Dashboard | Onboard clinic tenant, manage SaaS monthly/yearly subscription plan, configure branches, staff, and clinic-wide policies. |

### 3. Core Business Rules & Constraints
1. **Strict Multi-Tenant Isolation**: Every clinic operates as an isolated tenant (`clinicId`). Patient accounts are separate per clinic (`(clinicId, mobileNumber)` uniqueness) with a unique clinic-scoped Patient ID (e.g., `CLN-0001`).
2. **Dentist Assignment Governance**:
   - Each patient has **one** Primary Assigned Dentist (`primaryDentistId`).
   - Multiple **Consulting Dentists** may be authorized per patient (`PatientConsultingDentist`).
   - Dentists can view and treat only patients assigned to them as primary or authorized consulting dentist.
   - All primary dentist transfers are logged in `DentistAssignmentHistory`.
3. **Appointment Booking Workflow**:
   - Patients can request appointments **up to 7 calendar days in advance** (`today` through `today + 7 days`).
   - Patients view branch doctors, working hours, and leave schedules, and pick a preferred date & time window.
   - Appointments enter `PENDING_CONFIRMATION`. Administrative staff contact the patient, prevent double-bookings, and confirm exact start/end timings (`CONFIRMED`), triggering push + in-app notifications.
   - Supported statuses: `PENDING_CONFIRMATION`, `CONFIRMED`, `RESCHEDULED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`.
4. **Visit-Wise Clinical Records & Odontogram**:
   - Every clinical encounter is recorded visit-wise (`DentalVisit` / `Consultation`) containing General Examination, Dental Examination, Tooth-Specific Observations, Diagnosis, Procedures/Treatments, Prescriptions, and Follow-up instructions.
   - Interactive Odontogram supports **Adult (32 teeth, FDI 11–48)** and **Primary (20 teeth, FDI 51–85)** dentition with 10 standardized condition categories:
     1. `DENTAL_CARIES` (Dental Caries)
     2. `MISSING_TEETH` (Missing Teeth)
     3. `TOOTH_EXTRACTION` (Tooth Extraction)
     4. `ROOT_CANAL_TREATMENT` (Root Canal Treatment)
     5. `DENTAL_FILLING` (Dental Filling)
     6. `CROWN_AND_BRIDGE` (Crown and Bridge)
     7. `TOOTH_FRACTURE` (Tooth Fracture)
     8. `GUM_PROBLEMS` (Gum Problems)
     9. `IMPLANT` (Implant)
     10. `OTHER` (Other Dental Conditions)
   - Patients view their odontogram and history strictly **read-only**.
5. **Immutable Prescriptions with Amendments**:
   - Once issued, a `Prescription` record cannot be overwritten or deleted.
   - Corrections or dosage changes must be appended as a `PrescriptionAmendment` linked to the original prescription, recording `amendedByDentistId`, `reason`, `previousSnapshot`, `newItems`, timestamp, and an `AuditLog` entry.
6. **Multi-Branch & SaaS Billing**:
   - Clinics can operate multiple physical branches (`Branch`).
   - Clinics subscribe to monthly or yearly SaaS tiers (`SubscriptionPlan`, `ClinicSubscription`).

### 4. Phased Functional Scope (All Implemented in Core Architecture)
- **Core Clinical & Admin**: Multi-tenant onboarding, Mobile + OTP auth, RBAC, Patient Profile, Dentist & Branch Management, 7-day Appointment Requests & Double-Booking Prevention, Visit-Wise Consultations (Sections A–E), Interactive Adult/Primary Odontogram, Multi-Visit Treatment Plans (`PLANNED`, `IN_PROGRESS`, `COMPLETED`, `ON_HOLD`, `CANCELLED`), Immutable Prescriptions + Amendments + Printable/Downloadable Digital Rx.
- **Extended Commercial Dental Modules (Architected & Integrated)**:
  - Dental X-Rays & Before/After Photos (`DentalMedia`)
  - Specialized Trackers: Root Canal (`EndodonticRecord`), Orthodontics/Braces (`OrthodonticRecord`), Implants (`ImplantRecord`), Periodontal Charting (`PeriodontalExam`)
  - Treatment Cost Estimates, Digital Consent Forms (`ConsentRecord`), Invoicing & Payments (`Invoice`, `Payment`), Recall & Follow-up Reminders (`RecallReminder`).

### 5. Non-Functional Requirements
- **Security**: Tenant-scoped JWT + RBAC, hashed OTPs with expiry & retry lockout, encrypted-at-rest storage adapters, immutable clinical audit logs, TLS/HTTPS in transit.
- **Scalability**: Stateless REST API horizontally scalable behind load balancer; PostgreSQL indexed by `(clinicId, ...)`.
- **Responsiveness**: Responsive CSS across Desktop/Tablet/Mobile viewports for both Web Dashboards; native iOS/Android parity via React Native + Expo.
