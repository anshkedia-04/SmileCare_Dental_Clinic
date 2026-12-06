import React from 'react';
import type { PrescriptionRecord } from '@dental/shared';
import { Download, Printer, X } from 'lucide-react';

export interface PrintableRxData extends PrescriptionRecord {
  patientName: string;
  patientCode: string;
  patientAge?: number | null;
  patientGender?: string | null;
  dentistRegistrationNo?: string;
  dentistSpecialties?: string[];
}

interface Props {
  rx: PrintableRxData;
  clinicName: string;
  clinicAddress?: string;
  clinicPhone?: string;
  onClose: () => void;
}

export const PrintableRxModal: React.FC<Props> = ({
  rx,
  clinicName,
  clinicAddress,
  clinicPhone,
  onClose,
}) => {
  const activeItems =
    rx.amendments.length > 0 ? rx.amendments[rx.amendments.length - 1].amendedItemsJson : rx.items;

  const openPrintWindow = () => {
    const win = window.open('', '_blank', 'width=780,height=720');
    if (!win) return;
    win.document.write(`
      <html><head><title>${rx.prescriptionNumber}</title>
      <style>
        body{font-family:Inter,sans-serif;padding:36px;color:#0f172a}
        .banner{background:#0d6e70;color:#fff;text-align:center;padding:8px;font-weight:800;font-size:18px;border-radius:6px;margin:14px 0}
        table{width:100%;border-collapse:collapse;margin-top:14px}
        th,td{border:1px solid #cbd5e1;padding:9px;text-align:left;font-size:14px}
        th{background:#f1f5f9}
      </style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div><strong style="font-size:22px;color:#0d6e70">SmileCare Dental Clinic</strong><div style="font-size:13px;color:#475569">${clinicName}</div></div>
        <div style="text-align:right;font-size:12px;color:#475569">${clinicAddress || ''}<br/>Ph: ${clinicPhone || ''}</div>
      </div>
      <div class="banner">Prescription (${rx.prescriptionNumber} • v${rx.version})</div>
      <p><strong>Patient:</strong> ${rx.patientName} (${rx.patientCode}) &nbsp;|&nbsp; <strong>Age/Gender:</strong> ${rx.patientAge ?? '--'} / ${rx.patientGender ?? '--'} &nbsp;|&nbsp; <strong>Date:</strong> ${new Date(rx.issuedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
      <h2 style="font-family:serif;margin:12px 0 4px">℞</h2>
      <table>
        <thead><tr><th>Sr.</th><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr></thead>
        <tbody>
          ${activeItems.map((m, i) => `<tr><td>${i + 1}.</td><td><strong>${m.medicineName}</strong></td><td>${m.dosage}</td><td>${m.frequency} (${m.mealTiming.replace('_', ' ')})</td><td>${m.duration}</td></tr>`).join('')}
        </tbody>
      </table>
      <p style="margin-top:16px"><strong>Instructions:</strong> ${rx.notes || 'Take prescribed medicines on time and maintain oral hygiene.'}</p>
      <div style="margin-top:42px;text-align:right"><strong>Dr. ${rx.dentistName}</strong><br/><small>${rx.dentistSpecialties?.join(', ') || 'Dental Surgeon'}</small></div>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card" style={{ width: '100%', maxWidth: 640, maxHeight: '92vh', overflowY: 'auto', padding: 26 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="36" height="32" viewBox="0 0 80 72" fill="none">
              <path d="M23 14C14 14 10 22 10 31C10 42 15 51 18 59C20 64 23 66 26 66C29.5 66 31.5 59 34.5 53C36.5 49 43.5 49 45.5 53C48.5 59 50.5 66 54 66C57 66 60 64 62 59C65 51 70 42 70 31C70 22 66 14 57 14C50 14 45 18 40 18C35 18 30 14 23 14Z" stroke="#0d6e70" strokeWidth="5" />
            </svg>
            <div>
              <div style={{ fontWeight: 900, fontSize: '1.15rem', color: '#0f2933' }}>
                Smile<span style={{ color: '#0e8f8d' }}>Care</span> Dental Clinic
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{clinicName}</div>
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.75rem', color: '#475569' }}>
            <div>{clinicAddress || ''}</div>
            <div>{clinicPhone || ''}</div>
          </div>
        </div>

        <div style={{ background: '#0d6e70', color: '#ffffff', textAlign: 'center', padding: '8px 12px', borderRadius: 8, fontWeight: 800, fontSize: '1rem', marginBottom: 14 }}>
          Prescription • {rx.prescriptionNumber} (v{rx.version})
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.84rem', marginBottom: 12 }}>
          <div><strong>Patient Name:</strong> {rx.patientName}</div>
          <div><strong>Age / Gender:</strong> {rx.patientAge ?? '--'} / {rx.patientGender ?? '--'}</div>
          <div><strong>Patient ID:</strong> {rx.patientCode}</div>
          <div><strong>Date:</strong> {new Date(rx.issuedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
        </div>

        <div style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: 'serif', color: '#0f2933', margin: '6px 0' }}>
          ℞
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Sr.</th>
                <th>Medicine</th>
                <th>Dosage</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {activeItems.map((m, idx) => (
                <tr key={idx}>
                  <td>{idx + 1}.</td>
                  <td><strong>{m.medicineName}</strong></td>
                  <td>{m.dosage} • {m.frequency} ({m.mealTiming.replace('_', ' ')})</td>
                  <td>{m.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 14, fontSize: '0.84rem', color: '#334155' }}>
          <strong>Instructions:</strong>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            <li>{rx.notes || 'Take prescribed medicines on time.'}</li>
            <li>Maintain proper oral hygiene and avoid sticky/hard food on treated teeth.</li>
          </ul>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 22, paddingTop: 14, borderTop: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="doc-btn-teal" onClick={openPrintWindow}>
              <Printer size={15} /> Print Prescription
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={openPrintWindow}>
              <Download size={15} /> Download PDF
            </button>
          </div>
          <div style={{ textAlign: 'right' }}>
            <strong style={{ color: '#0f2933' }}>Dr. {rx.dentistName}</strong>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
              {rx.dentistSpecialties?.join(', ') || 'Dental Surgeon'} {rx.dentistRegistrationNo ? `• ${rx.dentistRegistrationNo}` : ''}
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'right', marginTop: 12 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>
      </div>
    </div>
  );
};
