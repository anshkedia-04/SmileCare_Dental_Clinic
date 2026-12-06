# 03. System Architecture
## Dental Clinic Management System

### 1. High-Level Platform Architecture
```mermaid
flowchart TB
    subgraph Clients["Client Applications (5 Purpose-Built Apps)"]
        PM["Patient Mobile App\n(React Native + Expo)"]
        DM["Doctor Mobile App\n(React Native + Expo)"]
        SM["Admin Staff Mobile App\n(React Native + Expo)"]
        DW["Doctor Web Dashboard\n(React + Vite + TS)"]
        AW["Admin Web Dashboard\n(React + Vite + TS)"]
    end

    subgraph Shared["Shared Monorepo Package"]
        SDK["@dental/shared\nTypes, FDI Chart Constants, API Client"]
    end

    Clients --> SDK
    SDK -->|HTTPS REST + JWT| GW

    subgraph Backend["Centralized Backend (Node.js + Express + TS)"]
        GW["API Gateway Layer\nCORS, Helmet, Rate Limit, Request ID"]
        AUTH["Auth & Tenant Middleware\nJWT Verify, clinicId Isolation, RBAC"]
        ROUTES["Domain Routers\nAuth, SaaS, Admin, Doctor, Patient, Media, Billing"]
        SERVICES["Domain Services\nBooking Engine, Odontogram, Rx Versioning, Audit"]
        ADAPTERS["Pluggable Infrastructure Adapters\nOTP (Firebase/Dev) | Storage (S3/Local) | Push (FCM+APNs/InApp)"]
        GW --> AUTH --> ROUTES --> SERVICES --> ADAPTERS
    end

    subgraph Data["Persistence & External Services"]
        PG[("PostgreSQL 16\nPrisma ORM\nTenant-Scoped Schema")]
        STORE[("Cloud Object Storage\nS3 / Local Uploads\nX-Rays, Photos, Consents")]
        EXT["Firebase OTP & FCM / APNs"]
    end

    SERVICES --> PG
    ADAPTERS --> STORE
    ADAPTERS --> EXT
```

### 2. Monorepo & Module Boundaries
- `packages/shared`: Zero-dependency TypeScript domain contracts, FDI adult/primary tooth definitions, dental condition enums/colors, API client wrapper (`DentalApiClient`) used uniformly across web and mobile.
- `apps/backend`:
  - `src/config`: Typed environment validation (`zod`).
  - `src/middleware`: `authenticate`, `requireRoles`, `requireClinicContext`, `errorHandler`, `requestLogger`.
  - `src/providers`: `otpProvider`, `storageProvider`, `notificationProvider` interfaces + implementations.
  - `src/modules`:
    - `auth`: Clinic discovery, OTP request/verify, token refresh, device push token registration.
    - `clinics`: SaaS clinic onboarding, subscription plans, branches, staff accounts.
    - `patients`: Registration, clinic-scoped Patient ID sequence, profile completion, dentist assignment & transfer history.
    - `appointments`: Availability calculation (working hours minus leaves minus confirmed slots), 7-day request validation, admin confirmation with double-booking lock, status transitions.
    - `clinical`: Visits/Consultations (Sections A–E), Interactive Odontogram (Adult & Primary tooth records), Multi-visit Treatment Plans & sessions, Specialized trackers (RCT, Ortho, Implant, Perio).
    - `prescriptions`: Immutable prescriptions, digital Rx rendering, amendment history & audit trail.
    - `media`: Dental X-rays, intraoral before/after photos, reports, digital consent forms.
    - `billing`: Treatment cost estimates, invoices, payments, recall reminders, operational reports.
- `apps/web-admin` & `apps/web-doctor`: Independent Vite SPAs with responsive sidebar/drawer layouts, print-ready digital prescriptions, interactive SVG Odontogram, and real-time operational tables.
- `apps/mobile-patient`, `apps/mobile-doctor`, `apps/mobile-staff`: Independent Expo React Native apps with role-tailored bottom-tab navigation, touch-friendly SVG/grid Odontogram, OTP sign-in, and appointment workflows.

### 3. Request Lifecycle & Tenant Isolation Flow
```mermaid
sequenceDiagram
    participant C as Client App
    participant M as Auth & Tenant Middleware
    participant S as Domain Service
    participant DB as PostgreSQL (Prisma)

    C->>M: Request + Authorization: Bearer JWT
    M->>M: Verify JWT signature & expiry
    M->>M: Extract { userId, clinicId, role, dentistId/patientId }
    M->>S: Forward validated req.auth
    S->>DB: Query WHERE clinicId = req.auth.clinicId AND ...
    alt Role = DENTIST accessing patient
        S->>DB: Verify Patient.primaryDentistId == dentistId OR PatientConsultingDentist exists
    end
    DB-->>S: Tenant-scoped records
    S->>DB: Write AuditLog for sensitive mutations
    S-->>C: JSON Response
```
