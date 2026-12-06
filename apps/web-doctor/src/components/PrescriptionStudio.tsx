import React, { useMemo, useState } from 'react';
import {
  DENTAL_MEDICINE_CATEGORIES,
  DENTAL_MEDICINE_FORMULARY,
  FREQUENCY_OPTIONS,
  type DentalMedicineTemplate,
  type MealTiming,
  type PatientProfile,
  type PrescriptionItemInput,
  type PrescriptionRecord,
} from '@dental/shared';
import { Check, FilePlus2, Minus, Plus, Search, ShieldAlert, Trash2, X } from 'lucide-react';

interface PrescriptionStudioProps {
  mode: 'create' | 'amend';
  clinicName: string;
  doctorName: string;
  patient: PatientProfile;
  existingRx?: PrescriptionRecord | null;
  onClose: () => void;
  onSaveNew: (payload: { items: PrescriptionItemInput[]; notes?: string }) => Promise<void>;
  onSaveAmendment: (payload: {
    prescriptionId: string;
    reason: string;
    items: PrescriptionItemInput[];
    notes?: string;
  }) => Promise<void>;
}

const QUICK_AMEND_REASONS = [
  'Dosage adjustment',
  'Allergy-safe substitution',
  'Extended duration',
  'Pain management update',
];

function parseDays(duration: string): number {
  const m = duration.match(/(\d+)/);
  return m ? Math.max(1, Number(m[1])) : 3;
}

