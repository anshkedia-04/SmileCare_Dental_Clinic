import React, { useEffect, useMemo, useState } from 'react';
import {
  NativeModules,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  DentalApiClient,
  type AppointmentRecord,
  type AuthSession,
  type DentalVisitRecord,
  type PatientProfile,
  type PrescriptionRecord,
  type ToothChartEntry,
  type TreatmentPlanRecord,
} from '@dental/shared';
import { MobileOdontogram } from './src/components/MobileOdontogram';
import { MobileRxEditor } from './src/components/MobileRxEditor';
import { SmileCareLogin } from './src/components/SmileCareLogin';

function resolveApiBase(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS !== 'web') {
    const scriptURL: string | undefined = NativeModules?.SourceCode?.scriptURL;
    const match = scriptURL?.match(/^https?:\/\/([^:/]+)/);
    if (match?.[1]) return `http://${match[1]}:4500`;
  }
  return 'http://localhost:4500';
}

const API_BASE = resolveApiBase();

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [clinicCode, setClinicCode] = useState('SMILE01');
  const [mobileNumber, setMobileNumber] = useState('+919000000010');
  const [otp, setOtp] = useState('123456');
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState('');

  const [tab, setTab] = useState<'dashboard' | 'patients' | 'chart' | 'leaves'>('dashboard');
  const [dashboard, setDashboard] = useState<{
    stats: Record<string, number>;
    todayAppointments: AppointmentRecord[];
    followUpPatients: Array<Record<string, unknown>>;
    dentist: { leaves?: Array<{ id: string; startDate: string; endDate: string; reason: string; status: string }> };
  } | null>(null);
  const [patients, setPatients] = useState<Array<PatientProfile & { assignmentRole: string }>>([]);
  const [search, setSearch] = useState('');

  const [chart, setChart] = useState<{
    patient: PatientProfile;
    odontogram: ToothChartEntry[];
    visits: DentalVisitRecord[];
    treatmentPlans: TreatmentPlanRecord[];
    prescriptions: PrescriptionRecord[];
  } | null>(null);

  const [rxModal, setRxModal] = useState<{ open: boolean; mode: 'create' | 'amend'; rx?: PrescriptionRecord | null }>({
    open: false,
    mode: 'create',
  });

  // Quick consultation inputs
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  const api = useMemo(
    () =>
      new DentalApiClient({
        baseUrl: API_BASE,
        getToken: () => session?.accessToken ?? null,
        onUnauthorized: () => setSession(null),
      }),
    [session?.accessToken]
  );

  const loadData = async () => {
    if (!session) return;
    try {
      const [d, p] = await Promise.all([api.getDoctorDashboard(), api.getDoctorPatients(search)]);
      setDashboard(d);
      setPatients(p.patients);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const openChart = async (patientId: string) => {
    const res = await api.getDoctorPatientChart(patientId);
    setChart(res);
    setTab('chart');
  };

  useEffect(() => {
    if (session) loadData();
  }, [session?.accessToken]);

  if (!session) {
    return (
      <SmileCareLogin
        defaultSegment="STAFF_DOCTOR"
        clinicCode={clinicCode}
        onClinicCodeChange={setClinicCode}
        mobileNumber={mobileNumber}
        onMobileNumberChange={setMobileNumber}
        otp={otp}
        onOtpChange={setOtp}
        otpSent={otpSent}
        error={error}
        demoChips={[
          { label: 'Dr. Arjun', clinicCode: 'SMILE01', mobile: '+919000000010' },
          { label: 'Dr. Priya', clinicCode: 'SMILE01', mobile: '+919000000011' },
        ]}
        onSelectDemo={(c, m) => {
          setClinicCode(c);
          setMobileNumber(m);
        }}
        onSubmit={async () => {
          setError('');
          try {
            if (!otpSent) {
              const res = await api.requestOtp({ clinicCode, mobileNumber, portalType: 'DOCTOR' });
              setOtpSent(true);
              if (res.devOtpHint) setOtp(res.devOtpHint);
            } else {
              setSession(await api.verifyOtp({ clinicCode, mobileNumber, otp, portalType: 'DOCTOR' }));
            }
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <View>
          <Text style={styles.header}>Dr. {session.user.fullName}</Text>
          <Text style={styles.sub}>{session.user.clinicName}</Text>
        </View>
        <TouchableOpacity onPress={() => setSession(null)} style={styles.logoutPill}>
          <Text style={{ color: '#dc2626', fontWeight: '700', fontSize: 12 }}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.pad}>
        {error ? <Text style={styles.err}>{error}</Text> : null}

        {tab === 'dashboard' && dashboard && (
          <View style={{ gap: 12 }}>
            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, { backgroundColor: '#111827', borderColor: '#111827' }]}>
                <Text style={{ fontSize: 11, color: '#9ca3af', fontWeight: '700' }}>ASSIGNED</Text>
                <Text style={[styles.kpiVal, { color: '#34d399' }]}>{dashboard.stats.assignedPatientsCount}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.label}>TODAY</Text>
                <Text style={styles.kpiVal}>{dashboard.stats.todayAppointmentsCount}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.label}>FOLLOW-UPS</Text>
                <Text style={styles.kpiVal}>{dashboard.stats.followUpPatientsCount}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Today's Interactive Queue</Text>
              {dashboard.todayAppointments.map((a) => (
                <TouchableOpacity key={a.id} style={styles.darkQueueTile} onPress={() => openChart(a.patientId)}>
                  <Text style={{ fontWeight: '800', color: '#fff', fontSize: 15 }}>{a.patientName}</Text>
                  <Text style={{ color: '#34d399', fontSize: 12, fontWeight: '700' }}>{a.patientCode}</Text>
                  <Text style={{ color: '#d1d5db', fontSize: 12, marginTop: 2 }}>
                    {a.chiefComplaint || 'Scheduled Visit'} • Tap to open chart & Rx
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {tab === 'patients' && (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                placeholder="Search ID, name or mobile..."
                value={search}
                onChangeText={setSearch}
              />
              <TouchableOpacity
                style={[styles.darkBtn, { marginTop: 0, paddingHorizontal: 16 }]}
                onPress={async () => setPatients((await api.getDoctorPatients(search)).patients)}
              >
                <Text style={styles.btnText}>Search</Text>
              </TouchableOpacity>
            </View>
            {patients.map((p) => (
              <TouchableOpacity key={p.id} style={styles.card} onPress={() => openChart(p.id)}>
                <Text style={styles.bold}>{p.fullName} ({p.patientCode})</Text>
                <Text style={styles.sub}>{p.mobileNumber} • Role: {p.assignmentRole}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {tab === 'chart' && chart && (
          <View style={{ gap: 12 }}>
            <View style={styles.darkBanner}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>{chart.patient.fullName}</Text>
                <Text style={{ color: '#9ca3af', fontSize: 12 }}>
                  {chart.patient.patientCode} • Age {chart.patient.age ?? 'N/A'} • Allergy: {chart.patient.allergiesSummary || 'None'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.emeraldBtn}
                onPress={() => setRxModal({ open: true, mode: 'create', rx: null })}
              >
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>+ Interactive Rx</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.cardTitle}>Interactive Odontogram (Tap Tooth)</Text>
            <MobileOdontogram
              entries={chart.odontogram}
              readOnly={false}
              onSelectCondition={async (toothNumber, dentitionType, condition) => {
                await api.updateToothChart(chart.patient.id, { toothNumber, dentitionType, condition });
                await openChart(chart.patient.id);
              }}
            />

            <View style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>Prescriptions ({chart.prescriptions.length})</Text>
                <TouchableOpacity onPress={() => setRxModal({ open: true, mode: 'create', rx: null })}>
                  <Text style={{ color: '#0f766e', fontWeight: '800', fontSize: 12 }}>+ New Rx</Text>
                </TouchableOpacity>
              </View>
              {chart.prescriptions.map((rx) => {
                const activeItems =
                  rx.amendments.length > 0
                    ? rx.amendments[rx.amendments.length - 1].amendedItemsJson
                    : rx.items;
                return (
                  <View key={rx.id} style={styles.rxCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.bold}>
                        {rx.prescriptionNumber} (v{rx.version})
                      </Text>
                      <TouchableOpacity
                        style={styles.editPill}
                        onPress={() => setRxModal({ open: true, mode: 'amend', rx })}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>Edit / Amend</Text>
                      </TouchableOpacity>
                    </View>
                    {activeItems.map((it, idx) => (
                      <Text key={idx} style={styles.sub}>
                        • {it.medicineName} ({it.dosage}) — {it.frequency}, {it.duration}
                      </Text>
                    ))}
                  </View>
                );
              })}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Quick Consultation Visit</Text>
              <TextInput style={styles.input} placeholder="Chief Complaint" value={chiefComplaint} onChangeText={setChiefComplaint} />
              <TextInput style={styles.input} placeholder="Diagnosis" value={diagnosis} onChangeText={setDiagnosis} />
              <TouchableOpacity
                style={styles.darkBtn}
                onPress={async () => {
                  await api.createConsultation({
                    patientId: chart.patient.id,
                    chiefComplaint,
                    diagnosis,
                  });
                  setChiefComplaint('');
                  setDiagnosis('');
                  await openChart(chart.patient.id);
                }}
              >
                <Text style={styles.btnText}>Save Visit</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {tab === 'leaves' && dashboard && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Manage Leave</Text>
            <TextInput style={styles.input} placeholder="Start YYYY-MM-DD" value={leaveStart} onChangeText={setLeaveStart} />
            <TextInput style={styles.input} placeholder="End YYYY-MM-DD" value={leaveEnd} onChangeText={setLeaveEnd} />
            <TextInput style={styles.input} placeholder="Reason" value={leaveReason} onChangeText={setLeaveReason} />
            <TouchableOpacity
              style={styles.darkBtn}
              onPress={async () => {
                await api.createDoctorLeave({ startDate: leaveStart, endDate: leaveEnd, reason: leaveReason });
                setLeaveReason('');
                await loadData();
              }}
            >
              <Text style={styles.btnText}>Submit Leave</Text>
            </TouchableOpacity>
            {(dashboard.dentist.leaves || []).map((l) => (
              <Text key={l.id} style={[styles.sub, { marginTop: 8 }]}>
                {new Date(l.startDate).toLocaleDateString()} – {new Date(l.endDate).toLocaleDateString()}: {l.reason}
              </Text>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
        {(['dashboard', 'patients', 'chart', 'leaves'] as const).map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: tab === t ? '#111827' : '#9ca3af' }}>
              {t.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {chart && (
        <MobileRxEditor
          visible={rxModal.open}
          mode={rxModal.mode}
          patientName={chart.patient.fullName}
          patientCode={chart.patient.patientCode}
          existingRx={rxModal.rx}
          onClose={() => setRxModal({ open: false, mode: 'create', rx: null })}
          onSaveNew={async (items, notes) => {
            await api.createPrescription({ patientId: chart.patient.id, items, notes });
            await openChart(chart.patient.id);
          }}
          onSaveAmend={async (rxId, reason, items, notes) => {
            await api.amendPrescription(rxId, { reason, items, notes });
            await openChart(chart.patient.id);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  authContainer: { flex: 1, backgroundColor: '#111827', justifyContent: 'center', padding: 20 },
  authCard: { backgroundColor: '#fff', borderRadius: 20, padding: 22, gap: 8 },
  authTitle: { fontSize: 22, fontWeight: '900', color: '#111827' },
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  topBar: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e5e7eb', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pad: { padding: 16, gap: 12 },
  header: { fontSize: 18, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 12, color: '#6b7280' },
  bold: { fontWeight: '700', fontSize: 14, color: '#111827' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: { flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  kpiVal: { fontSize: 22, fontWeight: '800', color: '#111827', marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e5e7eb', gap: 6 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  darkQueueTile: { backgroundColor: '#111827', borderRadius: 12, padding: 14, marginTop: 4 },
  darkBanner: { backgroundColor: '#111827', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  emeraldBtn: { backgroundColor: '#10b981', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 },
  rxCard: { backgroundColor: '#f9fafb', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#e5e7eb', gap: 4 },
  editPill: { backgroundColor: '#111827', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  label: { fontSize: 11, fontWeight: '700', color: '#6b7280' },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, padding: 10, backgroundColor: '#fff', marginBottom: 6 },
  darkBtn: { backgroundColor: '#111827', borderRadius: 12, padding: 13, alignItems: 'center', marginTop: 4 },
  btnText: { color: '#fff', fontWeight: '700' },
  demoChip: { backgroundColor: '#f3f4f6', borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 },
  logoutPill: { backgroundColor: '#fee2e2', borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 },
  err: { color: '#dc2626', fontWeight: '600' },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff', paddingVertical: 12 },
});
