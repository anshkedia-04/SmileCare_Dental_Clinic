import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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

interface Props {
  entries: ToothChartEntry[];
  readOnly?: boolean;
  onSelectCondition?: (toothNumber: string, dentitionType: DentitionType, condition: ToothCondition) => void;
}

export const MobileOdontogram: React.FC<Props> = ({ entries, readOnly = true, onSelectCondition }) => {
  const [dentition, setDentition] = useState<DentitionType>('ADULT');
  const [selected, setSelected] = useState<ToothDescriptor | null>(null);
  const map = new Map(entries.map((e) => [e.toothNumber, e]));

  const upper = dentition === 'ADULT' ? ADULT_UPPER_TEETH : PRIMARY_UPPER_TEETH;
  const lower = dentition === 'ADULT' ? ADULT_LOWER_TEETH : PRIMARY_LOWER_TEETH;

  const renderRow = (title: string, teeth: ToothDescriptor[]) => (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.archTitle}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          {teeth.map((t) => {
            const entry = map.get(t.number);
            const meta = TOOTH_CONDITIONS[entry?.condition ?? 'HEALTHY'];
            const isSel = selected?.number === t.number;
            return (
              <TouchableOpacity
                key={t.number}
                onPress={() => setSelected(t)}
                style={[
                  styles.tooth,
                  { backgroundColor: meta.bgTint, borderColor: isSel ? '#0f172a' : meta.color },
                ]}
              >
                <Text style={styles.toothNum}>{t.number}</Text>
                <Text style={[styles.toothCode, { color: meta.color }]}>{meta.shortLabel}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.box}>
      <View style={styles.toggleRow}>
        {(['ADULT', 'PRIMARY'] as DentitionType[]).map((mode) => (
          <TouchableOpacity
            key={mode}
            onPress={() => setDentition(mode)}
            style={[styles.pill, dentition === mode && styles.pillActive]}
          >
            <Text style={[styles.pillText, dentition === mode && { color: '#fff' }]}>
              {mode === 'ADULT' ? 'Adult (32)' : 'Primary (20)'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {renderRow('Upper Arch', upper)}
      {renderRow('Lower Arch', lower)}

      {selected && (
        <View style={styles.detailCard}>
          <Text style={styles.detailTitle}>
            Tooth #{selected.number} — {selected.name}
          </Text>
          <Text style={styles.detailSub}>
            Condition: {TOOTH_CONDITIONS[map.get(selected.number)?.condition ?? 'HEALTHY'].label}
          </Text>
          {map.get(selected.number)?.notes ? (
            <Text style={styles.detailNotes}>{map.get(selected.number)?.notes}</Text>
          ) : null}

          {!readOnly && onSelectCondition && (
            <View style={styles.condGrid}>
              {TOOTH_CONDITION_LIST.map((c) => (
                <TouchableOpacity
                  key={c.code}
                  style={[styles.condBtn, { backgroundColor: c.bgTint, borderColor: c.color }]}
                  onPress={() => onSelectCondition(selected.number, dentition, c.code)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: c.color }}>{c.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: '#cbd5e1' },
  pillActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  pillText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  archTitle: { fontSize: 11, fontWeight: '700', color: '#64748b', marginBottom: 6 },
  row: { flexDirection: 'row', gap: 6 },
  tooth: { width: 46, height: 54, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  toothNum: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
  toothCode: { fontSize: 10, fontWeight: '700' },
  detailCard: { marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  detailTitle: { fontWeight: '700', fontSize: 14, color: '#0f172a' },
  detailSub: { fontSize: 12, color: '#0f766e', marginTop: 2, fontWeight: '600' },
  detailNotes: { fontSize: 12, color: '#475569', marginTop: 4 },
  condGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  condBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, borderWidth: 1 },
});
