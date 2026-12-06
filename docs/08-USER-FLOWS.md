# 08. Patient and Dentist User Flows

## 1. Patient Onboarding & 7-Day Appointment Booking Flow
```mermaid
flowchart LR
    A["Select Clinic\n(e.g. SMILE01)"] --> B["Enter Mobile Number\n& Request OTP"]
    B --> C["Verify OTP"]
    C -->|First Visit| D["Complete Profile\n(Name, DOB, Gender, Address)"]
    C -->|Returning| E["Patient Dashboard"]
    D --> E
    E --> F["Tap Book Appointment"]
    F --> G["Select Branch & Date\n(Today to +7 Days Only)"]
    G --> H["View Available Dentists,\nSlots & Leave Schedules"]
    H --> I["Submit Request\nStatus: PENDING_CONFIRMATION"]
    I --> J["Admin Calls Patient\n& Confirms Exact Time"]
    J -->|Overlap & Leave Checked| K["Status: CONFIRMED\nPush + In-App Notification"]
```

## 2. Dentist Clinical Consultation, Odontogram & Prescription Amendment Flow
```mermaid
flowchart TD
    D1["Doctor Login via OTP"] --> D2["Doctor Dashboard\n(Today's Appts & Assigned Patients)"]
    D2 --> D3["Select Assigned Patient\n(Primary or Consulting)"]
    D3 --> D4["Review Odontogram, History,\nX-Rays & Past Prescriptions"]
    D4 --> D5["Start Consultation"]
    D5 --> D6["A. General Exam & Medical Alerts\nB. Dental Exam & Gum/Hygiene"]
    D6 --> D7["Update Tooth Conditions\non Adult/Primary Odontogram"]
    D7 --> D8["C. Record Procedures or\nCreate Multi-Visit Treatment Plan"]
    D8 --> D9["D. Issue Digital Prescription\n(Immutable v1)"]
    D9 --> D10["E. Set Follow-Up Date &\nPatient Instructions"]
    D9 -->|Correction Needed Later| D11["Append Prescription Amendment\n(v2 Snapshot + Reason + AuditLog)"]
```

## 3. Administrative Staff Registration & Appointment Confirmation Flow
```mermaid
flowchart LR
    S1["Staff/Admin Login"] --> S2["Patient Registration\nAuto-Generate Clinic Patient ID"]
    S2 --> S3["Assign Primary Dentist\n(+ Optional Consulting Dentists)"]
    S1 --> S4["Pending Appointment Queue"]
    S4 --> S5["Call Patient to Agree Exact Slot"]
    S5 --> S6["Confirm Appointment\n(DB Transaction Prevents Double Booking)"]
    S6 --> S7["Mark Completed / No-Show\n& Generate Invoice"]
```
