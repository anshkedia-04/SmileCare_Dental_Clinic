import React, { useMemo, useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  DENTAL_MEDICINE_CATEGORIES,
  DENTAL_MEDICINE_FORMULARY,
  FREQUENCY_OPTIONS,
  type DentalMedicineTemplate,
  type MealTiming,
  type PrescriptionItemInput,
  type PrescriptionRecord,
} from '@dental/shared';

interface Props {
  visible: boolean;
  mode: 'create' | 'amend';
  patientName: string;
  patientCode: string;
  existingRx?: PrescriptionRecord | null;
  onClose: () => void;
  onSaveNew: (items: PrescriptionItemInput[], notes: string) => Promise<void>;
  onSaveAmend: (rxId: string, reason: string, items: PrescriptionItemInput[], notes: string) => Promise<void>;
}

const QUICK_REASONS = ['Dosage adjustment', 'Allergy substitution', 'Extended duration'];

function parseDays(d: string): number {
  const m = d.match(/(\d+)/);
  return m ? Math.max(1, Number(m[1])) : 3;
}

export const MobileRxEditor: React.FC<Props> = ({
  visible,
  mode,
  patientName,
  patientCode,
  existingRx,
  onClose,
  onSaveNew,
  onSaveAmend,
}) => {
  const initialItems: PrescriptionItemInput[] = useMemo(() => {
    if (mode === 'amend' && existingRx) {
      const latest =
        existingRx.amendments.length > 0
          ? existingRx.amendments[existingRx.amendments.length - 1].amendedItemsJson
          : existingRx.items;
      return latest.map((i) => ({ ...i }));
    }
    return [];
  }, [mode, existingRx, visible]);

  const [items, setItems] = useState<PrescriptionItemInput[]>(initialItems);
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState(existingRx?.notes || 'Warm saline rinse 3x daily');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  React.useEffect(() => {
    setItems(initialItems);
    setErr('');
    setReason('');
  }, [initialItems]);

  const catalog = useMemo(
    () =>
      DENTAL_MEDICINE_FORMULARY.filter(
        (m) =>
          (category === 'All' || m.category === category) &&
          (!search.trim() || m.medicineName.toLowerCase().includes(search.toLowerCase()))
      ),
    [category, search]
  );

  const selectedNames = new Set(items.map((i) => i.medicineName.toLowerCase()));

  const addMed = (med: DentalMedicineTemplate) => {
    if (selectedNames.has(med.medicineName.toLowerCase())) {
      setItems((prev) =>
        prev.map((it) =>
          it.medicineName.toLowerCase() === med.medicineName.toLowerCase()
            ? { ...it, duration: `${parseDays(it.duration) + 1} Days` }
            : it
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

  const stepDays = (idx: number, delta: number) => {
    const next = parseDays(items[idx].duration) + delta;
    if (next < 1) {
      setItems((prev) => prev.filter((_, i) => i !== idx));
      return;
    }
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, duration: `${next} Days` } : it)));
  };

  const updateItem = (idx: number, patch: Partial<PrescriptionItemInput>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              {mode === 'create' ? 'Interactive Rx Builder' : `Edit & Amend ${existingRx?.prescriptionNumber}`}
            </Text>
            <Text style={styles.sub}>
              {patientName} ({patientCode})
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={{ fontWeight: '700', color: '#111827' }}>Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ padding: 14, gap: 12 }}>
          {err ? <Text style={styles.err}>{err}</Text> : null}

          <TextInput
            style={styles.input}
            placeholder="Search dental formulary..."
            value={search}
            onChangeText={setSearch}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {DENTAL_MEDICINE_CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.pill, category === cat && styles.pillDark]}
                >
                  <Text style={[styles.pillText, category === cat && { color: '#fff' }]}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <Text style={styles.secLabel}>TAP MEDICINES TO ADD TO RX</Text>
          <View style={{ gap: 8 }}>
            {catalog.map((med) => {
              const added = selectedNames.has(med.medicineName.toLowerCase());
              return (
                <TouchableOpacity
                  key={med.id}
                  onPress={() => addMed(med)}
                  style={[styles.medCard, added && styles.medCardSel]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={styles.bold}>{med.medicineName}</Text>
                    <Text style={{ fontWeight: '700', fontSize: 12, color: added ? '#0f766e' : '#6b7280' }}>
                      {added ? 'Added (+1d)' : '+ Add'}
                    </Text>
                  </View>
                  <Text style={styles.sub}>
                    {med.defaultDosage} • {med.defaultFrequency} • {med.defaultDurationDays} Days
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.secLabel}>LIVE PRESCRIPTION PAD ({items.length})</Text>
          {items.map((item, idx) => (
            <View key={`${item.medicineName}-${idx}`} style={styles.rxItem}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.bold}>
                  {idx + 1}. {item.medicineName}
                </Text>
                <View style={styles.stepper}>
                  <TouchableOpacity onPress={() => stepDays(idx, -1)} style={styles.stepBtn}>
                    <Text style={styles.stepBtnTxt}>-</Text>
                  </TouchableOpacity>
                  <Text style={{ fontWeight: '700', fontSize: 12 }}>{item.duration}</Text>
                  <TouchableOpacity onPress={() => stepDays(idx, 1)} style={styles.stepBtn}>
                    <Text style={styles.stepBtnTxt}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                {FREQUENCY_OPTIONS.map((f) => (
                  <TouchableOpacity
                    key={f}
                    onPress={() => updateItem(idx, { frequency: f })}
                    style={[styles.miniPill, item.frequency === f && styles.pillDark]}
                  >
                    <Text style={[styles.miniText, item.frequency === f && { color: '#fff' }]}>{f}</Text>
                  </TouchableOpacity>
                ))}
                {(['AFTER_FOOD', 'BEFORE_FOOD'] as MealTiming[]).map((mt) => (
                  <TouchableOpacity
                    key={mt}
                    onPress={() => updateItem(idx, { mealTiming: mt })}
                    style={[styles.miniPill, item.mealTiming === mt && styles.pillDark]}
                  >
                    <Text style={[styles.miniText, item.mealTiming === mt && { color: '#fff' }]}>
                      {mt.replace('_', ' ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}

          <TextInput
            style={styles.input}
            placeholder="Clinical Rx notes..."
            value={notes}
            onChangeText={setNotes}
          />

          {mode === 'amend' && (
            <View style={styles.amendBox}>
              <Text style={{ fontWeight: '700', fontSize: 12, color: '#92400e', marginBottom: 6 }}>
                AUDIT REASON (ORIGINAL V1 PRESERVED)
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {QUICK_REASONS.map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setReason(r)}
                    style={[styles.miniPill, reason === r && styles.pillDark]}
                  >
                    <Text style={[styles.miniText, reason === r && { color: '#fff' }]}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={[styles.input, { marginBottom: 0 }]}
                placeholder="Reason for amendment..."
                value={reason}
                onChangeText={setReason}
              />
            </View>
          )}

          <TouchableOpacity
            style={styles.submitBtn}
            disabled={saving}
            onPress={async () => {
              setErr('');
              if (!items.length) {
                setErr('Add at least one medicine first.');
                return;
              }
              if (mode === 'amend' && !reason.trim()) {
                setErr('Please enter an amendment reason.');
                return;
              }
              setSaving(true);
              try {
                if (mode === 'create') {
                  await onSaveNew(items, notes);
                } else if (existingRx) {
                  await onSaveAmend(existingRx.id, reason.trim(), items, notes);
                }
                onClose();
              } catch (e) {
                setErr((e as Error).message);
              } finally {
                setSaving(false);
              }
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>
              {saving
                ? 'Saving...'
                : mode === 'create'
                  ? 'Issue Digital Prescription'
                  : `Commit Amendment (v${(existingRx?.version ?? 1) + 1})`}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f6f8' },
  header: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e5e7eb', flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 17, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 12, color: '#6b7280' },
  bold: { fontWeight: '700', fontSize: 14, color: '#111827' },
  closeBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#f3f4f6' },
  secLabel: { fontSize: 11, fontWeight: '800', color: '#6b7280', letterSpacing: 0.6 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, padding: 10 },
  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db' },
  pillDark: { backgroundColor: '#111827', borderColor: '#111827' },
  pillText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  medCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1.5, borderColor: '#e5e7eb' },
  medCardSel: { borderColor: '#111827', backgroundColor: '#f0fdfa' },
  rxItem: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f3f4f6', borderRadius: 999, paddingHorizontal: 6, paddingVertical: 3 },
  stepBtn: { width: 22, height: 22, borderRadius: 999, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  stepBtnTxt: { color: '#fff', fontWeight: '800', fontSize: 13 },
  miniPill: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 999, backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb' },
  miniText: { fontSize: 11, fontWeight: '700', color: '#374151' },
  amendBox: { backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fde68a', borderRadius: 12, padding: 12 },
  submitBtn: { backgroundColor: '#10b981', borderRadius: 12, padding: 14, alignItems: 'center', marginBottom: 20 },
  err: { color: '#dc2626', fontWeight: '700' },
});