export const PrescriptionStudio: React.FC<PrescriptionStudioProps> = ({
  mode,
  clinicName,
  doctorName,
  patient,
  existingRx,
  onClose,
  onSaveNew,
  onSaveAmendment,
}) => {
  const initialItems: PrescriptionItemInput[] = useMemo(() => {
    if (mode === 'amend' && existingRx) {
      const latest =
        existingRx.amendments.length > 0
          ? existingRx.amendments[existingRx.amendments.length - 1].amendedItemsJson
          : existingRx.items;
      return latest.map((i) => ({
        medicineName: i.medicineName,
        dosage: i.dosage,
        frequency: i.frequency,
        duration: i.duration,
        mealTiming: i.mealTiming,
        specialInstructions: i.specialInstructions || '',
      }));
    }
    return [];
  }, [mode, existingRx]);

  const [items, setItems] = useState<PrescriptionItemInput[]>(initialItems);
  const [notes, setNotes] = useState(existingRx?.notes || 'Warm saline rinse 3x daily');
  const [amendReason, setAmendReason] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [customMed, setCustomMed] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filteredCatalog = useMemo(() => {
    return DENTAL_MEDICINE_FORMULARY.filter((med) => {
      const catOk = category === 'All' || med.category === category;
      const searchOk =
        !search.trim() ||
        med.medicineName.toLowerCase().includes(search.toLowerCase()) ||
        med.category.toLowerCase().includes(search.toLowerCase());
      return catOk && searchOk;
    });
  }, [category, search]);

  const selectedNames = new Set(items.map((i) => i.medicineName.toLowerCase()));

  const addFromTemplate = (med: DentalMedicineTemplate) => {
    if (selectedNames.has(med.medicineName.toLowerCase())) {
      // Clicking again increments duration by 1 day just like incrementing item count!
      setItems((prev) =>
        prev.map((item) =>
          item.medicineName.toLowerCase() === med.medicineName.toLowerCase()
            ? { ...item, duration: `${parseDays(item.duration) + 1} Days` }
            : item
        )
      );
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        medicineName: med.medicineName,
        dosage: med.defaultDosage,
        frequency: med.defaultFrequency,
        duration: `${med.defaultDurationDays} Days`,
        mealTiming: med.defaultMealTiming,
        specialInstructions: med.note,
      },
    ]);
  };

  const addCustomMedicine = () => {
    if (!customMed.trim()) return;
    setItems((prev) => [
      ...prev,
      {
        medicineName: customMed.trim(),
        dosage: '500mg',
        frequency: '1-0-1',
        duration: '5 Days',
        mealTiming: 'AFTER_FOOD',
        specialInstructions: '',
      },
    ]);
    setCustomMed('');
  };

  const updateItem = (idx: number, patch: Partial<PrescriptionItemInput>) => {
    setItems((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const stepDays = (idx: number, delta: number) => {
    const current = parseDays(items[idx].duration);
    const next = current + delta;
    if (next < 1) {
      setItems((prev) => prev.filter((_, i) => i !== idx));
      return;
    }
    updateItem(idx, { duration: `${next} ${next === 1 ? 'Day' : 'Days'}` });
  };

  const handleSubmit = async () => {
    setError('');
    if (items.length === 0) {
      setError('Select at least one medicine from the formulary to issue a prescription.');
      return;
    }
    if (mode === 'amend' && !amendReason.trim()) {
      setError('Please provide an audit reason for amending this prescription.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'create') {
        await onSaveNew({ items, notes });
      } else if (existingRx) {
        await onSaveAmendment({
          prescriptionId: existingRx.id,
          reason: amendReason.trim(),
          items,
          notes,
        });
      }
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="studio-modal" onClick={(e) => e.stopPropagation()}>
        <div className="studio-header">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
              {mode === 'create'
                ? `Interactive Prescription Builder — ${patient.fullName}`
                : `Interactive Edit & Amend ${existingRx?.prescriptionNumber} (v${existingRx?.version} → v${(existingRx?.version ?? 1) + 1})`}
            </h2>
            <div style={{ fontSize: '0.82rem', color: '#6b7280' }}>
              Patient ID: <code>{patient.patientCode}</code> • Click medicines on the left to build & edit your live Digital Rx on the right
            </div>
          </div>
          <button className="btn btn-secondary btn-sm" type="button" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>

        <div className="studio-body">
          {/* LEFT PANE: Interactive Dental Formulary */}
          <div className="studio-left">
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={15} style={{ position: 'absolute', left: 11, top: 12, color: '#9ca3af' }} />
                <input
                  className="input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Search dental medicines (e.g. Amoxicillin, Ketorolac, Rinse)..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="tabs" style={{ marginBottom: 12 }}>
              {DENTAL_MEDICINE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`tab-pill ${category === cat ? 'active' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="formulary-grid">
              {filteredCatalog.map((med) => {
                const isSelected = selectedNames.has(med.medicineName.toLowerCase());
                return (
                  <button
                    key={med.id}
                    type="button"
                    onClick={() => addFromTemplate(med)}
                    className={`med-card ${isSelected ? 'selected' : ''}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                      <strong style={{ fontSize: '0.88rem', color: '#111827' }}>{med.medicineName}</strong>
                      {isSelected ? (
                        <span className="badge badge-dark"><Check size={11} /> Added</span>
                      ) : (
                        <span className="badge">+ Add</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#0f766e', fontWeight: 700 }}>
                      {med.defaultDosage} • {med.defaultFrequency} • {med.defaultDurationDays}d
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#6b7280' }}>{med.note}</div>
                  </button>
                );
              })}
            </div>

            <div className="card" style={{ marginTop: 14, padding: 12 }}>
              <label className="field-label">Add Custom / Compounded Medicine</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  placeholder="Enter custom medicine name..."
                  value={customMed}
                  onChange={(e) => setCustomMed(e.target.value)}
                />
                <button className="btn btn-dark btn-sm" type="button" onClick={addCustomMedicine}>
                  <FilePlus2 size={15} /> Add
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT PANE: Live Interactive Digital Rx Pad */}
          <div className="studio-right">
            {error && <div className="alert alert-error">{error}</div>}

            {patient.allergiesSummary && (
              <div className="alert alert-error" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={16} />
                <span><strong>Patient Allergy Alert:</strong> {patient.allergiesSummary}</span>
              </div>
            )}

            <div className="rx-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #d1d5db', paddingBottom: 10 }}>
                <div>
                  <div style={{ fontWeight: 900, fontSize: '1.05rem', background: 'linear-gradient(90deg, #0f766e, #0284c7)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                    {clinicName}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#6b7280' }}>
                    Dr. {doctorName} • Digital Rx Pad
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="badge badge-dark">
                    {mode === 'create' ? 'NEW RX (v1)' : `AMENDMENT v${(existingRx?.version ?? 1) + 1}`}
                  </span>
                  <div style={{ fontSize: '0.74rem', color: '#6b7280', marginTop: 3 }}>
                    {new Date().toLocaleDateString()}
                  </div>
                </div>
              </div>

              {items.length === 0 ? (
                <div style={{ padding: '28px 12px', textAlign: 'center', color: '#6b7280', fontSize: '0.9rem' }}>
                  Tap any dental medicine card on the left to add it to this live prescription.
                </div>
              ) : (
                items.map((item, idx) => {
                  const template = DENTAL_MEDICINE_FORMULARY.find(
                    (t) => t.medicineName.toLowerCase() === item.medicineName.toLowerCase()
                  );
                  return (
                    <div key={`${item.medicineName}-${idx}`} className="rx-pad-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: '0.92rem' }}>
                          {idx + 1}. {item.medicineName}
                        </strong>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div className="stepper">
                            <button type="button" className="stepper-btn" onClick={() => stepDays(idx, -1)} title="Decrease days">
                              <Minus size={12} />
                            </button>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, minWidth: 50, textAlign: 'center' }}>
                              {item.duration}
                            </span>
                            <button type="button" className="stepper-btn" onClick={() => stepDays(idx, 1)} title="Increase days">
                              <Plus size={12} />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            style={{ border: 'none', background: 'transparent', color: '#ef4444', cursor: 'pointer' }}
                            title="Remove medicine"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      {/* Dosage quick pills + inline edit */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <input
                          className="input"
                          style={{ width: 110, padding: '4px 8px', fontSize: '0.8rem' }}
                          value={item.dosage}
                          onChange={(e) => updateItem(idx, { dosage: e.target.value })}
                        />
                        {template?.dosageOptions.map((d) => (
                          <button
                            key={d}
                            type="button"
                            className={`mini-pill ${item.dosage === d ? 'active' : ''}`}
                            onClick={() => updateItem(idx, { dosage: d })}
                          >
                            {d}
                          </button>
                        ))}
                      </div>

                      {/* Frequency & Meal Timing segmented toggles */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {FREQUENCY_OPTIONS.map((freq) => (
                          <button
                            key={freq}
                            type="button"
                            className={`mini-pill ${item.frequency === freq ? 'active' : ''}`}
                            onClick={() => updateItem(idx, { frequency: freq })}
                          >
                            {freq}
                          </button>
                        ))}
                        <span style={{ width: 1, background: '#d1d5db', margin: '0 2px' }} />
                        {(['AFTER_FOOD', 'BEFORE_FOOD', 'WITH_FOOD'] as MealTiming[]).map((mt) => (
                          <button
                            key={mt}
                            type="button"
                            className={`mini-pill ${item.mealTiming === mt ? 'active' : ''}`}
                            onClick={() => updateItem(idx, { mealTiming: mt })}
                          >
                            {mt.replace('_', ' ')}
                          </button>
                        ))}
                      </div>

                      <input
                        className="input"
                        style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                        placeholder="Special instructions (e.g. Avoid hot food, complete full course)..."
                        value={item.specialInstructions || ''}
                        onChange={(e) => updateItem(idx, { specialInstructions: e.target.value })}
                      />
                    </div>
                  );
                })
              )}

              <div>
                <label className="field-label">Prescription Clinical Notes</label>
                <input
                  className="input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="General post-visit medication guidance..."
                />
              </div>

              {mode === 'amend' && (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: 12 }}>
                  <label className="field-label" style={{ color: '#92400e' }}>
                    Mandatory Audit Reason (Original v1 remains immutable)
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {QUICK_AMEND_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`mini-pill ${amendReason === r ? 'active' : ''}`}
                        onClick={() => setAmendReason(r)}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <input
                    className="input"
                    required
                    placeholder="Enter specific clinical reason for amendment..."
                    value={amendReason}
                    onChange={(e) => setAmendReason(e.target.value)}
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 }}>
                <span style={{ fontSize: '0.82rem', color: '#6b7280' }}>
                  <strong>{items.length}</strong> medicine(s) on Rx
                </span>
                <button
                  type="button"
                  className="btn btn-emerald"
                  disabled={submitting}
                  onClick={handleSubmit}
                >
                  {submitting
                    ? 'Saving...'
                    : mode === 'create'
                      ? 'Issue Digital Prescription'
                      : `Commit Amendment (v${(existingRx?.version ?? 1) + 1})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
