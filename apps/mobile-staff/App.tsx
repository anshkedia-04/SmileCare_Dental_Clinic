import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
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
  type DentistSummary,
  type PatientProfile,
} from '@dental/shared';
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
  const [mobileNumber, setMobileNumber] = useState('+919000000002');
  const [otp, setOtp] = useState('123456');
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState('');

  const [tab, setTab] = useState<'desk' | 'patients' | 'dentists'>('desk');
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [dentists, setDentists] = useState<DentistSummary[]>([]);
  const [defaultBranchId, setDefaultBranchId] = useState('');

  // Quick Patient Registration
  const [patName, setPatName] = useState('');
  const [patMobile, setPatMobile] = useState('');
  const [patSearch, setPatSearch] = useState('');
  const [selectedPrimaryDentist, setSelectedPrimaryDentist] = useState('');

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
      const [appts, pats, dens, cl] = await Promise.all([
        api.getAdminAppointments(),
        api.getAdminPatients(patSearch),
        api.getAdminDentists(),
        api.getAdminClinic(),
      ]);
      setAppointments(appts.appointments);
      setPatients(pats.patients);
      setDentists(dens.dentists);
      if (cl.branches[0]) setDefaultBranchId(String(cl.branches[0].id));
      if (dens.dentists[0] && !selectedPrimaryDentist) setSelectedPrimaryDentist(dens.dentists[0].id);
    } catch (e) {
      setError((e as Error).message);
    }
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
          { label: 'Front Desk', clinicCode: 'SMILE01', mobile: '+919000000002' },
          { label: 'Clinic Admin', clinicCode: 'SMILE01', mobile: '+919000000001' },
        ]}
        onSelectDemo={(c, m) => {
          setClinicCode(c);
          setMobileNumber(m);
        }}
        onSubmit={async () => {
          setError('');
          try {
            if (!otpSent) {
              const res = await api.requestOtp({ clinicCode, mobileNumber, portalType: 'ADMIN' });
              setOtpSent(true);
              if (res.devOtpHint) setOtp(res.devOtpHint);
            } else {
              setSession(await api.verifyOtp({ clinicCode, mobileNumber, otp, portalType: 'ADMIN' }));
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
          <Text style={styles.header}>{session.user.clinicName}</Text>
          <Text style={styles.sub}>{session.user.fullName}</Text>
        </View>
        <TouchableOpacity onPress={() => setSession(null)}>
          <Text style={{ color: '#dc2626', fontWeight: '700' }}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.pad}>
        {error ? <Text style={styles.err}>{error}</Text> : null}

        {tab === 'desk' && (
          <View style={{ gap: 10 }}>
            <Text style={styles.cardTitle}>Appointment Confirmation Desk</Text>
            {appointments.map((a) => (
              <View key={a.id} style={styles.card}>
                <Text style={styles.bold}>
                  {a.patientName} ({a.patientCode}) • {a.status}
                </Text>
                <Text style={styles.sub}>
                  Dr. {a.dentistName} | {new Date(a.requestedDate).toLocaleDateString()} ({a.preferredSlotLabel})
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  {a.patientMobile && (
                    <TouchableOpacity
                      style={[styles.smBtn, { backgroundColor: '#0284c7' }]}
                      onPress={() => Linking.openURL(`tel:${a.patientMobile}`)}
                    >
                      <Text style={styles.btnText}>Call Patient</Text>
                    </TouchableOpacity>
                  )}
                  {a.status === 'PENDING_CONFIRMATION' && (
                    <TouchableOpacity
                      style={[styles.smBtn, { backgroundColor: '#0f766e' }]}
                      onPress={async () => {
                        setError('');
                        try {
                          const start = new Date(a.requestedDate);
                          start.setHours(10, 0, 0, 0);
                          const end = new Date(start.getTime() + 30 * 60000);
                          await api.confirmAdminAppointment(a.id, {
                            scheduledStart: start.toISOString(),
                            scheduledEnd: end.toISOString(),
                            callLogNotes: 'Confirmed via staff mobile app',
                          });
                          await loadData();
                        } catch (e) {
                          setError((e as Error).message);
                        }
                      }}
                    >
                      <Text style={styles.btnText}>Confirm Slot</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'patients' && (
          <View style={{ gap: 12 }}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Quick Patient Registration</Text>
              <TextInput style={styles.input} placeholder="Full Name" value={patName} onChangeText={setPatName} />
              <TextInput style={styles.input} placeholder="Mobile Number" value={patMobile} onChangeText={setPatMobile} />
              <TouchableOpacity
                style={styles.btn}
                onPress={async () => {
                  setError('');
                  try {
                    await api.registerAdminPatient({
                      branchId: defaultBranchId,
                      fullName: patName,
                      mobileNumber: patMobile,
                      primaryDentistId: selectedPrimaryDentist || undefined,
                    });
                    setPatName('');
                    setPatMobile('');
                    await loadData();
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                <Text style={styles.btnText}>Register & Auto-Generate ID</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Search patients by ID, name or mobile..."
              value={patSearch}
              onChangeText={async (t) => {
                setPatSearch(t);
                setPatients((await api.getAdminPatients(t)).patients);
              }}
            />

            {patients.map((p) => (
              <View key={p.id} style={styles.card}>
                <Text style={styles.bold}>{p.fullName} ({p.patientCode})</Text>
                <Text style={styles.sub}>Mobile: {p.mobileNumber}</Text>
                <Text style={styles.sub}>
                  Primary Dentist: {p.primaryDentist ? `Dr. ${p.primaryDentist.fullName}` : 'Unassigned'}
                </Text>
              </View>
            ))}
          </View>
        )}

        {tab === 'dentists' && (
          <View style={{ gap: 10 }}>
            <Text style={styles.cardTitle}>Dentists & Schedules</Text>
            {dentists.map((d) => (
              <View key={d.id} style={styles.card}>
                <Text style={styles.bold}>Dr. {d.fullName}</Text>
                <Text style={styles.sub}>{d.specialties.join(', ')} • {d.slotDurationMins}m slots</Text>
                <Text style={styles.sub}>Upcoming Leaves: {d.leaves?.length ?? 0}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
        {(['desk', 'patients', 'dentists'] as const).map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: tab === t ? '#0f766e' : '#64748b' }}>
              {t.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  authContainer: { flex: 1, backgroundColor: '#111827', justifyContent: 'center', padding: 20 },
  authCard: { backgroundColor: '#fff', borderRadius: 20, padding: 22, gap: 8 },
  authTitle: { fontSize: 22, fontWeight: '900', color: '#111827' },
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  topBar: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e5e7eb', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pad: { padding: 16, gap: 10 },
  header: { fontSize: 18, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#4b5563' },
  bold: { fontWeight: '700', fontSize: 14, color: '#111827' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e5e7eb', gap: 4 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  label: { fontSize: 11, fontWeight: '700', color: '#6b7280' },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, padding: 10, backgroundColor: '#fff', marginBottom: 6 },
  btn: { backgroundColor: '#111827', borderRadius: 12, padding: 13, alignItems: 'center' },
  smBtn: { borderRadius: 10, paddingVertical: 7, paddingHorizontal: 12 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  err: { color: '#dc2626', fontWeight: '600' },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff', paddingVertical: 12 },
});
