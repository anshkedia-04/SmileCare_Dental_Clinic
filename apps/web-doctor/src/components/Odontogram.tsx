import React, { useState } from 'react';
import {
  ADULT_LOWER_TEETH,
  ADULT_UPPER_TEETH,
  PRIMARY_LOWER_TEETH,
  PRIMARY_UPPER_TEETH,
  TOOTH_CONDITIONS,
  TOOTH_CONDITION_LIST,
  type DentitionType,
  type ToothChartEntry,
  type ToothCondition,
  type ToothDescriptor,
} from '@dental/shared';

interface OdontogramProps {
  entries: ToothChartEntry[];
  readOnly?: boolean;
  onUpdateTooth?: (payload: {
    toothNumber: string;
    dentitionType: DentitionType;
    condition: ToothCondition;
    surfaces?: string;
    notes?: string;
  }) => Promise<void>;
}

export const Odontogram: React.FC<OdontogramProps> = ({ entries, readOnly = false, onUpdateTooth }) => {
  const [dentition, setDentition] = useState<DentitionType>('ADULT');
  const [selectedTooth, setSelectedTooth] = useState<ToothDescriptor | null>(null);
  const [condition, setCondition] = useState<ToothCondition>('DENTAL_CARIES');
  const [surfaces, setSurfaces] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const entryMap = new Map(entries.map((e) => [e.toothNumber, e]));

  const upper = dentition === 'ADULT' ? ADULT_UPPER_TEETH : PRIMARY_UPPER_TEETH;
  const lower = dentition === 'ADULT' ? ADULT_LOWER_TEETH : PRIMARY_LOWER_TEETH;

  const handleSelect = (tooth: ToothDescriptor) => {
    setSelectedTooth(tooth);
    const existing = entryMap.get(tooth.number);
    setCondition(existing?.condition ?? 'HEALTHY');
    setSurfaces(existing?.surfaces ?? '');
    setNotes(existing?.notes ?? '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTooth || !onUpdateTooth) return;
    setSaving(true);
    try {
      await onUpdateTooth({
        toothNumber: selectedTooth.number,
        dentitionType: dentition,
        condition,
        surfaces,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  const renderArch = (label: string, teeth: ToothDescriptor[]) => (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: 6 }}>
        {label}
      </div>
      <div className={`tooth-grid ${dentition === 'PRIMARY' ? 'primary-grid' : ''}`}>
        {teeth.map((tooth) => {
          const entry = entryMap.get(tooth.number);
          const meta = TOOTH_CONDITIONS[entry?.condition ?? 'HEALTHY'];
          const isSelected = selectedTooth?.number === tooth.number;
          return (
            <button
              key={tooth.number}
              type="button"
              onClick={() => handleSelect(tooth)}
              className={`tooth-btn ${isSelected ? 'selected' : ''}`}
              style={{
                background: meta.bgTint,
                borderColor: meta.color,
                color: '#0f172a',
              }}
              title={`${tooth.number} - ${tooth.name} (${meta.label})`}
            >
              <svg width="20" height="22" viewBox="0 0 24 26" aria-hidden="true">
                <path
                  d="M6 4C4 4 3 6 3 9c0 3 1.5 5 2 8 .4 2.4 1.2 5 2.5 5 1 0 1.7-2 2.5-3.5.5-1 1.5-1 2 0 .8 1.5 1.5 3.5 2.5 3.5 1.3 0 2.1-2.6 2.5-5 .5-3 2-5 2-8 0-3-1-5-3-5-2 0-3 1-4 1s-2-1-4-1Z"
                  fill={entry && entry.condition !== 'HEALTHY' ? meta.color : '#ffffff'}
                  stroke={meta.color}
                  strokeWidth="1.8"
                />
              </svg>
              <span>{tooth.number}</span>
              <span style={{ fontSize: '0.62rem', color: meta.color }}>{meta.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`tab-pill ${dentition === 'ADULT' ? 'active' : ''}`}
            onClick={() => setDentition('ADULT')}
          >
            Adult Dentition (32 Teeth)
          </button>
          <button
            type="button"
            className={`tab-pill ${dentition === 'PRIMARY' ? 'active' : ''}`}
            onClick={() => setDentition('PRIMARY')}
          >
            Primary Dentition (20 Teeth)
          </button>
        </div>
        <span className="badge">{readOnly ? 'Read-Only View' : 'Click any tooth to chart'}</span>
      </div>

      {renderArch('Upper Arch (Maxillary)', upper)}
      {renderArch('Lower Arch (Mandibular)', lower)}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {TOOTH_CONDITION_LIST.map((item) => (
          <span
            key={item.code}
            className="badge"
            style={{ background: item.bgTint, color: item.color, border: `1px solid ${item.color}` }}
          >
            {item.shortLabel}: {item.label}
          </span>
        ))}
      </div>

      {selectedTooth && (
        <div className="card" style={{ marginTop: 16, background: '#f8fafc' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>
              Tooth #{selectedTooth.number} — {selectedTooth.name}
            </strong>
            <span className="badge badge-teal">
              Current: {TOOTH_CONDITIONS[entryMap.get(selectedTooth.number)?.condition ?? 'HEALTHY'].label}
            </span>
          </div>

          {readOnly ? (
            <p style={{ margin: '8px 0 0', color: '#475569' }}>
              {entryMap.get(selectedTooth.number)?.notes || 'No clinical notes recorded for this tooth.'}
            </p>
          ) : (
            <form onSubmit={handleSave} style={{ marginTop: 12, display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <div>
                <label className="field-label">Dental Condition</label>
                <select
                  className="select"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ToothCondition)}
                >
                  {TOOTH_CONDITION_LIST.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Surfaces (e.g. M,O,D)</label>
                <input
                  className="input"
                  value={surfaces}
                  onChange={(e) => setSurfaces(e.target.value)}
                  placeholder="O / MOD / Buccal"
                />
              </div>
              <div>
                <label className="field-label">Tooth Notes</label>
                <input
                  className="input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Clinical observation..."
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Tooth State'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
