import { describe, expect, it, vi } from 'vitest';
import {
  allocateClinicCode,
  assertDentistAssignedToPatient,
  ensureDentistSlotAvailable,
} from './clinical-rules.service';
import { prisma } from '../lib/prisma';

describe('Clinical & Scheduling Engine Unit Tests', () => {
  it('prevents double-booking for overlapping confirmed dentist slots', async () => {
    const fakeTx = {
      dentistLeave: { findFirst: vi.fn().mockResolvedValue(null) },
      appointment: {
        findFirst: vi.fn().mockResolvedValue({ id: 'appt-existing', status: 'CONFIRMED' }),
      },
    } as never;

    await expect(
      ensureDentistSlotAvailable(fakeTx, {
        clinicId: 'clinic-1',
        dentistId: 'dent-1',
        scheduledStart: new Date('2026-12-07T10:00:00Z'),
        scheduledEnd: new Date('2026-12-07T10:30:00Z'),
      })
    ).rejects.toMatchObject({ status: 409, code: 'DOUBLE_BOOKING_CONFLICT' });
  });

  it('rejects scheduling when dentist is on approved leave', async () => {
    const fakeTx = {
      dentistLeave: {
        findFirst: vi.fn().mockResolvedValue({ id: 'leave-1', reason: 'Dental Conference' }),
      },
      appointment: { findFirst: vi.fn() },
    } as never;

    await expect(
      ensureDentistSlotAvailable(fakeTx, {
        clinicId: 'clinic-1',
        dentistId: 'dent-1',
        scheduledStart: new Date('2026-12-09T10:00:00Z'),
        scheduledEnd: new Date('2026-12-09T10:30:00Z'),
      })
    ).rejects.toMatchObject({ status: 409, code: 'DENTIST_ON_LEAVE' });
  });

  it('allows valid non-overlapping, non-leave slots', async () => {
    const fakeTx = {
      dentistLeave: { findFirst: vi.fn().mockResolvedValue(null) },
      appointment: { findFirst: vi.fn().mockResolvedValue(null) },
    } as never;

    await expect(
      ensureDentistSlotAvailable(fakeTx, {
        clinicId: 'clinic-1',
        dentistId: 'dent-1',
        scheduledStart: new Date('2026-12-07T11:00:00Z'),
        scheduledEnd: new Date('2026-12-07T11:30:00Z'),
      })
    ).resolves.toBeUndefined();
  });

  it('generates clinic-scoped Patient, Rx, and Invoice IDs', async () => {
    const fakeTx = {
      clinic: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'clinic-1',
          code: 'SMILE01',
          patientIdPrefix: 'SMILE01',
          nextPatientSeq: 12,
          nextRxSeq: 7,
          nextInvoiceSeq: 3,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
    } as never;

    await expect(allocateClinicCode(fakeTx, 'clinic-1', 'PATIENT')).resolves.toBe('SMILE01-0012');
    await expect(allocateClinicCode(fakeTx, 'clinic-1', 'RX')).resolves.toBe('RX-SMILE01-00007');
    await expect(allocateClinicCode(fakeTx, 'clinic-1', 'INVOICE')).resolves.toBe('INV-SMILE01-00003');
  });

  it('enforces primary/consulting dentist authorization per patient and tenant', async () => {
    const spy = vi.spyOn(prisma.patient, 'findFirst');

    // Primary dentist allowed
    spy.mockResolvedValueOnce({
      id: 'pat-1',
      clinicId: 'clinic-1',
      primaryDentistId: 'dent-primary',
      consultingDentists: [],
    } as never);
    const primaryRes = await assertDentistAssignedToPatient('clinic-1', 'dent-primary', 'pat-1');
    expect(primaryRes.assignmentRole).toBe('PRIMARY');

    // Authorized consulting dentist allowed
    spy.mockResolvedValueOnce({
      id: 'pat-1',
      clinicId: 'clinic-1',
      primaryDentistId: 'dent-primary',
      consultingDentists: [{ dentistId: 'dent-consult', isActive: true }],
    } as never);
    const consultRes = await assertDentistAssignedToPatient('clinic-1', 'dent-consult', 'pat-1');
    expect(consultRes.assignmentRole).toBe('CONSULTING');

    // Unassigned dentist blocked
    spy.mockResolvedValueOnce({
      id: 'pat-1',
      clinicId: 'clinic-1',
      primaryDentistId: 'dent-primary',
      consultingDentists: [],
    } as never);
    await expect(
      assertDentistAssignedToPatient('clinic-1', 'dent-other', 'pat-1')
    ).rejects.toMatchObject({ status: 403, code: 'PATIENT_NOT_ASSIGNED' });

    // Cross-tenant patient lookup returns 404
    spy.mockResolvedValueOnce(null);
    await expect(
      assertDentistAssignedToPatient('clinic-2', 'dent-primary', 'pat-1')
    ).rejects.toMatchObject({ status: 404 });

    spy.mockRestore();
  });
});
