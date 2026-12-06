# Dental Clinic Management System (Multi-Tenant SaaS)

A commercial, multi-tenant Dental Clinic Management System designed exclusively for dental clinics, dental hospitals, and independent dental practitioners.

## Repository Structure
- `docs/` — All 10 pre-development deliverables (PRD, TRD, System Architecture, Database Schema, ER Diagram, API Documentation, Role Permission Matrix, User Flows, UI/UX Design, Development Roadmap).
- `packages/shared/` — Shared TypeScript contracts, FDI Adult (32) & Primary (20) Odontogram metadata, and `DentalApiClient`.
- `apps/backend/` — Centralized Node.js + Express + TypeScript + Prisma ORM + PostgreSQL REST API (`http://localhost:4500`).
- `apps/web-doctor/` — Doctor Web Dashboard (`http://localhost:5173`).
- `apps/web-admin/` — Administrative Web Dashboard & SaaS Clinic Onboarding (`http://localhost:5174`).
- `apps/mobile-patient/` — Patient Mobile App (React Native + Expo + TypeScript).
- `apps/mobile-doctor/` — Doctor Mobile App (React Native + Expo + TypeScript).
- `apps/mobile-staff/` — Administrative Staff Mobile App (React Native + Expo + TypeScript).

## Exact Steps to Run the Application

### Quickest Way — Launch All 3 Portals + Backend + PostgreSQL Together
From the repository root (`d:\ANSH\DEMO MOBILE APPS\DENTAL CLINIC APP`):
```bash
npm run start:all
```
This launches PostgreSQL (`5432`), Backend API (`4500`), **Patient Portal (`http://localhost:8082`)**, **Doctor Portal (`http://localhost:5173`)**, and **Admin Portal (`http://localhost:5174`)** together with live cross-portal sync.

### Or Run Each Service Individually
Run each service in its own terminal from the repository root (`d:\ANSH\DEMO MOBILE APPS\DENTAL CLINIC APP`):

### 1. Start PostgreSQL (choose either option)
- **Option A — Local Embedded PostgreSQL (no Docker required):**
  ```bash
  npm run dev:postgres
  ```
- **Option B — Docker PostgreSQL:**
  ```bash
  docker compose up -d
  ```

### 2. Push Schema & Seed Demo Data (first-time or fresh reset)
```bash
npm --workspace=@dental/backend run prisma:push
npm run prisma:seed
```

### 3. Start Backend API (`http://localhost:4500`)
```bash
npm run dev:backend
```

### 4. Start Web Dashboards
- **Doctor Web Dashboard** (`http://localhost:5173`):
  ```bash
  npm run dev:web-doctor
  ```
- **Administrative Web Dashboard** (`http://localhost:5174`):
  ```bash
  npm run dev:web-admin
  ```

### 5. Start Expo Mobile Apps (Android / iOS / Web)
Run whichever mobile app you want to test (or pass `--port 8082` / `8083` if running multiple simultaneously):
- **Doctor Mobile App:**
  ```bash
  npm run dev:mobile-doctor
  ```
- **Patient Mobile App:**
  ```bash
  npm run dev:mobile-patient
  ```
- **Staff Mobile App:**
  ```bash
  npm run dev:mobile-staff
  ```
In the Expo CLI prompt: press `w` to open in your web browser, `a` for Android emulator, or scan the QR code with **Expo Go** on your phone (on the same Wi-Fi, the app automatically uses your PC's LAN IP on port `4500`).

## Demo Credentials (`SMILE01` — SmileCraft Dental Hospital)
- **Clinic Admin**: Mobile `+919000000001` | OTP `123456`
- **Reception Staff**: Mobile `+919000000002` | OTP `123456`
- **Dr. Arjun Deshmukh (Dentist)**: Mobile `+919000000010` | OTP `123456`
- **Dr. Priya Menon (Dentist)**: Mobile `+919000000011` | OTP `123456`
- **Aarav Sharma (Patient)**: Mobile `+919000000100` | OTP `123456`
