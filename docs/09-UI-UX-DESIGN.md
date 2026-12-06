# 09. UI/UX Design System & Screen Architecture

## 1. Visual Identity & Clinical Ergonomics
- **Color Palette**:
  - **Primary Medical Teal**: `#0F766E` (Trustworthy clinical authority, primary actions)
  - **Deep Navy Ink**: `#0F172A` (High-contrast typography for clinical data)
  - **Clean Clinical Surface**: `#F8FAFC` / `#FFFFFF` (High legibility in bright operatory rooms)
  - **Status Accents**: Confirmed `#10B981`, Pending `#F59E0B`, Critical/Caries `#EF4444`, RCT `#8B5CF6`, Crown/Implant `#0EA5E9`
- **Odontogram Color Coding (10 Standardized Conditions)**:
  - Healthy: `#E2E8F0`
  - Dental Caries: `#EF4444` (Red)
  - Missing Teeth: `#64748B` (Slate dashed)
  - Tooth Extraction: `#991B1B` (Dark Crimson)
  - Root Canal Treatment: `#8B5CF6` (Violet)
  - Dental Filling: `#3B82F6` (Blue)
  - Crown and Bridge: `#F59E0B` (Amber Gold)
  - Tooth Fracture: `#EC4899` (Pink)
  - Gum Problems: `#14B8A6` (Teal)
  - Implant: `#0284C7` (Sky Blue)
  - Other Conditions: `#6366F1` (Indigo)

## 2. Screen Inventory Across 5 Client Applications
### A. Patient Mobile App (`mobile-patient`)
1. **Clinic & OTP Sign-In** + **First-Time Profile Onboarding**
2. **Home Dashboard**: Next appointment card, assigned dentist, active treatment progress bar, latest Rx & follow-up alert
3. **Appointments**: 7-day calendar picker, doctor availability + leave badges, request form, status timeline
4. **Dental Chart & History**: Toggle Adult (32) / Primary (20) read-only Odontogram + visit-wise timeline + X-ray/report gallery
5. **Prescriptions & Profile**: Immutable Rx viewer with amendment badges, clinic Patient ID card

### B. Doctor Web Dashboard (`web-doctor`) & Doctor Mobile App (`mobile-doctor`)
1. **Doctor Dashboard**: KPI cards (Assigned Patients, Today's Appts, Pending Consults, Follow-ups), Today's Queue, Leave status
2. **Assigned Patients**: Search by Patient ID / Name / Mobile, Primary vs Consulting badge
3. **Patient Clinical Workspace**:
   - Interactive Odontogram (click any tooth to inspect/assign condition & surface)
   - New Consultation Wizard (Sections A–E)
   - Multi-Visit Treatment Plan Builder & Progress Tracker
   - Prescription Issuer + Amendment Drawer + Printable Digital Rx
   - Specialized Trackers (RCT, Ortho, Implant, Perio) + Media/X-Ray Upload + Consent Forms
4. **My Schedule & Leaves**: Working hours and leave request manager

### C. Admin Web Dashboard (`web-admin`) & Staff Mobile App (`mobile-staff`)
1. **Operations Dashboard**: Clinic KPIs, pending confirmation queue, revenue & appointment metrics
2. **Appointment Desk**: Filterable request queue, click-to-call logging, exact time slot confirmation modal (with conflict feedback), walk-in booking
3. **Patient Directory & Transfers**: Register patient + auto Patient ID, assign primary dentist, authorize consulting dentists, view transfer history
4. **Dentists, Branches & Billing**: Manage dentists/specialties/working hours/slots/leaves, branches, staff, invoices/payments, operational reports, audit log
