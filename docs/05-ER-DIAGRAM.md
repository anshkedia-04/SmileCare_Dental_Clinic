# 05. Entity-Relationship (ER) Diagram
## Dental Clinic Management System

```mermaid
erDiagram
    SubscriptionPlan ||--o{ ClinicSubscription : "defines"
    Clinic ||--o{ ClinicSubscription : "subscribes"
    Clinic ||--o{ Branch : "operates"
    Clinic ||--o{ User : "scopes"
    Clinic ||--o{ Patient : "isolates"
    Clinic ||--o{ DentistProfile : "employs"
    Clinic ||--o{ AuditLog : "records"

    Branch ||--o{ DentistProfile : "hosts"
    Branch ||--o{ Patient : "registers"
    Branch ||--o{ Appointment : "schedules"
    Branch ||--o{ DentalVisit : "conducts"

    User ||--o| DentistProfile : "has"
    User ||--o| Patient : "has"
    User ||--o{ Notification : "receives"
    User ||--o{ DevicePushToken : "registers"

    DentistProfile ||--o{ DentistSchedule : "works"
    DentistProfile ||--o{ DentistLeave : "takes"
    DentistProfile ||--o{ Patient : "primaryDentist"
    DentistProfile ||--o{ PatientConsultingDentist : "consults"
    Patient ||--o{ PatientConsultingDentist : "authorizes"
    Patient ||--o{ DentistAssignmentHistory : "tracks"

    Patient ||--o{ Appointment : "books"
    DentistProfile ||--o{ Appointment : "attends"
    Appointment ||--o| DentalVisit : "initiates"

    Patient ||--o{ DentalVisit : "visits"
    DentistProfile ||--o{ DentalVisit : "examines"
    DentalVisit ||--o{ VisitToothObservation : "logs"
    Patient ||--o{ PatientToothChart : "maintains"

    Patient ||--o{ TreatmentPlan : "undergoes"
    TreatmentPlan ||--o{ TreatmentSession : "contains"
    DentalVisit ||--o{ TreatmentSession : "performs"

    DentalVisit ||--o{ Prescription : "issues"
    Prescription ||--|{ PrescriptionItem : "includes"
    Prescription ||--o{ PrescriptionAmendment : "amends"

    Patient ||--o{ DentalMedia : "stores"
    Patient ||--o{ ConsentRecord : "signs"
    Patient ||--o{ Invoice : "billed"
    Invoice ||--o{ InvoiceItem : "itemizes"
    Invoice ||--o{ Payment : "settles"
    Patient ||--o{ RecallReminder : "reminded"
    Patient ||--o{ EndodonticRecord : "rct"
    Patient ||--o{ OrthodonticRecord : "ortho"
    Patient ||--o{ ImplantRecord : "implant"
    Patient ||--o{ PeriodontalExam : "perio"
```
