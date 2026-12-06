import React, { useEffect, useMemo, useState } from 'react';
import {
  ALL_ADULT_TEETH,
  DentalApiClient,
  TOOTH_CONDITION_LIST,
  type AppointmentRecord,
  type AuthSession,
  type DentalVisitRecord,
  type DentistSummary,
  type NotificationItem,
  type PatientProfile,
  type PrescriptionItemInput,
  type PrescriptionRecord,
  type ToothChartEntry,
  type ToothCondition,
  type TreatmentPlanRecord,
  type TreatmentStatus,
} from '@dental/shared';
import {
  ArrowLeft,
  Calendar,
  CalendarOff,
  CheckCircle2,
  Edit3,
  FilePlus2,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Plus,
  Printer,
  Search,
  Stethoscope,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { Odontogram } from '../components/Odontogram';
import { PrescriptionStudio } from '../components/PrescriptionStudio';
import { NotificationsPopover } from '../components/NotificationsPopover';

type SidebarTab = 'dashboard' | 'patients' | 'appointments' | 'consultations' | 'leave' | 'reports' | 'profile';
type ChartSubTab = 'consultation' | 'history' | 'prescriptions' | 'odontogram' | 'plans' | 'details';

interface DoctorPortalViewProps {
  session: AuthSession;
  apiBase: string;
  onLogout: () => void;
}

export function DoctorPortalView({ session, apiBase, onLogout }: DoctorPortalViewProps) {
  const api = useMemo(
    () =>
      new DentalApiClient({
        baseUrl: apiBase,
        getToken: () => session.accessToken,
        onUnauthorized: onLogout,
      }),
    [apiBase, session.accessToken, onLogout]
  );

  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Navigation
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tab, setTab] = useState<SidebarTab>('dashboard');
  const [patientFilter, setPatientFilter] = useState<'ALL' | 'TODAY' | 'FOLLOWUP'>('ALL');
  const [apptFilter, setApptFilter] = useState<'TODAY' | 'WEEK' | 'MONTH'>('TODAY');
  const [chartTab, setChartTab] = useState<ChartSubTab>('consultation');

  const [dashboard, setDashboard] = useState<{
    stats: Record<string, number>;
    todayAppointments: AppointmentRecord[];
    upcomingAppointments: AppointmentRecord[];
    recentVisits: DentalVisitRecord[];
    followUpPatients: Array<Record<string, unknown>>;
    dentist: DentistSummary;
  } | null>(null);

  const [patients, setPatients] = useState<Array<PatientProfile & { assignmentRole: string }>>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [activeAppointmentId, setActiveAppointmentId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [chart, setChart] = useState<{
    patient: PatientProfile;
    odontogram: ToothChartEntry[];
    visits: DentalVisitRecord[];
    treatmentPlans: TreatmentPlanRecord[];
    prescriptions: PrescriptionRecord[];
    media: Array<Record<string, unknown>>;
    specialized: Record<string, Array<Record<string, unknown>>>;
    consents: Array<Record<string, unknown>>;
  } | null>(null);

  // Interactive Prescription Studio Modal
  const [rxStudio, setRxStudio] = useState<{
    open: boolean;
    mode: 'create' | 'amend' | 'consultBuffer';
    existingRx?: PrescriptionRecord | null;
  }>({ open: false, mode: 'create' });

  // Consultation Workspace Form (Visit Details + Prescription + Instructions)
  const [visitType, setVisitType] = useState('Treatment');
  const [consultRxItems, setConsultRxItems] = useState<PrescriptionItemInput[]>([]);
  const [instructionsList, setInstructionsList] = useState<string[]>([
    'Take prescribed medicines on time.',
    'Avoid chewing hard foods on the treated side.',
    'Maintain proper oral hygiene.',
    'Follow up after 7 days.',
  ]);
  const [newInstruction, setNewInstruction] = useState('');
  const [consultForm, setConsultForm] = useState({
    chiefComplaint: '',
    diagnosis: '',
    toothNumber: '46',
    toothCondition: 'ROOT_CANAL_TREATMENT' as ToothCondition,
    oralHygiene: 'Fair',
    gumCondition: 'Healthy',
    allergies: '',
    nextFollowUpDate: '',
    recommendedTreatment: '',
    procedureName: '',
    procedureCostDollars: '0',
  });

  // Treatment Plan Builder
  const [planTitle, setPlanTitle] = useState('');
  const [planStepsText, setPlanStepsText] = useState(
    'Initial Examination\nRoot Canal Instrumentation\nObturation & Core Build-up\nCrown Placement'
  );

  // Leave form
  const [leaveType, setLeaveType] = useState('Full Day');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadDashboard = async () => {
    try {
      const [d, p, n] = await Promise.all([
        api.getDoctorDashboard(),
        api.getDoctorPatients(search),
        api.getNotifications(),
      ]);
      setDashboard(d);
      setPatients(p.patients);
      setNotifications(n.notifications);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const openPatientWorkspace = async (
    patientId: string,
    subTab: ChartSubTab = 'consultation',
    appointmentId?: string
  ) => {
    try {
      const data = await api.getDoctorPatientChart(patientId);
      setChart(data);
      setActiveAppointmentId(appointmentId ?? null);
      setChartTab(subTab);
      setTab('consultations');
      setSidebarOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 10000);
    return () => clearInterval(timer);
  }, [session.accessToken]);

  const handleCompleteVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chart) return;
    setError('');
    try {
      await api.createConsultation({
        patientId: chart.patient.id,
        appointmentId: activeAppointmentId || undefined,
        chiefComplaint: consultForm.chiefComplaint || `${visitType} Consultation`,
        diagnosis: consultForm.diagnosis,
        allergies: consultForm.allergies,
        oralHygiene: consultForm.oralHygiene,
        gumCondition: consultForm.gumCondition,
        nextFollowUpDate: consultForm.nextFollowUpDate || undefined,
        recommendedTreatment: consultForm.recommendedTreatment,
        patientInstructions: instructionsList.join(' • '),
        toothObservations: consultForm.toothNumber
          ? [
              {
                toothNumber: consultForm.toothNumber,
                dentitionType: 'ADULT',
                condition: consultForm.toothCondition,
                notes: consultForm.diagnosis,
              },
            ]
          : undefined,
        procedures: consultForm.procedureName
          ? [
              {
                procedureName: consultForm.procedureName,
                toothNumbers: consultForm.toothNumber ? [consultForm.toothNumber] : [],
                status: 'COMPLETED',
                costCents: Math.round(Number(consultForm.procedureCostDollars || 0) * 100),
              },
            ]
          : undefined,
        prescriptionItems: consultRxItems.length ? consultRxItems : undefined,
      });
      setActiveAppointmentId(null);
      await openPatientWorkspace(chart.patient.id, 'history');
      await loadDashboard();
      setConsultRxItems([]);
      setConsultForm((p) => ({ ...p, chiefComplaint: '', diagnosis: '', procedureName: '' }));
      showToast('Visit saved & completed!');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handlePrintRx = (rx: PrescriptionRecord) => {
    const activeItems =
      rx.amendments.length > 0 ? rx.amendments[rx.amendments.length - 1].amendedItemsJson : rx.items;
    const win = window.open('', '_blank', 'width=760,height=640');
    if (!win) return;
    win.document.write(`
      <html><head><title>${rx.prescriptionNumber}</title>
      <style>body{font-family:Inter,sans-serif;padding:32px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left}</style>
      </head><body>
      <h2>${session.user.clinicName} — Digital Prescription</h2>
      <p><strong>Rx #:</strong> ${rx.prescriptionNumber} (v${rx.version}) | <strong>Date:</strong> ${new Date(rx.issuedAt).toLocaleDateString()}</p>
      <p><strong>Patient:</strong> ${chart?.patient.fullName} (${chart?.patient.patientCode}) | <strong>Dentist:</strong> Dr. ${rx.dentistName}</p>
      <table><thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Meal</th></tr></thead><tbody>
      ${activeItems.map((m) => `<tr><td>${m.medicineName}</td><td>${m.dosage}</td><td>${m.frequency}</td><td>${m.duration}</td><td>${m.mealTiming}</td></tr>`).join('')}
      </tbody></table>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  const initials = session.user.fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const todayPatientIds = new Set((dashboard?.todayAppointments || []).map((a) => a.patientId));
  const followUpIds = new Set((dashboard?.followUpPatients || []).map((f) => String(f.patientId)));
  const filteredPatients = patients.filter((p) => {
    if (patientFilter === 'TODAY') return todayPatientIds.has(p.id);
    if (patientFilter === 'FOLLOWUP') return followUpIds.has(p.id);
    return true;
  });

  const navItems: Array<{ id: SidebarTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { id: 'patients', label: 'My Patients', icon: <Users size={17} /> },
    { id: 'appointments', label: 'Appointments', icon: <Calendar size={17} /> },
    { id: 'consultations', label: 'Consultations', icon: <Stethoscope size={17} /> },
    { id: 'leave', label: 'Leave', icon: <CalendarOff size={17} /> },
    { id: 'reports', label: 'Reports', icon: <FileText size={17} /> },
    { id: 'profile', label: 'Profile', icon: <User size={17} /> },
  ];

  const allAppointments = [
    ...(dashboard?.todayAppointments || []),
    ...(dashboard?.upcomingAppointments || []),
  ];

  return (
    <div className="doc-shell">
      <aside className={`doc-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="doc-brand-row">
          <svg width="30" height="28" viewBox="0 0 80 72" fill="none" aria-hidden="true">
            <path
              d="M23 14C14 14 10 22 10 31C10 42 15 51 18 59C20 64 23 66 26 66C29.5 66 31.5 59 34.5 53C36.5 49 43.5 49 45.5 53C48.5 59 50.5 66 54 66C57 66 60 64 62 59C65 51 70 42 70 31C70 22 66 14 57 14C50 14 45 18 40 18C35 18 30 14 23 14Z"
              stroke="#ffffff"
              strokeWidth="5"
            />
          </svg>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', lineHeight: 1.1 }}>SmileCare</div>
            <div style={{ fontSize: '0.72rem', color: '#a7f3d0' }}>{session.user.clinicName}</div>
          </div>
        </div>

        <div className="doc-profile-box">
          <div className="doc-avatar-lg">{initials}</div>
          <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Dr. {session.user.fullName}</div>
          <div style={{ fontSize: '0.76rem', color: '#a7f3d0', marginTop: 2 }}>
            {dashboard?.dentist.specialties?.[0] || 'Dental Surgeon'}
          </div>
        </div>

        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`doc-nav-btn ${tab === item.id ? 'active' : ''}`}
            onClick={() => {
              if (item.id === 'consultations' && !chart && patients[0]) {
                openPatientWorkspace(patients[0].id, 'consultation');
              } else {
                setTab(item.id);
                setSidebarOpen(false);
              }
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}

        <div style={{ marginTop: 'auto', display: 'grid', gap: 4, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.14)' }}>
          <button
            type="button"
            className="doc-nav-btn"
            onClick={onLogout}
          >
            <LogOut size={17} /> <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="doc-main-wrap">
        <header className="doc-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="mobile-menu-btn" type="button" onClick={() => setSidebarOpen((o) => !o)}>
              <Menu size={18} />
            </button>
            <div>
              <h1 className="doc-title">
                {tab === 'dashboard' && 'Doctor Portal'}
                {tab === 'patients' && 'My Patients'}
                {tab === 'appointments' && 'My Appointments'}
                {tab === 'consultations' && (chart ? `Consultation - ${chart.patient.fullName}` : 'Consultations')}
                {tab === 'leave' && 'Apply for Leave'}
                {tab === 'reports' && 'Clinical Reports & Odontogram'}
                {tab === 'profile' && 'Doctor Profile'}
              </h1>
              <div className="doc-subtitle">
                {tab === 'dashboard' && `Welcome back, Dr. ${session.user.fullName}`}
                {tab === 'patients' && 'Patients allocated to you'}
                {tab === 'appointments' && 'Confirmed and upcoming clinical schedule'}
                {tab === 'consultations' && 'Record dental findings, prescriptions & treatment plans'}
                {tab === 'leave' && 'Manage availability & leave schedule'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="doc-date-pill">
              {new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
            <NotificationsPopover
              notifications={notifications}
              open={showNotifs}
              onToggle={() => setShowNotifs((o) => !o)}
              onMarkRead={async (id) => {
                await api.markNotificationRead(id);
                await loadDashboard();
              }}
              onRefresh={loadDashboard}
            />
          </div>
        </header>

        <main className="main-area">
          {error && <div className="alert alert-error">{error}</div>}

          {/* 1. DASHBOARD */}
          {tab === 'dashboard' && dashboard && (
            <>
              <div className="doc-kpi-grid">
                <div className="doc-kpi-card">
                  <Users size={22} color="#0d6e70" />
                  <div className="doc-kpi-num">{dashboard.stats.assignedPatientsCount}</div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>Total Patients</div>
                </div>
                <div className="doc-kpi-card">
                  <Calendar size={22} color="#0d6e70" />
                  <div className="doc-kpi-num">{dashboard.stats.todayAppointmentsCount}</div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>Today's Appointments</div>
                </div>
                <div className="doc-kpi-card">
                  <Stethoscope size={22} color="#0d6e70" />
                  <div className="doc-kpi-num">{dashboard.stats.pendingConsultationsCount}</div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>Pending Consultations</div>
                </div>
                <div className="doc-kpi-card">
                  <CalendarOff size={22} color="#e11d48" />
                  <div className="doc-kpi-num">{dashboard.dentist.leaves?.length ?? 0}</div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>Upcoming Leaves</div>
                </div>
              </div>

              <div className="grid-2">
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h3 style={{ margin: 0, fontWeight: 800 }}>Today's Appointments</h3>
                    <button
                      type="button"
                      style={{ border: 'none', background: 'none', color: '#0d6e70', fontWeight: 700, cursor: 'pointer' }}
                      onClick={() => setTab('appointments')}
                    >
                      View All
                    </button>
                  </div>

                  {dashboard.todayAppointments.length === 0 ? (
                    <p style={{ color: '#64748b' }}>No appointments scheduled today.</p>
                  ) : (
                    dashboard.todayAppointments.map((a) => (
                      <div key={a.id} className="doc-appt-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <strong style={{ minWidth: 72, fontSize: '0.88rem' }}>
                            {a.scheduledStart
                              ? new Date(a.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : a.preferredSlotLabel}
                          </strong>
                          <div>
                            <div style={{ fontWeight: 700 }}>{a.patientName}</div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                              {a.chiefComplaint || 'Dental Consultation'}
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={a.status === 'CONFIRMED' ? 'doc-pill-checked' : 'doc-pill-sched'}>
                            {a.status === 'CONFIRMED' ? 'Checked In' : 'Scheduled'}
                          </span>
                          <button
                            type="button"
                            className="doc-btn-teal"
                            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                            onClick={() => openPatientWorkspace(a.patientId, 'consultation', a.id)}
                          >
                            Consult
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0, fontWeight: 800 }}>Quick Actions</h3>
                  <div className="doc-quick-grid">
                    <button
                      type="button"
                      className="doc-quick-tile"
                      onClick={() => {
                        if (patients[0]) openPatientWorkspace(patients[0].id, 'consultation');
                        else setTab('patients');
                      }}
                    >
                      <Plus size={24} color="#0d6e70" />
                      <span>Add Consultation</span>
                    </button>
                    <button
                      type="button"
                      className="doc-quick-tile"
                      onClick={() => {
                        if (patients[0]) {
                          openPatientWorkspace(patients[0].id, 'prescriptions').then(() =>
                            setRxStudio({ open: true, mode: 'create', existingRx: null })
                          );
                        } else {
                          setTab('patients');
                        }
                      }}
                    >
                      <Pill size={24} color="#0d6e70" />
                      <span>Prescribe Medicines</span>
                    </button>
                    <button
                      type="button"
                      className="doc-quick-tile"
                      onClick={() => {
                        if (patients[0]) openPatientWorkspace(patients[0].id, 'history');
                        else setTab('patients');
                      }}
                    >
                      <History size={24} color="#0d6e70" />
                      <span>View Patient History</span>
                    </button>
                    <button type="button" className="doc-quick-tile" onClick={() => setTab('leave')}>
                      <CalendarOff size={24} color="#0d6e70" />
                      <span>Apply for Leave</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 2. MY PATIENTS */}
          {tab === 'patients' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <div className="tabs" style={{ marginBottom: 0 }}>
                  <button
                    type="button"
                    className={`tab-pill ${patientFilter === 'ALL' ? 'active' : ''}`}
                    style={patientFilter === 'ALL' ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined}
                    onClick={() => setPatientFilter('ALL')}
                  >
                    All Patients ({patients.length})
                  </button>
                  <button
                    type="button"
                    className={`tab-pill ${patientFilter === 'TODAY' ? 'active' : ''}`}
                    style={patientFilter === 'TODAY' ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined}
                    onClick={() => setPatientFilter('TODAY')}
                  >
                    Today's Visit ({todayPatientIds.size})
                  </button>
                  <button
                    type="button"
                    className={`tab-pill ${patientFilter === 'FOLLOWUP' ? 'active' : ''}`}
                    style={patientFilter === 'FOLLOWUP' ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined}
                    onClick={() => setPatientFilter('FOLLOWUP')}
                  >
                    Follow-up ({followUpIds.size})
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 8, minWidth: 320 }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <Search size={15} style={{ position: 'absolute', left: 11, top: 12, color: '#9ca3af' }} />
                    <input
                      className="input"
                      style={{ paddingLeft: 34 }}
                      placeholder="Search by name, phone or ID..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="doc-btn-teal"
                    onClick={async () => setPatients((await api.getDoctorPatients(search)).patients)}
                  >
                    Search
                  </button>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Age / Gender</th>
                      <th>Mobile</th>
                      <th>Assignment</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPatients.map((p) => {
                      const pInit = p.fullName
                        .split(' ')
                        .map((x) => x[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase();
                      return (
                        <tr key={p.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div className="doc-avatar-sm">{pInit}</div>
                              <div>
                                <strong>{p.fullName}</strong>
                                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{p.patientCode}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            {p.age ?? '--'} Y / {p.gender?.[0] ?? '-'}
                          </td>
                          <td>{p.mobileNumber}</td>
                          <td>
                            <span className={`badge ${p.assignmentRole === 'PRIMARY' ? 'badge-teal' : 'badge-amber'}`}>
                              {p.assignmentRole}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="doc-btn-teal"
                              onClick={() => openPatientWorkspace(p.id, 'consultation')}
                            >
                              Consult
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CONSULTATION & PATIENT HISTORY WORKSPACE */}
          {tab === 'consultations' && chart && (
            <div style={{ display: 'grid', gap: 16 }}>
              <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setTab('patients')}
                  >
                    <ArrowLeft size={15} /> Back
                  </button>
                  <div className="doc-avatar-sm" style={{ width: 46, height: 46, fontSize: '1rem' }}>
                    {chart.patient.fullName.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>
                      {chart.patient.fullName} <span style={{ color: '#64748b', fontWeight: 600 }}>({chart.patient.patientCode})</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
                      {chart.patient.age ?? '--'} Years • {chart.patient.gender ?? 'N/A'} • {chart.patient.mobileNumber}
                      {chart.patient.allergiesSummary && (
                        <span className="badge badge-red" style={{ marginLeft: 8 }}>Allergy: {chart.patient.allergiesSummary}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <div style={{ textAlign: 'right', fontSize: '0.8rem', color: '#64748b' }}>
                    <div>Last Visit: <strong>{chart.visits[0] ? new Date(chart.visits[0].visitDate).toLocaleDateString() : 'None'}</strong></div>
                  </div>
                  <button
                    type="button"
                    className="doc-btn-teal"
                    onClick={() => setChartTab('consultation')}
                  >
                    <Stethoscope size={15} /> Consult
                  </button>
                </div>
              </div>

              <div className="tabs">
                {([
                  { id: 'consultation', label: 'Consultation' },
                  { id: 'history', label: `Visit History (${chart.visits.length})` },
                  { id: 'prescriptions', label: `Prescriptions (${chart.prescriptions.length})` },
                  { id: 'odontogram', label: 'Odontogram' },
                  { id: 'plans', label: `Treatment Plans (${chart.treatmentPlans.length})` },
                  { id: 'details', label: 'Patient Details' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`tab-pill ${chartTab === t.id ? 'active' : ''}`}
                    style={chartTab === t.id ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined}
                    onClick={() => setChartTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {chartTab === 'consultation' && (
                <form onSubmit={handleCompleteVisit} style={{ display: 'grid', gap: 16 }}>
                  <div className="grid-2">
                    <div style={{ display: 'grid', gap: 16 }}>
                      <div className="card">
                        <h3 style={{ marginTop: 0, fontWeight: 800 }}>Visit Details</h3>
                        <div style={{ display: 'grid', gap: 10 }}>
                          <div>
                            <label className="field-label">Visit Type *</label>
                            <select className="select" value={visitType} onChange={(e) => setVisitType(e.target.value)}>
                              <option value="Treatment">Treatment</option>
                              <option value="Initial Examination">Initial Examination</option>
                              <option value="Follow-up">Follow-up</option>
                              <option value="Emergency">Emergency</option>
                            </select>
                          </div>
                          <div>
                            <label className="field-label">Chief Complaint *</label>
                            <input
                              className="input"
                              required
                              placeholder="e.g. Persistent pain in lower right molar"
                              value={consultForm.chiefComplaint}
                              onChange={(e) => setConsultForm({ ...consultForm, chiefComplaint: e.target.value })}
                            />
                          </div>
                          <div>
                            <label className="field-label">Diagnosis & Findings</label>
                            <textarea
                              className="textarea"
                              rows={3}
                              placeholder="Clinical findings & diagnosis..."
                              value={consultForm.diagnosis}
                              onChange={(e) => setConsultForm({ ...consultForm, diagnosis: e.target.value })}
                            />
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                            <div>
                              <label className="field-label">Tooth #</label>
                              <select className="select" value={consultForm.toothNumber} onChange={(e) => setConsultForm({ ...consultForm, toothNumber: e.target.value })}>
                                {ALL_ADULT_TEETH.map((t) => (
                                  <option key={t.number} value={t.number}>#{t.number} ({t.name})</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="field-label">Condition</label>
                              <select className="select" value={consultForm.toothCondition} onChange={(e) => setConsultForm({ ...consultForm, toothCondition: e.target.value as ToothCondition })}>
                                {TOOTH_CONDITION_LIST.map((c) => (
                                  <option key={c.code} value={c.code}>{c.label}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="card">
                        <h3 style={{ marginTop: 0, fontWeight: 800 }}>Examination & Follow-up</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          <div>
                            <label className="field-label">Oral Hygiene</label>
                            <input className="input" value={consultForm.oralHygiene} onChange={(e) => setConsultForm({ ...consultForm, oralHygiene: e.target.value })} />
                          </div>
                          <div>
                            <label className="field-label">Gum Condition</label>
                            <input className="input" value={consultForm.gumCondition} onChange={(e) => setConsultForm({ ...consultForm, gumCondition: e.target.value })} />
                          </div>
                          <div>
                            <label className="field-label">Procedure Performed</label>
                            <input className="input" placeholder="e.g. RCT / Filling" value={consultForm.procedureName} onChange={(e) => setConsultForm({ ...consultForm, procedureName: e.target.value })} />
                          </div>
                          <div>
                            <label className="field-label">Next Follow-Up</label>
                            <input className="input" type="date" value={consultForm.nextFollowUpDate} onChange={(e) => setConsultForm({ ...consultForm, nextFollowUpDate: e.target.value })} />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gap: 16 }}>
                      <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                          <h3 style={{ margin: 0, fontWeight: 800 }}>Prescription</h3>
                          <button
                            type="button"
                            className="doc-btn-teal"
                            onClick={() => setRxStudio({ open: true, mode: 'consultBuffer', existingRx: null })}
                          >
                            <Plus size={15} /> Add Medicine
                          </button>
                        </div>

                        {consultRxItems.length === 0 ? (
                          <div style={{ padding: 18, borderRadius: 12, background: '#f8fbfc', border: '1px dashed #cbd5e1', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
                            Click <strong>+ Add Medicine</strong> to build and customize medicines interactively.
                          </div>
                        ) : (
                          <div className="table-wrap">
                            <table>
                              <thead>
                                <tr>
                                  <th>Medicine</th>
                                  <th>Dosage</th>
                                  <th>Frequency</th>
                                  <th>Duration</th>
                                  <th></th>
                                </tr>
                              </thead>
                              <tbody>
                                {consultRxItems.map((m, idx) => (
                                  <tr key={idx}>
                                    <td><strong>{m.medicineName}</strong></td>
                                    <td>{m.dosage}</td>
                                    <td>{m.frequency}</td>
                                    <td>{m.duration}</td>
                                    <td style={{ display: 'flex', gap: 6 }}>
                                      <button
                                        type="button"
                                        style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#0d6e70' }}
                                        onClick={() => setRxStudio({ open: true, mode: 'consultBuffer', existingRx: null })}
                                      >
                                        <Edit3 size={15} />
                                      </button>
                                      <button
                                        type="button"
                                        style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#ef4444' }}
                                        onClick={() => setConsultRxItems((prev) => prev.filter((_, i) => i !== idx))}
                                      >
                                        <Trash2 size={15} />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      <div className="card">
                        <h3 style={{ marginTop: 0, fontWeight: 800 }}>Doctor's Instructions</h3>
                        <ul style={{ paddingLeft: 18, margin: '0 0 12px', color: '#334155', fontSize: '0.88rem' }}>
                          {instructionsList.map((inst, idx) => (
                            <li key={idx} style={{ marginBottom: 4 }}>{inst}</li>
                          ))}
                        </ul>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input
                            className="input"
                            placeholder="Add instruction..."
                            value={newInstruction}
                            onChange={(e) => setNewInstruction(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              if (!newInstruction.trim()) return;
                              setInstructionsList((p) => [...p, newInstruction.trim()]);
                              setNewInstruction('');
                            }}
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setChartTab('odontogram')}>
                      Open Odontogram
                    </button>
                    <button type="submit" className="doc-btn-teal" style={{ padding: '11px 22px', fontSize: '0.95rem' }}>
                      Save & Complete Visit
                    </button>
                  </div>
                </form>
              )}

              {chartTab === 'history' && (
                <div className="card">
                  <h3 style={{ marginTop: 0, fontWeight: 800 }}>Clinical Visit Timeline</h3>
                  {chart.visits.length === 0 ? (
                    <p style={{ color: '#64748b' }}>No visits recorded yet.</p>
                  ) : (
                    <div className="doc-timeline">
                      {chart.visits.map((v) => {
                        const dt = new Date(v.visitDate);
                        return (
                          <div key={v.id} className="doc-timeline-row">
                            <span className="doc-timeline-dot" />
                            <div className="doc-date-badge">
                              <span style={{ fontSize: '1.2rem' }}>{dt.getDate()}</span>
                              <span style={{ fontSize: '0.75rem' }}>
                                {dt.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
                              </span>
                            </div>
                            <div className="card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                              <div>
                                <strong>{v.diagnosis || v.chiefComplaint}</strong>
                                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: 4 }}>
                                  • Chief Complaint: {v.chiefComplaint}
                                </div>
                                {v.recommendedTreatment && (
                                  <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                                    • Recommended: {v.recommendedTreatment}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setChartTab('prescriptions')}
                              >
                                View Rx
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {chartTab === 'prescriptions' && (
                <div style={{ display: 'grid', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div className="alert alert-info" style={{ marginBottom: 0, flex: 1 }}>
                      Historical prescriptions cannot be overwritten. Use <strong>Interactive Edit / Amend</strong> to issue audited version amendments (`v2`, `v3`, ...).
                    </div>
                    <button
                      type="button"
                      className="doc-btn-teal"
                      onClick={() => setRxStudio({ open: true, mode: 'create', existingRx: null })}
                    >
                      <FilePlus2 size={16} /> + New Interactive Rx
                    </button>
                  </div>

                  {chart.prescriptions.map((rx) => {
                    const effectiveItems =
                      rx.amendments.length > 0
                        ? rx.amendments[rx.amendments.length - 1].amendedItemsJson
                        : rx.items;
                    return (
                      <div key={rx.id} className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                          <div>
                            <strong>{rx.prescriptionNumber}</strong> <span className="badge badge-teal">v{rx.version}</span>
                            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                              Issued {new Date(rx.issuedAt).toLocaleString()} by Dr. {rx.dentistName}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handlePrintRx(rx)}>
                              <Printer size={14} /> Print / PDF
                            </button>
                            <button
                              type="button"
                              className="doc-btn-teal"
                              onClick={() => setRxStudio({ open: true, mode: 'amend', existingRx: rx })}
                            >
                              <Edit3 size={14} /> Interactive Edit / Amend
                            </button>
                          </div>
                        </div>

                        <div className="table-wrap" style={{ marginTop: 10 }}>
                          <table>
                            <thead>
                              <tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Meal</th></tr>
                            </thead>
                            <tbody>
                              {effectiveItems.map((it, idx) => (
                                <tr key={idx}>
                                  <td><strong>{it.medicineName}</strong></td>
                                  <td>{it.dosage}</td>
                                  <td>{it.frequency}</td>
                                  <td>{it.duration}</td>
                                  <td>{it.mealTiming.replace('_', ' ')}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {chartTab === 'odontogram' && (
                <div className="card">
                  <Odontogram
                    entries={chart.odontogram}
                    onUpdateTooth={async (payload) => {
                      await api.updateToothChart(chart.patient.id, payload);
                      await openPatientWorkspace(chart.patient.id, 'odontogram');
                      showToast(`Tooth #${payload.toothNumber} updated!`);
                    }}
                  />
                </div>
              )}

              {chartTab === 'plans' && (
                <div className="grid-2">
                  <div className="card">
                    <h4 style={{ marginTop: 0 }}>Treatment Plans</h4>
                    {chart.treatmentPlans.map((plan) => (
                      <div key={plan.id} style={{ padding: 12, borderRadius: 12, background: '#f8fbfc', border: '1px solid #e2ecef', marginBottom: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{plan.title}</strong>
                          <select
                            className="select"
                            style={{ width: 'auto', padding: '4px 8px' }}
                            value={plan.status}
                            onChange={async (e) => {
                              await api.updateTreatmentPlanStatus(plan.id, { status: e.target.value as TreatmentStatus });
                              await openPatientWorkspace(chart.patient.id, 'plans');
                            }}
                          >
                            {(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED'] as TreatmentStatus[]).map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                        <ul style={{ paddingLeft: 18, marginBottom: 0 }}>
                          {plan.sessions.map((s) => (
                            <li key={s.id} style={{ marginTop: 6 }}>
                              Visit {s.sessionNumber}: {s.procedureName} ({s.status})
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                  <form
                    className="card"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const steps = planStepsText.split('\n').map((s) => s.trim()).filter(Boolean);
                      await api.createTreatmentPlan({
                        patientId: chart.patient.id,
                        title: planTitle,
                        sessions: steps.map((proc, idx) => ({
                          sessionNumber: idx + 1,
                          procedureName: proc,
                          toothNumbers: ['46'],
                          status: idx === 0 ? 'IN_PROGRESS' : 'PLANNED',
                        })),
                      });
                      setPlanTitle('');
                      await openPatientWorkspace(chart.patient.id, 'plans');
                      showToast('Treatment plan created!');
                    }}
                  >
                    <h4 style={{ marginTop: 0 }}>Create Multi-Visit Plan</h4>
                    <div style={{ display: 'grid', gap: 10 }}>
                      <input className="input" required placeholder="Plan Title" value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} />
                      <textarea className="textarea" rows={5} value={planStepsText} onChange={(e) => setPlanStepsText(e.target.value)} />
                      <button type="submit" className="doc-btn-teal">Create Plan</button>
                    </div>
                  </form>
                </div>
              )}

              {chartTab === 'details' && (
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Patient Profile</h3>
                  <p><strong>Patient ID:</strong> {chart.patient.patientCode}</p>
                  <p><strong>Mobile:</strong> {chart.patient.mobileNumber}</p>
                  <p><strong>Email:</strong> {chart.patient.email || 'N/A'}</p>
                  <p><strong>Address:</strong> {chart.patient.address || 'N/A'}</p>
                  <p><strong>Allergies:</strong> {chart.patient.allergiesSummary || 'None noted'}</p>
                </div>
              )}
            </div>
          )}

          {/* 4. APPOINTMENTS */}
          {tab === 'appointments' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                <h3 style={{ margin: 0, fontWeight: 800 }}>My Appointments</h3>
                <div className="tabs" style={{ marginBottom: 0 }}>
                  {(['TODAY', 'WEEK', 'MONTH'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`tab-pill ${apptFilter === f ? 'active' : ''}`}
                      style={apptFilter === f ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined}
                      onClick={() => setApptFilter(f)}
                    >
                      {f === 'TODAY' ? 'Today' : f === 'WEEK' ? 'This Week' : 'This Month'}
                    </button>
                  ))}
                </div>
              </div>
              {allAppointments.length === 0 ? (
                <p style={{ color: '#64748b' }}>No appointments found.</p>
              ) : (
                allAppointments.map((a) => (
                  <div key={a.id} className="doc-appt-row">
                    <div>
                      <strong>{a.patientName}</strong> <code>{a.patientCode}</code>
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                        {new Date(a.requestedDate).toLocaleDateString()} • {a.preferredSlotLabel} — {a.chiefComplaint || 'General Visit'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={a.status === 'CONFIRMED' ? 'doc-pill-checked' : 'doc-pill-sched'}>{a.status}</span>
                      <button type="button" className="doc-btn-teal" onClick={() => openPatientWorkspace(a.patientId, 'consultation', a.id)}>
                        Consult
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 5. APPLY FOR LEAVE */}
          {tab === 'leave' && dashboard && (
            <div className="grid-2">
              <form
                className="card"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.createDoctorLeave({
                    startDate: leaveStart,
                    endDate: leaveEnd,
                    reason: `${leaveType}: ${leaveReason}`,
                  });
                  setLeaveReason('');
                  await loadDashboard();
                  showToast('Leave approved and visible to patients & staff!');
                }}
              >
                <div style={{ display: 'grid', gap: 12 }}>
                  <div>
                    <label className="field-label">Leave Type</label>
                    <select className="select" value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
                      <option value="Full Day">Full Day</option>
                      <option value="Half Day">Half Day</option>
                      <option value="Conference">Dental Conference</option>
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label className="field-label">From Date</label>
                      <input className="input" type="date" required value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} />
                    </div>
                    <div>
                      <label className="field-label">To Date</label>
                      <input className="input" type="date" required value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label className="field-label">Reason</label>
                    <textarea className="textarea" rows={3} required placeholder="Reason for leave..." value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} />
                  </div>
                  <button type="submit" className="doc-btn-teal" style={{ justifyContent: 'center', padding: '11px 18px' }}>
                    Apply Leave
                  </button>
                </div>
              </form>

              <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
                <div className="doc-auto-leave-box">
                  <CheckCircle2 size={22} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong style={{ color: '#065f46' }}>Auto-Approved Leave</strong>
                    <div style={{ fontSize: '0.85rem', color: '#047857', marginTop: 3 }}>
                      Your leave will be approved automatically and will be visible to patients and staff.
                    </div>
                  </div>
                </div>

                <div className="card">
                  <h4 style={{ marginTop: 0 }}>Scheduled Leaves</h4>
                  {(dashboard.dentist.leaves || []).map((l) => (
                    <div key={l.id} style={{ padding: '8px 0', borderBottom: '1px solid #e2ecef' }}>
                      <strong>{new Date(l.startDate).toLocaleDateString()} – {new Date(l.endDate).toLocaleDateString()}</strong>
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>{l.reason} ({l.status})</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. REPORTS & 7. PROFILE */}
          {tab === 'reports' && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Select a patient from My Patients to view their Odontogram & Clinical Reports</h3>
              <button type="button" className="doc-btn-teal" onClick={() => setTab('patients')}>
                Go to My Patients
              </button>
            </div>
          )}

          {tab === 'profile' && dashboard && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Dr. {dashboard.dentist.fullName}</h3>
              <p><strong>Registration No:</strong> {dashboard.dentist.registrationNo}</p>
              <p><strong>Specialties:</strong> {dashboard.dentist.specialties.join(', ')}</p>
              <p><strong>Mobile:</strong> {dashboard.dentist.mobileNumber}</p>
              <p><strong>Consultation Slot Duration:</strong> {dashboard.dentist.slotDurationMins} mins</p>
            </div>
          )}
        </main>
      </div>

      {rxStudio.open && chart && (
        <PrescriptionStudio
          mode={rxStudio.mode === 'amend' ? 'amend' : 'create'}
          clinicName={session.user.clinicName}
          doctorName={session.user.fullName}
          patient={chart.patient}
          existingRx={rxStudio.existingRx}
          onClose={() => setRxStudio({ open: false, mode: 'create', existingRx: null })}
          onSaveNew={async (payload) => {
            if (rxStudio.mode === 'consultBuffer') {
              setConsultRxItems(payload.items);
              showToast(`Added ${payload.items.length} medicine(s) to Consultation Rx!`);
              return;
            }
            const res = await api.createPrescription({
              patientId: chart.patient.id,
              items: payload.items,
              notes: payload.notes,
            });
            await openPatientWorkspace(chart.patient.id, 'prescriptions');
            showToast(`Issued ${res.prescription.prescriptionNumber}!`);
          }}
          onSaveAmendment={async (payload) => {
            const res = await api.amendPrescription(payload.prescriptionId, {
              reason: payload.reason,
              items: payload.items,
              notes: payload.notes,
            });
            await openPatientWorkspace(chart.patient.id, 'prescriptions');
            showToast(`Amended ${res.prescription.prescriptionNumber} to v${res.prescription.version}!`);
          }}
        />
      )}

      {toast && (
        <div className="toast">
          <CheckCircle2 size={17} color="#34d399" /> {toast}
        </div>
      )}
    </div>
  );
}
