# 07. Role Permission Matrix (RBAC + Resource Ownership)

| Capability / Resource | `PATIENT` | `DENTIST` | `RECEPTION_STAFF` | `CLINIC_ADMIN` | `SUPER_ADMIN` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Tenant / Clinic Settings & Branches** | No | Read | Read | Full | Full |
| **SaaS Subscription Management** | No | No | No | Read / Upgrade | Full |
| **Staff & Dentist Account Creation** | No | No | Read Dentists | Full | Full |
| **Dentist Working Hours & Slot Config** | Read Availability | Read Own | Update Slots/Leaves | Full | Full |
| **Register Patient & Generate Patient ID** | Self-onboard via OTP | No | Create / Search | Create / Search | Full |
| **Assign / Transfer Primary Dentist** | No | No | Yes (Logged) | Yes (Logged) | Yes |
| **Authorize Consulting Dentists** | No | No | Yes | Yes | Yes |
| **View Patient Profile & History** | **Own Only** | **Assigned / Consulting Only** | Basic Demographics | Operational + Records | Full |
| **Request Appointment (<= 7 days ahead)** | **Own Only** | No | Book Walk-in | Book Any | Yes |
| **Confirm / Reschedule / Complete Appt** | Cancel Own | View Own Schedule | Full (Overlap Guard) | Full (Overlap Guard) | Full |
| **Create Dental Consultation (Exams A–E)** | No | **Assigned Patients Only** | No | No | Audit Read |
| **Edit Interactive Odontogram** | **Read-Only Own** | **Assigned Patients Only** | No | No | Audit Read |
| **Create / Update Multi-Visit Treatment Plan** | **Read-Only Own** | **Assigned Patients Only** | View Cost Summary | View Cost Summary | Audit Read |
| **Issue Immutable Prescription** | **Read / Download Own** | **Assigned Patients Only** | No | No | Audit Read |
| **Overwrite / Delete Prescription** | **NEVER** | **NEVER (Amend Only)** | **NEVER** | **NEVER** | **NEVER** |
| **Create Prescription Amendment** | No | **Assigned Patients Only** | No | No | No |
| **Upload X-Rays / Photos / Reports** | **Read Own** | **Assigned Patients Only** | Upload Docs | Upload Docs | Full |
| **Billing, Estimates & Payments** | **Read Own Invoices** | Create Estimates | Full Billing | Full Billing | Full |
| **View Clinic Audit Logs** | No | No | No | Read Clinic Logs | Read All |
