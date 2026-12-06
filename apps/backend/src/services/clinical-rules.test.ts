import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { signAccessToken } from '../lib/jwt';
import { validateSevenDayAdvanceWindow } from '../services/clinical-rules.service';

describe('Dental Clinic SaaS Business Rules & Security Guards', () => {
  it('allows patient appointment requests from today up to 7 days in advance', () => {
    const now = new Date('2026-12-06T10:00:00.000Z');
    const today = new Date('2026-12-06T15:00:00.000Z');
    const day7 = new Date('2026-12-13T18:00:00.000Z');

    expect(() => validateSevenDayAdvanceWindow(today, now)).not.toThrow();
    expect(() => validateSevenDayAdvanceWindow(day7, now)).not.toThrow();
  });

  it('rejects patient appointment requests in the past or beyond 7 days', () => {
    const now = new Date('2026-12-06T10:00:00.000Z');
    const yesterday = new Date('2026-12-05T10:00:00.000Z');
    const day8 = new Date('2026-12-14T10:00:00.000Z');

    expect(() => validateSevenDayAdvanceWindow(yesterday, now)).toThrow(/past/i);
    expect(() => validateSevenDayAdvanceWindow(day8, now)).toThrow(/7 days/i);
  });

  it('blocks unauthenticated access to protected portals', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/patient/dashboard');
    expect(res.status).toBe(401);
  });

  it('enforces strict RBAC between Patient, Doctor, and Admin endpoints', async () => {
    const app = createApp();
    const patientToken = signAccessToken({
      sub: 'user-p1',
      clinicId: 'clinic-1',
      clinicCode: 'SMILE01',
      role: 'PATIENT',
      patientId: 'pat-1',
    });
    const doctorToken = signAccessToken({
      sub: 'user-d1',
      clinicId: 'clinic-1',
      clinicCode: 'SMILE01',
      role: 'DENTIST',
      dentistId: 'dent-1',
    });

    const pToAdmin = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(pToAdmin.status).toBe(403);

    const pToDoctor = await request(app)
      .get('/api/v1/doctor/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(pToDoctor.status).toBe(403);

    const dToAdmin = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(dToAdmin.status).toBe(403);
  });

  it('exposes /api/v1/health endpoint', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
