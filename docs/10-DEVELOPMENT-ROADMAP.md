# 10. Development Roadmap

## Phase 1 — Architecture & Data Foundation
- Finalize PRD, TRD, System Architecture, Database Schema, ER Diagram, API Contract, RBAC Matrix, User Flows, UI/UX Specs.
- Bootstrap monorepo (`@dental/shared`, backend, 2 web apps, 3 Expo mobile apps).
- Author multi-tenant PostgreSQL Prisma schema + seed realistic multi-clinic demo data.

## Phase 2 — Centralized Backend API & Security Core
- Implement JWT + OTP Auth (`dev` & `firebase` providers), tenant isolation middleware, RBAC guards, and audit logging.
- Build clinic onboarding, SaaS plans, branches, staff, dentist schedules & leave engine.
- Build patient registration, clinic-scoped Patient ID generator, and primary/consulting assignment history.
- Build 7-day appointment booking engine with atomic double-booking & leave conflict locks.
- Build visit-wise consultations (Sections A–E), interactive Adult/Primary Odontogram API, multi-visit treatment plans, immutable prescriptions + amendments + printable digital Rx.
- Build media uploads, consents, specialized dental trackers (RCT/Ortho/Implant/Perio), invoicing/payments, notifications, and operational reports.
- Write automated integration tests covering business rules and security boundaries.

## Phase 3 — Web Dashboards (Doctor & Admin)
- Build `@dental/web-doctor`: Doctor KPI dashboard, assigned patient search, interactive SVG Adult/Primary Odontogram, Consultation A–E workspace, Treatment Plan builder, Prescription + Amendment + Print Rx view, Specialized Trackers, Leave manager.
- Build `@dental/web-admin`: Admin operations dashboard, Appointment confirmation desk with conflict prevention, Patient registration & dentist transfer workflows, Dentist/Slot/Leave/Branch/Staff/Billing/Reports/Audit views.

## Phase 4 — Mobile Applications (Patient, Doctor, Staff)
- Build `@dental/mobile-patient`: Clinic OTP login, onboarding, dashboard, 7-day booking with doctor leave visibility, read-only Odontogram, visit & Rx history, X-ray gallery.
- Build `@dental/mobile-doctor`: OTP login, doctor dashboard, assigned patients, interactive Odontogram, consultation logger, treatment plans, Rx issuer/amendments, leave requests.
- Build `@dental/mobile-staff`: OTP login, pending appointment confirmation queue, patient registration & dentist assignment, dentist schedule & leave viewer, billing quick-view.

## Phase 5 — Verification & Commercial Readiness
- End-to-end TypeScript compilation across all workspaces.
- Automated backend API & business-rule test suite verification.
- Production build checks for Web Dashboards and Expo config/TypeScript checks for Mobile Apps.
