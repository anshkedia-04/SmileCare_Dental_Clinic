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
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  DentalApiClient,
  type AppointmentRecord,
  type AuthSession,
  type DentalVisitRecord,
  type DentistSummary,
  type NotificationItem,
  type PrescriptionRecord,
  type ToothChartEntry,
  type TreatmentPlanRecord,
} from '@dental/shared';
import { MobileOdontogram } from './src/components/MobileOdontogram';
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

type MainTab = 'home' | 'appointments' | 'history' | 'profile';
type SubView = 'none' | 'visitDetail' | 'prescriptions' | 'reports';

const ToothIcon: React.FC<{ size?: number; color?: string }> = ({ size = 22, color = '#0D6E70' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M7 4C4.5 4 3 6.2 3 9c0 3 1.5 5.4 2.3 8 .5 1.7 1.4 3 2.5 3 1.2 0 1.8-2 2.7-3.8.5-1 2.5-1 3 0 .9 1.8 1.5 3.8 2.7 3.8 1.1 0 2-1.3 2.5-3C19.5 14.4 21 12 21 9c0-2.8-1.5-5-4-5-2 0-3.2 1.2-5 1.2S9 4 7 4Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CalendarIcon: React.FC<{ size?: number; color?: string }> = ({ size = 20, color = '#0D6E70' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3} y={4} width={18} height={17} rx={3} stroke={color} strokeWidth={1.8} />
    <Path d="M16 2v4M8 2v4M3 10h18" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

const ClipboardIcon: React.FC<{ size?: number; color?: string }> = ({ size = 22, color = '#0D6E70' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={5} y={4} width={14} height={17} rx={2.5} stroke={color} strokeWidth={1.8} />
    <Path d="M9 4V3h6v1M9 11h6M9 15h4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

const PillIcon: React.FC<{ size?: number; color?: string }> = ({ size = 20, color = '#0D6E70' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7ZM8.5 8.5l7 7"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </Svg>
);

const ReportIcon: React.FC<{ size?: number; color?: string }> = ({ size = 22, color = '#0D6E70' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    <Path d="M14 2v6h6M8 13h8M8 17h6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [clinicCode, setClinicCode] = useState('SMILE01');
  const [mobileNumber, setMobileNumber] = useState('+919000000100');
  const [otp, setOtp] = useState('123456');
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState('');

  const [tab, setTab] = useState<MainTab>('home');
  const [subView, setSubView] = useState<SubView>('none');
  const [selectedVisit, setSelectedVisit] = useState<DentalVisitRecord | null>(null);

  const [dashboard, setDashboard] = useState<{
    upcomingAppointments: AppointmentRecord[];
    recentVisits: DentalVisitRecord[];
    treatmentPlans: TreatmentPlanRecord[];
    prescriptions: PrescriptionRecord[];
    invoices?: Array<Record<string, unknown>>;
    mediaCount: number;
    unreadNotifications: number;
  } | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [odontogram, setOdontogram] = useState<ToothChartEntry[]>([]);
  const [dentists, setDentists] = useState<DentistSummary[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);

  // First-time profile onboarding
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('MALE');
  const [address, setAddress] = useState('');

  // 7-day appointment booking state
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedDentistId, setSelectedDentistId] = useState('');
  const [requestedDate, setRequestedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slotLabel, setSlotLabel] = useState('11:00 AM');
  const [complaint, setComplaint] = useState('');
  const [bookingFeedback, setBookingFeedback] = useState('');

  const api = useMemo(
    () =>
      new DentalApiClient({
        baseUrl: API_BASE,
        getToken: () => session?.accessToken ?? null,
        onUnauthorized: () => setSession(null),
      }),
    [session?.accessToken]
  );

  const loadPatientData = async () => {
    if (!session) return;
    try {
      const [dash, chart, avail, notifs] = await Promise.all([
        api.getPatientDashboard(),
        api.getPatientOdontogram(),
        api.getPatientAvailability(),
        api.getNotifications(),
      ]);
      setDashboard(dash);
      setOdontogram(chart.teeth);
      setDentists(avail.dentists);
      setBranches(avail.branches);
      setNotifications(notifs.notifications);
      if (avail.branches[0] && !selectedBranchId) setSelectedBranchId(avail.branches[0].id);
      if (avail.dentists[0] && !selectedDentistId) setSelectedDentistId(avail.dentists[0].id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    if (!session || session.requiresProfileCompletion) return;
    loadPatientData();
    const timer = setInterval(loadPatientData, 10000);
    return () => clearInterval(timer);
  }, [session?.accessToken, session?.requiresProfileCompletion]);

  const nextSevenDays = useMemo(() => {
    const days: string[] = [];
    for (let i = 0; i <= 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      days.push(d.toISOString().slice(0, 10));
    }
    return days;
  }, []);

  if (!session) {
    return (
      <SmileCareLogin
        defaultSegment="PATIENT"
        clinicCode={clinicCode}
        onClinicCodeChange={setClinicCode}
        mobileNumber={mobileNumber}
        onMobileNumberChange={setMobileNumber}
        otp={otp}
        onOtpChange={setOtp}
        otpSent={otpSent}
        error={error}
        demoChips={[{ label: 'Demo Patient (Aarav)', clinicCode: 'SMILE01', mobile: '+919000000100' }]}
        onSelectDemo={(c, m) => {
          setClinicCode(c);
          setMobileNumber(m);
        }}
        onSubmit={async () => {
          setError('');
          try {
            if (!otpSent) {
              const res = await api.requestOtp({ clinicCode, mobileNumber, portalType: 'PATIENT' });
              setOtpSent(true);
              if (res.devOtpHint) setOtp(res.devOtpHint);
            } else {
              const s = await api.verifyOtp({ clinicCode, mobileNumber, otp, portalType: 'PATIENT' });
              setSession(s);
            }
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      />
    );
  }

  if (session.requiresProfileCompletion) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.pad}>
          <Text style={styles.sectionHeading}>Complete Your Clinic Profile</Text>
          <Text style={styles.sub}>Patient ID: {session.patient?.patientCode}</Text>
          <TextInput style={styles.input} placeholder="Full Name" value={fullName} onChangeText={setFullName} />
          <TextInput style={styles.input} placeholder="Age" value={age} onChangeText={setAge} keyboardType="number-pad" />
          <TextInput style={styles.input} placeholder="Gender (MALE / FEMALE)" value={gender} onChangeText={setGender} />
          <TextInput style={styles.input} placeholder="Address" value={address} onChangeText={setAddress} />
          <TouchableOpacity
            style={styles.tealCta}
            onPress={async () => {
              const res = await api.updatePatientProfile({
                fullName,
                age: age ? Number(age) : undefined,
                gender,
                address,
              });
              setSession({ ...session, patient: res.profile, requiresProfileCompletion: false });
            }}
          >
            <Text style={styles.ctaText}>Save Profile & Continue</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const firstName = session.patient?.fullName?.split(' ')[0] || 'Patient';
  const nextAppt = dashboard?.upcomingAppointments[0];

  const renderTealHeaderBar = (title: string, onBack: () => void) => (
    <LinearGradient colors={['#06474A', '#0D6E70']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.navHeader}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path d="M15 18l-6-6 6-6" stroke="#ffffff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </TouchableOpacity>
      <Text style={styles.navHeaderTitle}>{title}</Text>
      <View style={{ width: 28 }} />
    </LinearGradient>
  );

  const renderVisitDetails = (visit: DentalVisitRecord) => {
    const instructions = [
      visit.patientInstructions,
      visit.recommendedTreatment ? `Recommended follow-up: ${visit.recommendedTreatment}` : null,
      visit.doctorNotes,
    ].filter(Boolean) as string[];

    const defaultInstructions =
      instructions.length > 0
        ? instructions
        : [
            'Take prescribed medicines on time.',
            'Avoid hard and sticky foods for 3–4 days.',
            'Maintain proper oral hygiene with a soft-bristle brush.',
          ];

    const visitRxItems =
      visit.prescriptions?.flatMap((rx) =>
        rx.amendments.length > 0
          ? rx.amendments[rx.amendments.length - 1].amendedItemsJson
          : rx.items
      ) ?? [];

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        {renderTealHeaderBar('Visit Details', () => {
          setSubView('none');
          setSelectedVisit(null);
        })}

        <ScrollView contentContainerStyle={styles.pad}>
          {/* Summary + Doctor + Time Card */}
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.mintIconBox}>
                <ToothIcon size={24} color="#0D6E70" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bold}>{new Date(visit.visitDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</Text>
                <Text style={styles.sub}>{visit.diagnosis || visit.chiefComplaint}</Text>
              </View>
              <View style={styles.completedPill}>
                <Text style={styles.completedPillText}>Completed</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.microLabel}>Consulted By</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarInitials}>
                      {(visit.dentistName || 'D').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.bold}>Dr. {visit.dentistName || 'Dentist'}</Text>
                    <Text style={styles.sub}>Dental Surgeon</Text>
                  </View>
                </View>
              </View>

              <View style={styles.verticalDivider} />

              <View style={{ flex: 1 }}>
                <Text style={styles.microLabel}>Visit Time</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                  <CalendarIcon size={17} color="#0D6E70" />
                  <Text style={styles.bold}>
                    {new Date(visit.visitDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Dental Findings & Oral Exam (Vitals-style 2-box card) */}
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <ToothIcon size={18} color="#0D6E70" />
              <Text style={styles.cardHeading}>Dental Examination</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={styles.softMetricBox}>
                <Text style={styles.microLabel}>Oral Hygiene</Text>
                <Text style={styles.bold}>{visit.oralHygiene || 'Fair'}</Text>
              </View>
              <View style={styles.softMetricBox}>
                <Text style={styles.microLabel}>Gum Condition</Text>
                <Text style={styles.bold}>{visit.gumCondition || 'Healthy'}</Text>
              </View>
            </View>
          </View>

          {/* Doctor's Instructions */}
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <ClipboardIcon size={19} color="#0D6E70" />
              <Text style={styles.cardHeading}>Doctor's Instructions</Text>
            </View>
            {defaultInstructions.map((line, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <Text style={{ color: '#0D6E70', fontWeight: '800' }}>•</Text>
                <Text style={[styles.sub, { flex: 1, marginTop: 0 }]}>{line}</Text>
              </View>
            ))}
          </View>

          {/* Prescribed Medicines */}
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <PillIcon size={19} color="#0D6E70" />
              <Text style={styles.cardHeading}>Prescribed Medicines</Text>
            </View>

            {visitRxItems.length === 0 ? (
              <Text style={styles.sub}>No medicines prescribed on this visit.</Text>
            ) : (
              <View style={{ gap: 8 }}>
                {visitRxItems.map((med, idx) => (
                  <View key={idx} style={styles.medRowCard}>
                    <View style={styles.medRowBadge}>
                      <PillIcon size={17} color="#0D6E70" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bold}>
                        {med.medicineName} {med.dosage}
                      </Text>
                      <Text style={styles.sub}>
                        {med.frequency} ({med.mealTiming.replace('_', ' ')}) × {med.duration}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  };

  if (subView === 'visitDetail' && selectedVisit) {
    return renderVisitDetails(selectedVisit);
  }

  if (subView === 'prescriptions') {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        {renderTealHeaderBar('My Prescriptions', () => setSubView('none'))}
        <ScrollView contentContainerStyle={styles.pad}>
          {(dashboard?.prescriptions || []).map((rx) => {
            const effectiveItems =
              rx.amendments.length > 0
                ? rx.amendments[rx.amendments.length - 1].amendedItemsJson
                : rx.items;
            return (
              <View key={rx.id} style={styles.card}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={styles.bold}>{rx.prescriptionNumber}</Text>
                  <View style={styles.completedPill}>
                    <Text style={styles.completedPillText}>Version {rx.version}</Text>
                  </View>
                </View>
                <Text style={styles.sub}>
                  Dr. {rx.dentistName} • {new Date(rx.issuedAt).toLocaleDateString()}
                </Text>
                <View style={{ gap: 6, marginTop: 8 }}>
                  {effectiveItems.map((item, idx) => (
                    <View key={idx} style={styles.medRowCard}>
                      <View style={styles.medRowBadge}>
                        <PillIcon size={16} color="#0D6E70" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.bold}>
                          {item.medicineName} {item.dosage}
                        </Text>
                        <Text style={styles.sub}>
                          {item.frequency} • {item.mealTiming.replace('_', ' ')} • {item.duration}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
                {rx.amendments.length > 0 && (
                  <Text style={{ fontSize: 12, color: '#b45309', marginTop: 8, fontWeight: '600' }}>
                    Amended v{rx.amendments[rx.amendments.length - 1].versionNumber}:{' '}
                    {rx.amendments[rx.amendments.length - 1].reason}
                  </Text>
                )}
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (subView === 'reports') {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        {renderTealHeaderBar('Dental Chart & Reports', () => setSubView('none'))}
        <ScrollView contentContainerStyle={styles.pad}>
          <Text style={styles.cardHeading}>Interactive Dental Chart (Read-Only)</Text>
          <MobileOdontogram entries={odontogram} readOnly />

          <Text style={[styles.cardHeading, { marginTop: 8 }]}>
            Treatment Progress ({dashboard?.treatmentPlans.length ?? 0})
          </Text>
          {(dashboard?.treatmentPlans || []).map((plan) => (
            <View key={plan.id} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.bold}>{plan.title}</Text>
                <View style={styles.completedPill}>
                  <Text style={styles.completedPillText}>{plan.status}</Text>
                </View>
              </View>
              {plan.sessions.map((s) => (
                <Text key={s.id} style={[styles.sub, { marginTop: 4 }]}>
                  • Visit {s.sessionNumber}: {s.procedureName} ({s.status})
                </Text>
              ))}
            </View>
          ))}

          <Text style={[styles.cardHeading, { marginTop: 8 }]}>
            Bills & Payment History ({dashboard?.invoices?.length ?? 0})
          </Text>
          {(dashboard?.invoices || []).map((inv) => (
            <View key={String(inv.id)} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.bold}>{String(inv.invoiceNumber)}</Text>
                <View style={styles.completedPill}>
                  <Text style={styles.completedPillText}>{String(inv.status)}</Text>
                </View>
              </View>
              <Text style={styles.sub}>
                Paid ₹{(Number(inv.paidCents) / 100).toLocaleString()} of ₹{(Number(inv.totalCents) / 100).toLocaleString()}
              </Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      {tab === 'home' && (
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
          {/* Curved Dark Teal Hero Header matching mockup */}
          <LinearGradient colors={['#06484B', '#0D6E70', '#168E8C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroHeader}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={styles.heroGreeting}>Hello, {firstName} 👋</Text>
                <Text style={styles.heroPid}>Patient ID: {session.patient?.patientCode}</Text>
              </View>
              <TouchableOpacity style={styles.profileCircleBtn} onPress={() => setTab('profile')}>
                <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                  <Circle cx={12} cy={8} r={4} stroke="#06484B" strokeWidth={2} />
                  <Path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" stroke="#06484B" strokeWidth={2} strokeLinecap="round" />
                </Svg>
              </TouchableOpacity>
            </View>

            <View style={styles.heroBrandRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <ToothIcon size={36} color="#ffffff" />
                <View>
                  <Text style={{ color: '#ffffff', fontSize: 19, fontWeight: '800' }}>{session.user.clinicName}</Text>
                  <Text style={{ color: '#ccfbf1', fontSize: 12 }}>Dental Clinic</Text>
                </View>
              </View>
              {/* Glossy translucent tooth emblem on right */}
              <View style={styles.glossToothWrap}>
                <Svg width={68} height={68} viewBox="0 0 24 24" fill="none">
                  <Defs>
                    <SvgGradient id="gloss" x1="3" y1="4" x2="21" y2="20" gradientUnits="userSpaceOnUse">
                      <Stop offset="0" stopColor="#ffffff" stopOpacity="0.92" />
                      <Stop offset="1" stopColor="#99f6e4" stopOpacity="0.55" />
                    </SvgGradient>
                  </Defs>
                  <Path
                    d="M7 4C4.5 4 3 6.2 3 9c0 3 1.5 5.4 2.3 8 .5 1.7 1.4 3 2.5 3 1.2 0 1.8-2 2.7-3.8.5-1 2.5-1 3 0 .9 1.8 1.5 3.8 2.7 3.8 1.1 0 2-1.3 2.5-3C19.5 14.4 21 12 21 9c0-2.8-1.5-5-4-5-2 0-3.2 1.2-5 1.2S9 4 7 4Z"
                    fill="url(#gloss)"
                  />
                </Svg>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.homeBody}>
            {error ? <Text style={styles.errText}>{error}</Text> : null}

            {/* 2x2 Quick Action Tiles */}
            <View style={styles.tileRow}>
              <TouchableOpacity style={{ flex: 1 }} onPress={() => setTab('appointments')}>
                <LinearGradient colors={['#15928E', '#095254']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.actionTile, styles.actionTileActive]}>
                  <CalendarIcon size={26} color="#ffffff" />
                  <Text style={styles.actionTileActiveText}>Book{'\n'}Appointment</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionTile, { flex: 1 }]} onPress={() => setTab('history')}>
                <ClipboardIcon size={26} color="#0D6E70" />
                <Text style={styles.actionTileText}>My Visit{'\n'}History</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.tileRow, { marginTop: 12 }]}>
              <TouchableOpacity style={[styles.actionTile, { flex: 1 }]} onPress={() => setSubView('prescriptions')}>
                <PillIcon size={24} color="#0D6E70" />
                <Text style={styles.actionTileText}>Prescriptions</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionTile, { flex: 1 }]} onPress={() => setSubView('reports')}>
                <ReportIcon size={24} color="#0D6E70" />
                <Text style={styles.actionTileText}>Reports</Text>
              </TouchableOpacity>
            </View>

            {/* Upcoming Appointment */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 22, marginBottom: 10 }}>
              <CalendarIcon size={18} color="#0D6E70" />
              <Text style={styles.sectionHeading}>Upcoming Appointment</Text>
            </View>

            {nextAppt ? (
              <TouchableOpacity style={styles.upcomingCard} onPress={() => setTab('appointments')}>
                <View style={styles.avatarCircleLg}>
                  <Text style={styles.avatarInitials}>
                    {(nextAppt.dentistName || 'DR').slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bold}>
                    {new Date(nextAppt.requestedDate).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}{' '}
                    • {nextAppt.preferredSlotLabel}
                  </Text>
                  <Text style={[styles.bold, { fontSize: 13, marginTop: 2 }]}>Dr. {nextAppt.dentistName}</Text>
                  <Text style={styles.sub}>Status: {nextAppt.status.replace('_', ' ')}</Text>
                </View>
                <Text style={{ fontSize: 18, color: '#64748b', fontWeight: '700' }}>›</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.upcomingCard} onPress={() => setTab('appointments')}>
                <View style={styles.mintIconBox}>
                  <CalendarIcon size={22} color="#0D6E70" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bold}>No upcoming appointment</Text>
                  <Text style={styles.sub}>Tap to request an appointment (up to 7 days ahead)</Text>
                </View>
                <Text style={{ fontSize: 18, color: '#64748b', fontWeight: '700' }}>›</Text>
              </TouchableOpacity>
            )}

            {notifications.filter((n) => !n.isRead).slice(0, 2).map((n) => (
              <TouchableOpacity
                key={n.id}
                style={[styles.upcomingCard, { marginTop: 10, backgroundColor: '#f0fdfa', borderWidth: 1, borderColor: '#99f6e4' }]}
                onPress={async () => {
                  await api.markNotificationRead(n.id);
                  await loadPatientData();
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.bold, { color: '#0D6E70' }]}>{n.title}</Text>
                  <Text style={styles.sub}>{n.body}</Text>
                </View>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#0D6E70' }}>Dismiss</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}

      {tab === 'history' && (
        <>
          {renderTealHeaderBar('Visit History', () => setTab('home'))}
          <ScrollView contentContainerStyle={styles.pad}>
            {(dashboard?.recentVisits || []).length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.bold}>No dental visits recorded yet</Text>
                <Text style={styles.sub}>Your visit summaries and prescriptions will appear here after your consultation.</Text>
              </View>
            ) : (
              (dashboard?.recentVisits || []).map((visit) => (
                <TouchableOpacity
                  key={visit.id}
                  style={styles.historyCard}
                  onPress={() => {
                    setSelectedVisit(visit);
                    setSubView('visitDetail');
                  }}
                >
                  <View style={styles.mintIconBox}>
                    <ToothIcon size={22} color="#0D6E70" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bold}>
                      {new Date(visit.visitDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </Text>
                    <Text style={styles.sub}>{visit.diagnosis || visit.chiefComplaint}</Text>
                  </View>
                  <Text style={{ fontSize: 20, color: '#64748b', fontWeight: '600' }}>›</Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </>
      )}

      {tab === 'appointments' && (
        <>
          {renderTealHeaderBar('Appointments', () => setTab('home'))}
          <ScrollView contentContainerStyle={styles.pad}>
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Request Appointment (Up to 7 Days Ahead)</Text>
              {bookingFeedback ? <Text style={styles.successText}>{bookingFeedback}</Text> : null}
              {error ? <Text style={styles.errText}>{error}</Text> : null}

              <Text style={styles.microLabel}>SELECT DATE</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {nextSevenDays.map((d) => (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setRequestedDate(d)}
                      style={[styles.chip, requestedDate === d && styles.chipActive]}
                    >
                      <Text style={{ color: requestedDate === d ? '#fff' : '#0f172a', fontWeight: '700', fontSize: 12 }}>
                        {d}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              <Text style={styles.microLabel}>SELECT DENTIST</Text>
              {dentists.map((d) => (
                <TouchableOpacity
                  key={d.id}
                  onPress={() => setSelectedDentistId(d.id)}
                  style={[styles.docCard, selectedDentistId === d.id && { borderColor: '#0D6E70', backgroundColor: '#f0fdfa' }]}
                >
                  <Text style={styles.bold}>Dr. {d.fullName}</Text>
                  <Text style={styles.sub}>{d.specialties.join(', ')}</Text>
                  {d.leaves && d.leaves.length > 0 && (
                    <Text style={{ fontSize: 11, color: '#dc2626', marginTop: 2 }}>
                      Leave: {new Date(d.leaves[0].startDate).toLocaleDateString()} ({d.leaves[0].reason})
                    </Text>
                  )}
                </TouchableOpacity>
              ))}

              <Text style={styles.microLabel}>PREFERRED SLOT</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 }}>
                {['09:30 AM', '11:00 AM', '02:30 PM', '04:30 PM'].map((s) => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => setSlotLabel(s)}
                    style={[styles.chip, slotLabel === s && styles.chipActive]}
                  >
                    <Text style={{ color: slotLabel === s ? '#fff' : '#0f172a', fontWeight: '700', fontSize: 12 }}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput style={styles.input} value={complaint} onChangeText={setComplaint} placeholder="Chief complaint (e.g. Tooth pain)" />
              <TouchableOpacity
                style={styles.tealCta}
                onPress={async () => {
                  setError('');
                  setBookingFeedback('');
                  try {
                    await api.requestPatientAppointment({
                      branchId: selectedBranchId || branches[0]?.id,
                      dentistId: selectedDentistId,
                      requestedDate,
                      preferredSlotLabel: slotLabel,
                      chiefComplaint: complaint,
                    });
                    setComplaint('');
                    setBookingFeedback('Request submitted! Clinic staff will call to confirm your exact timing.');
                    await loadPatientData();
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                <Text style={styles.ctaText}>Request Appointment</Text>
              </TouchableOpacity>
            </View>

            {(dashboard?.upcomingAppointments || []).map((a) => (
              <View key={a.id} style={styles.card}>
                <Text style={styles.bold}>
                  {new Date(a.requestedDate).toLocaleDateString()} • {a.preferredSlotLabel}
                </Text>
                <Text style={styles.sub}>Dr. {a.dentistName} • {a.status}</Text>
              </View>
            ))}
          </ScrollView>
        </>
      )}

      {tab === 'profile' && session.patient && (
        <>
          {renderTealHeaderBar('My Profile', () => setTab('home'))}
          <ScrollView contentContainerStyle={styles.pad}>
            <View style={styles.card}>
              <Text style={styles.cardHeading}>{session.patient.fullName}</Text>
              <Text style={styles.sub}>Patient ID: {session.patient.patientCode}</Text>
              <Text style={styles.sub}>Clinic: {session.user.clinicName}</Text>
              <Text style={styles.sub}>Mobile: {session.patient.mobileNumber}</Text>
              <Text style={styles.sub}>
                Primary Dentist: {session.patient.primaryDentist ? `Dr. ${session.patient.primaryDentist.fullName}` : 'Unassigned'}
              </Text>
              <Text style={styles.sub}>Address: {session.patient.address ?? 'Not set'}</Text>
            </View>
            <TouchableOpacity style={styles.logoutBtn} onPress={() => setSession(null)}>
              <Text style={{ color: '#dc2626', fontWeight: '700' }}>Sign Out</Text>
            </TouchableOpacity>
          </ScrollView>
        </>
      )}

      {/* Clean 4-Tab Bottom Bar matching mockup */}
      <View style={styles.tabBar}>
        {([
          { id: 'home', label: 'Home' },
          { id: 'appointments', label: 'Appointments' },
          { id: 'history', label: 'History' },
          { id: 'profile', label: 'Profile' },
        ] as const).map((item) => {
          const active = tab === item.id;
          const tint = active ? '#0D6E70' : '#64748b';
          return (
            <TouchableOpacity key={item.id} onPress={() => setTab(item.id)} style={styles.tabItem}>
              {item.id === 'home' && (
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" stroke={tint} strokeWidth={1.9} fill={active ? '#0D6E70' : 'none'} />
                </Svg>
              )}
              {item.id === 'appointments' && <CalendarIcon size={20} color={tint} />}
              {item.id === 'history' && (
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Circle cx={12} cy={12} r={9} stroke={tint} strokeWidth={1.9} />
                  <Path d="M12 7v5l3 2" stroke={tint} strokeWidth={1.9} strokeLinecap="round" />
                </Svg>
              )}
              {item.id === 'profile' && (
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Circle cx={12} cy={8} r={4} stroke={tint} strokeWidth={1.9} />
                  <Path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" stroke={tint} strokeWidth={1.9} strokeLinecap="round" />
                </Svg>
              )}
              <Text style={[styles.tabText, active && { color: '#0D6E70', fontWeight: '700' }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f2f6f8' },
  heroHeader: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 34,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  heroGreeting: { color: '#ffffff', fontSize: 22, fontWeight: '800' },
  heroPid: { color: '#ccfbf1', fontSize: 13, marginTop: 2, fontWeight: '500' },
  profileCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    backgroundColor: '#d9f2f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  glossToothWrap: { opacity: 0.92 },
  homeBody: { paddingHorizontal: 18, marginTop: -18 },
  tileRow: { flexDirection: 'row', gap: 12 },
  actionTile: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  actionTileActive: {
    shadowColor: '#0D6E70',
    shadowOpacity: 0.28,
  },
  actionTileText: { color: '#1e293b', fontWeight: '700', fontSize: 14, textAlign: 'center' },
  actionTileActiveText: { color: '#ffffff', fontWeight: '700', fontSize: 14, textAlign: 'center' },
  sectionHeading: { fontSize: 17, fontWeight: '800', color: '#1e293b' },
  upcomingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  navHeader: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navHeaderTitle: { color: '#ffffff', fontSize: 18, fontWeight: '700' },
  backBtn: { width: 28, alignItems: 'flex-start' },
  pad: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  historyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  mintIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#dff5f3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedPill: {
    backgroundColor: '#d1fae5',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  completedPillText: { color: '#065f46', fontSize: 12, fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 12 },
  verticalDivider: { width: 1, height: 42, backgroundColor: '#e2e8f0' },
  microLabel: { fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase' },
  avatarCircle: { width: 38, height: 38, borderRadius: 999, backgroundColor: '#dff5f3', alignItems: 'center', justifyContent: 'center' },
  avatarCircleLg: { width: 48, height: 48, borderRadius: 999, backgroundColor: '#dff5f3', alignItems: 'center', justifyContent: 'center' },
  avatarInitials: { fontWeight: '800', color: '#0D6E70', fontSize: 14 },
  cardHeading: { fontSize: 16, fontWeight: '800', color: '#1e293b' },
  softMetricBox: { flex: 1, backgroundColor: '#f5f9fa', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  medRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f5f9fa',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  medRowBadge: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: '#dff5f3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bold: { fontWeight: '700', fontSize: 14, color: '#0f172a' },
  sub: { fontSize: 13, color: '#475569', marginTop: 2 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 11, backgroundColor: '#fff', marginVertical: 6 },
  tealCta: { backgroundColor: '#0D6E70', borderRadius: 999, padding: 13, alignItems: 'center', marginTop: 8 },
  ctaText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff' },
  chipActive: { backgroundColor: '#0D6E70', borderColor: '#0D6E70' },
  docCard: { padding: 11, borderRadius: 12, borderWidth: 1.5, borderColor: '#e2e8f0', marginVertical: 4 },
  logoutBtn: { backgroundColor: '#fee2e2', borderRadius: 14, padding: 14, alignItems: 'center' },
  errText: { color: '#dc2626', fontWeight: '600', fontSize: 13, marginBottom: 6 },
  successText: { color: '#059669', fontWeight: '600', fontSize: 13, marginBottom: 6 },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#ffffff', paddingVertical: 10 },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabText: { fontSize: 11, fontWeight: '600', color: '#64748b' },
});
