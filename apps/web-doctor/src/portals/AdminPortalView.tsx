import React, { useEffect, useMemo, useState } from 'react';
import {
  DentalApiClient,
  type AppointmentRecord,
  type AuthSession,
  type DentalVisitRecord,
  type DentistSummary,
  type NotificationItem,
  type PatientProfile,
  type PrescriptionRecord,
} from '@dental/shared';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  Download,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Phone,
  PhoneCall,
  Pill,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { NotificationsPopover } from '../components/NotificationsPopover';
import { PrintableRxModal, type PrintableRxData } from '../components/PrintableRxModal';

type AdminTab =
  | 'dashboard'
  | 'appointments'
  | 'patients'
  | 'billing'
  | 'prescriptions'
  | 'doctors'
  | 'reports'
  | 'settings';

const TREATMENT_BILL_PRESETS: Record<string, Array<{ description: string; amount: number }>> = {
  'Root Canal Treatment (RCT)': [
    { description: 'RCT - Stage 1', amount: 4500 },
    { description: 'Medicines', amount: 850 },
    { description: 'Consultation', amount: 500 },
  ],
  'Dental Consultation & X-Ray': [
    { description: 'Dental Consultation', amount: 500 },
    { description: 'Digital RVG X-Ray', amount: 400 },
  ],
  'Dental Cleaning (Scaling)': [
    { description: 'Ultrasonic Scaling & Polishing', amount: 1500 },
  ],
  'Zirconia Crown Placement': [
    { description: 'Zirconia Crown Lab & Placement', amount: 8500 },
  ],
};

interface AdminPortalViewProps {
  session: AuthSession;
  apiBase: string;
  onLogout: () => void;
}

export function AdminPortalView({ session, apiBase, onLogout }: AdminPortalViewProps) {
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
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [apptFilter, setApptFilter] = useState<'PENDING_CONFIRMATION' | 'CONFIRMED' | 'RESCHEDULED' | 'ALL'>('PENDING_CONFIRMATION');

  // Core Data
  const [dashboard, setDashboard] = useState<{
    stats: Record<string, number>;
    pendingAppointments: AppointmentRecord[];
    todayAppointments: AppointmentRecord[];
  } | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [dentists, setDentists] = useState<DentistSummary[]>([]);
  const [clinicInfo, setClinicInfo] = useState<{
    clinic: Record<string, unknown>;
    branches: Array<Record<string, unknown>>;
    subscription: Record<string, unknown> | null;
  } | null>(null);
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [clinicPrescriptions, setClinicPrescriptions] = useState<PrintableRxData[]>([]);
  const [reports, setReports] = useState<Record<string, unknown> | null>(null);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  // Patient Profile Drill-down
  const [selectedPatientDetail, setSelectedPatientDetail] = useState<{
    patient: PatientProfile;
    visits: DentalVisitRecord[];
    prescriptions: PrescriptionRecord[];
    invoices: Array<Record<string, unknown>>;
  } | null>(null);
  const [profileTab, setProfileTab] = useState<'overview' | 'visits' | 'prescriptions' | 'payments'>('visits');
  const [selectedVisitIdx, setSelectedVisitIdx] = useState(0);

  // Modals
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [printableRx, setPrintableRx] = useState<PrintableRxData | null>(null);
  const [confirmingAppt, setConfirmingAppt] = useState<AppointmentRecord | null>(null);
  const [confirmStart, setConfirmStart] = useState('');
  const [confirmEnd, setConfirmEnd] = useState('');
  const [callLogNotes, setCallLogNotes] = useState('Confirmed timing with patient over call');

  // Walk-in Booking Form
  const [walkIn, setWalkIn] = useState({
    branchId: '',
    patientId: '',
    dentistId: '',
    start: new Date().toISOString().slice(0, 16),
    chiefComplaint: '',
  });

  // Add New Patient Form
  const [patientSearch, setPatientSearch] = useState('');
  const [newPatient, setNewPatient] = useState({
    branchId: '',
    fullName: '',
    mobileNumber: '',
    email: '',
    age: '',
    gender: 'Female',
    dateOfBirth: '',
    address: '',
    primaryDentistId: '',
  });

  // Billing & Payments Builder
  const [billPatientId, setBillPatientId] = useState('');
  const [billPreset, setBillPreset] = useState('Root Canal Treatment (RCT)');
  const [billRows, setBillRows] = useState<Array<{ description: string; amount: number }>>(
    TREATMENT_BILL_PRESETS['Root Canal Treatment (RCT)']
  );
  const [newBillItemName, setNewBillItemName] = useState('');
  const [newBillItemAmount, setNewBillItemAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CASH' | 'CARD' | 'INSURANCE'>('UPI');
  const [amountReceived, setAmountReceived] = useState('5850');

  // Dentist & Branch Forms
  const [newDentist, setNewDentist] = useState({
    branchId: '',
    fullName: '',
    mobileNumber: '',
    registrationNo: '',
    specialties: 'General Dentistry',
    consultationFeeDollars: '500',
    slotDurationMins: '30',
  });
  const [newBranch, setNewBranch] = useState({ name: '', code: '', phone: '', address: '', city: '' });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAll = async () => {
    try {
      const [d, a, p, den, cl, inv, rep, rxs, notifs] = await Promise.all([
        api.getAdminDashboard(),
        api.getAdminAppointments(),
        api.getAdminPatients(patientSearch),
        api.getAdminDentists(),
        api.getAdminClinic(),
        api.getAdminInvoices(),
        api.getOperationalReports(),
        api.getAdminPrescriptions(),
        api.getNotifications(),
      ]);
      setDashboard(d);
      setAppointments(a.appointments);
      setPatients(p.patients);
      setDentists(den.dentists);
      setClinicInfo(cl);
      setInvoices(inv.invoices);
      setReports(rep);
      setClinicPrescriptions(rxs.prescriptions);
      setNotifications(notifs.notifications);

      if (cl.branches[0]) {
        const bId = String(cl.branches[0].id);
        setNewPatient((prev) => ({ ...prev, branchId: prev.branchId || bId }));
        setNewDentist((prev) => ({ ...prev, branchId: prev.branchId || bId }));
        setWalkIn((prev) => ({ ...prev, branchId: prev.branchId || bId }));
      }
      if (p.patients[0]) {
        setBillPatientId((prev) => prev || p.patients[0].id);
        setWalkIn((prev) => ({ ...prev, patientId: prev.patientId || p.patients[0].id }));
      }
      if (den.dentists[0]) {
        setWalkIn((prev) => ({ ...prev, dentistId: prev.dentistId || den.dentists[0].id }));
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 10000);
    return () => clearInterval(timer);
  }, [session.accessToken]);

  const openPatientProfile = async (patientId: string, initialSubTab: typeof profileTab = 'visits') => {
    try {
      const detail = await api.getAdminPatientDetail(patientId);
      setSelectedPatientDetail(detail);
      setProfileTab(initialSubTab);
      setSelectedVisitIdx(0);
      setTab('patients');
      setSidebarOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const handleConfirmAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmingAppt) return;
    setError('');
    try {
      await api.confirmAdminAppointment(confirmingAppt.id, {
        scheduledStart: new Date(confirmStart).toISOString(),
        scheduledEnd: new Date(confirmEnd).toISOString(),
        callLogNotes,
      });
      setConfirmingAppt(null);
      await loadAll();
      showToast('Appointment confirmed & patient notified!');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const firstName = session.user.fullName.split(' ')[0];
  const initials = session.user.fullName.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  const pendingCount = appointments.filter((a) => a.status === 'PENDING_CONFIRMATION').length;
  const filteredAppts =
    apptFilter === 'ALL' ? appointments : appointments.filter((a) => a.status === apptFilter);

  const billTotal = billRows.reduce((s, r) => s + r.amount, 0);
  const selectedBillPatient = patients.find((p) => p.id === billPatientId) || patients[0];

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { id: 'appointments', label: 'Appointments', icon: <Calendar size={17} />, badge: pendingCount },
    { id: 'patients', label: 'Patients', icon: <Users size={17} /> },
    { id: 'billing', label: 'Billing & Payments', icon: <CreditCard size={17} /> },
    { id: 'prescriptions', label: 'Prescriptions', icon: <Pill size={17} /> },
    { id: 'doctors', label: 'Doctors', icon: <UserPlus size={17} /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 size={17} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={17} /> },
  ];

  const clinicData = clinicInfo?.clinic as Record<string, string> | undefined;

  return (
    <div className="doc-shell">
      <aside className={`doc-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="doc-brand-row">
          <svg width="30" height="28" viewBox="0 0 80 72" fill="none" aria-hidden="true">
            <path d="M23 14C14 14 10 22 10 31C10 42 15 51 18 59C20 64 23 66 26 66C29.5 66 31.5 59 34.5 53C36.5 49 43.5 49 45.5 53C48.5 59 50.5 66 54 66C57 66 60 64 62 59C65 51 70 42 70 31C70 22 66 14 57 14C50 14 45 18 40 18C35 18 30 14 23 14Z" stroke="#ffffff" strokeWidth="5" />
          </svg>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', lineHeight: 1.1 }}>SmileCare</div>
            <div style={{ fontSize: '0.72rem', color: '#a7f3d0' }}>{session.user.clinicName}</div>
          </div>
        </div>

        <div className="doc-profile-box">
          <div className="doc-avatar-lg">{initials}</div>
          <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{session.user.fullName}</div>
          <div style={{ fontSize: '0.74rem', color: '#a7f3d0', marginTop: 2 }}>
            {session.user.role === 'RECEPTION_STAFF' ? 'Reception / Front Desk' : 'Admin / Reception'}
          </div>
        </div>

        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`doc-nav-btn ${tab === item.id ? 'active' : ''}`}
            style={{ justifyContent: 'space-between' }}
            onClick={async () => {
              setTab(item.id);
              setSelectedPatientDetail(null);
              setSidebarOpen(false);
              if (item.id === 'settings') {
                try {
                  setAuditLogs((await api.getAuditLogs()).logs);
                } catch {
                  // reception staff may not view clinic audit logs
                }
              }
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              {item.icon}
              <span>{item.label}</span>
            </span>
            {item.badge !== undefined && item.badge > 0 && (
              <span className="nav-count">{item.badge}</span>
            )}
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
                {tab === 'dashboard' && 'Admin Dashboard'}
                {tab === 'appointments' && 'Appointment Requests'}
                {tab === 'patients' && (selectedPatientDetail ? 'Patient Profile' : 'Patients Directory')}
                {tab === 'billing' && 'Billing & Payments'}
                {tab === 'prescriptions' && 'Clinic Prescriptions'}
                {tab === 'doctors' && 'Doctors & Schedules'}
                {tab === 'reports' && 'Operational Reports'}
                {tab === 'settings' && 'Clinic Settings & Branches'}
              </h1>
              <div className="doc-subtitle">
                {tab === 'dashboard' && `Welcome back, ${firstName}!`}
                {tab === 'appointments' && 'Review requests, call patients & lock confirmed timings'}
                {tab === 'patients' && (selectedPatientDetail ? selectedPatientDetail.patient.fullName : 'Register patients & manage dentist allocation')}
                {tab === 'billing' && 'Generate itemized dental bills & collect payments'}
                {tab === 'prescriptions' && 'View and print immutable digital prescriptions'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {tab === 'appointments' && (
              <button type="button" className="doc-btn-teal" onClick={() => setShowWalkInModal(true)}>
                <Plus size={15} /> Book Walk-in Appointment
              </button>
            )}
            {tab === 'patients' && !selectedPatientDetail && (
              <button type="button" className="doc-btn-teal" onClick={() => setShowAddPatient(true)}>
                <UserPlus size={15} /> Add New Patient
              </button>
            )}
            <span className="doc-date-pill">
              {new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
            <NotificationsPopover
              notifications={notifications}
              open={showNotifs}
              onToggle={() => setShowNotifs((o) => !o)}
              onMarkRead={async (id) => {
                await api.markNotificationRead(id);
                await loadAll();
              }}
              onRefresh={loadAll}
            />
          </div>
        </header>

        <main className="main-area">
          {error && <div className="alert alert-error">{error}</div>}

          {/* 1. ADMIN DASHBOARD */}
          {tab === 'dashboard' && dashboard && (
            <>
              <div className="doc-kpi-grid">
                <div className="doc-kpi-card">
                  <Calendar size={22} color="#0d6e70" />
                  <div className="doc-kpi-num">{dashboard.stats.todayConfirmed}</div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>Today's Appointments</div>
                </div>
                <div className="doc-kpi-card">
                  <Users size={22} color="#0d6e70" />
                  <div className="doc-kpi-num">{dashboard.stats.pendingConfirmations}</div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>Appointment Requests</div>
                </div>
                <div className="doc-kpi-card">
                  <UserPlus size={22} color="#7c3aed" />
                  <div className="doc-kpi-num">{dashboard.stats.totalPatients}</div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>Total Patients</div>
                </div>
                <div className="doc-kpi-card">
                  <IndianRupee size={22} color="#d97706" />
                  <div className="doc-kpi-num">₹{(dashboard.stats.totalRevenueCents / 100).toLocaleString()}</div>
                  <div style={{ color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>Today's Collection</div>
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
                    <p style={{ color: '#64748b' }}>No confirmed appointments today.</p>
                  ) : (
                    dashboard.todayAppointments.map((a) => (
                      <div key={a.id} className="doc-appt-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <strong style={{ minWidth: 72, fontSize: '0.86rem' }}>
                            {a.scheduledStart
                              ? new Date(a.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : a.preferredSlotLabel}
                          </strong>
                          <div>
                            <div style={{ fontWeight: 700 }}>{a.patientName}</div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Dr. {a.dentistName}</div>
                          </div>
                        </div>
                        <span className={a.status === 'CONFIRMED' ? 'doc-pill-checked' : 'doc-pill-sched'}>
                          {a.status === 'CONFIRMED' ? 'Confirmed' : a.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0, fontWeight: 800 }}>Quick Actions</h3>
                  <div className="doc-quick-grid">
                    <button type="button" className="doc-quick-tile" onClick={() => setShowAddPatient(true)}>
                      <UserPlus size={24} color="#0d6e70" />
                      <span>Add New Patient</span>
                    </button>
                    <button type="button" className="doc-quick-tile" onClick={() => setShowWalkInModal(true)}>
                      <CalendarPlus size={24} color="#0d6e70" />
                      <span>Book Appointment</span>
                    </button>
                    <button type="button" className="doc-quick-tile" onClick={() => setTab('billing')}>
                      <IndianRupee size={24} color="#0d6e70" />
                      <span>Collect Payment</span>
                    </button>
                    <button type="button" className="doc-quick-tile" onClick={() => setTab('prescriptions')}>
                      <Printer size={24} color="#0d6e70" />
                      <span>Print Prescription</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 2. APPOINTMENT REQUESTS */}
          {tab === 'appointments' && (
            <div className="card">
              <div className="tabs">
                {([
                  { id: 'PENDING_CONFIRMATION', label: `Requests (${pendingCount})` },
                  { id: 'CONFIRMED', label: 'Confirmed' },
                  { id: 'RESCHEDULED', label: 'Rescheduled' },
                  { id: 'ALL', label: 'All Appointments' },
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`tab-pill ${apptFilter === f.id ? 'active' : ''}`}
                    style={apptFilter === f.id ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined}
                    onClick={() => setApptFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Requested Date & Time</th>
                      <th>Service / Reason</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAppts.map((a) => {
                      const pInit = (a.patientName || 'P').split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
                      return (
                        <tr key={a.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div className="doc-avatar-sm">{pInit}</div>
                              <div>
                                <strong>{a.patientName}</strong>
                                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{a.patientCode}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            {a.scheduledStart
                              ? `${new Date(a.scheduledStart).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date(a.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                              : `${new Date(a.requestedDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${a.preferredSlotLabel}`}
                          </td>
                          <td>{a.chiefComplaint || `Dr. ${a.dentistName}`}</td>
                          <td>
                            {a.status === 'PENDING_CONFIRMATION' ? (
                              <span className="badge badge-amber">• New</span>
                            ) : (
                              <span className="doc-pill-checked">{a.status}</span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              {a.status === 'PENDING_CONFIRMATION' && (
                                <button
                                  type="button"
                                  className="doc-btn-teal"
                                  style={{ padding: '6px 12px' }}
                                  onClick={() => {
                                    setConfirmingAppt(a);
                                    const isoDate = new Date(a.requestedDate).toISOString().slice(0, 10);
                                    setConfirmStart(`${isoDate}T10:00`);
                                    setConfirmEnd(`${isoDate}T10:30`);
                                  }}
                                >
                                  Accept
                                </button>
                              )}
                              {a.patientMobile && (
                                <a
                                  href={`tel:${a.patientMobile}`}
                                  className="btn btn-secondary btn-sm"
                                  style={{ textDecoration: 'none' }}
                                >
                                  <PhoneCall size={13} /> Call
                                </a>
                              )}
                              {['CONFIRMED', 'RESCHEDULED'].includes(a.status) && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={async () => {
                                    await api.updateAdminAppointmentStatus(a.id, { status: 'COMPLETED' });
                                    await loadAll();
                                    showToast('Appointment marked Completed');
                                  }}
                                >
                                  Complete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. PATIENTS DIRECTORY & PATIENT PROFILE DRILL-DOWN */}
          {tab === 'patients' && !selectedPatientDetail && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontWeight: 800 }}>Registered Clinic Patients</h3>
                <div style={{ display: 'flex', gap: 8, minWidth: 300 }}>
                  <input
                    className="input"
                    placeholder="Search ID, name or mobile..."
                    value={patientSearch}
                    onChange={async (e) => {
                      setPatientSearch(e.target.value);
                      setPatients((await api.getAdminPatients(e.target.value)).patients);
                    }}
                  />
                  <button type="button" className="doc-btn-teal" onClick={() => setShowAddPatient(true)}>
                    <Plus size={15} /> Add Patient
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
                      <th>Primary Dentist</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patients.map((p) => {
                      const pInit = p.fullName.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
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
                          <td>{p.age ?? '--'} Y / {p.gender?.[0] ?? '-'}</td>
                          <td>{p.mobileNumber}</td>
                          <td>
                            <select
                              className="select"
                              style={{ maxWidth: 220 }}
                              value={p.primaryDentistId || ''}
                              onChange={async (e) => {
                                await api.assignPatientDentist(p.id, {
                                  primaryDentistId: e.target.value,
                                  reason: 'Admin allocation',
                                });
                                await loadAll();
                                showToast(`Assigned primary dentist for ${p.fullName}`);
                              }}
                            >
                              <option value="">Unassigned</option>
                              {dentists.map((d) => (
                                <option key={d.id} value={d.id}>Dr. {d.fullName}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <button type="button" className="doc-btn-teal" onClick={() => openPatientProfile(p.id)}>
                              View Profile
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

          {tab === 'patients' && selectedPatientDetail && (
            <div style={{ display: 'grid', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedPatientDetail(null)}>
                  <ArrowLeft size={15} /> Back to Patients
                </button>
                <button
                  type="button"
                  className="doc-btn-teal"
                  onClick={() => {
                    setWalkIn((w) => ({ ...w, patientId: selectedPatientDetail.patient.id }));
                    setShowWalkInModal(true);
                  }}
                >
                  <Plus size={15} /> Book Consultation
                </button>
              </div>

              <div className="admin-profile-grid">
                <div className="card" style={{ alignSelf: 'start' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <div className="doc-avatar-sm" style={{ width: 48, height: 48, fontSize: '1rem' }}>
                      {selectedPatientDetail.patient.fullName.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <strong style={{ fontSize: '1.05rem' }}>{selectedPatientDetail.patient.fullName}</strong>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{selectedPatientDetail.patient.patientCode}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                    <span className="badge">{selectedPatientDetail.patient.gender || 'N/A'}</span>
                    <span className="badge">{selectedPatientDetail.patient.age ?? '--'} Years</span>
                  </div>
                  <div style={{ display: 'grid', gap: 6, fontSize: '0.84rem', color: '#475569', paddingBottom: 12, borderBottom: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Phone size={14} /> {selectedPatientDetail.patient.mobileNumber}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={14} /> {selectedPatientDetail.patient.email || 'No email'}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={14} /> {selectedPatientDetail.patient.address || 'No address'}</div>
                  </div>

                  <div style={{ display: 'grid', gap: 4, marginTop: 12 }}>
                    {([
                      { id: 'overview', label: 'Overview' },
                      { id: 'visits', label: `Visit History (${selectedPatientDetail.visits.length})` },
                      { id: 'prescriptions', label: `Prescriptions (${selectedPatientDetail.prescriptions.length})` },
                      { id: 'payments', label: `Payments (${selectedPatientDetail.invoices.length})` },
                    ] as const).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`tab-pill ${profileTab === t.id ? 'active' : ''}`}
                        style={{
                          textAlign: 'left',
                          borderRadius: 10,
                          ...(profileTab === t.id ? { background: '#e6f4f4', color: '#0d6e70', borderColor: '#0d6e70' } : {}),
                        }}
                        onClick={() => setProfileTab(t.id)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="card">
                  <div className="tabs">
                    <button type="button" className={`tab-pill ${profileTab === 'overview' ? 'active' : ''}`} style={profileTab === 'overview' ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined} onClick={() => setProfileTab('overview')}>Overview</button>
                    <button type="button" className={`tab-pill ${profileTab === 'visits' ? 'active' : ''}`} style={profileTab === 'visits' ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined} onClick={() => setProfileTab('visits')}>Visit History ({selectedPatientDetail.visits.length})</button>
                    <button type="button" className={`tab-pill ${profileTab === 'prescriptions' ? 'active' : ''}`} style={profileTab === 'prescriptions' ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined} onClick={() => setProfileTab('prescriptions')}>Prescriptions</button>
                    <button type="button" className={`tab-pill ${profileTab === 'payments' ? 'active' : ''}`} style={profileTab === 'payments' ? { background: '#0d6e70', borderColor: '#0d6e70' } : undefined} onClick={() => setProfileTab('payments')}>Payments</button>
                  </div>

                  {profileTab === 'overview' && (
                    <div style={{ display: 'grid', gap: 12 }}>
                      <div>
                        <label className="field-label">Primary Assigned Dentist</label>
                        <select
                          className="select"
                          style={{ maxWidth: 320 }}
                          value={selectedPatientDetail.patient.primaryDentistId || ''}
                          onChange={async (e) => {
                            await api.assignPatientDentist(selectedPatientDetail.patient.id, {
                              primaryDentistId: e.target.value,
                              reason: 'Admin profile transfer',
                            });
                            await openPatientProfile(selectedPatientDetail.patient.id, 'overview');
                            showToast('Primary dentist updated!');
                          }}
                        >
                          <option value="">Unassigned</option>
                          {dentists.map((d) => (
                            <option key={d.id} value={d.id}>Dr. {d.fullName}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <strong>Allergies:</strong> {selectedPatientDetail.patient.allergiesSummary || 'None noted'}
                      </div>
                    </div>
                  )}

                  {profileTab === 'visits' && (
                    selectedPatientDetail.visits.length === 0 ? (
                      <p style={{ color: '#64748b' }}>No visits recorded yet.</p>
                    ) : (
                      <div className="grid-2">
                        <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
                          {selectedPatientDetail.visits.map((v, idx) => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => setSelectedVisitIdx(idx)}
                              style={{
                                textAlign: 'left',
                                padding: 12,
                                borderRadius: 12,
                                border: '1.5px solid',
                                borderColor: selectedVisitIdx === idx ? '#0d6e70' : '#e2e8f0',
                                background: selectedVisitIdx === idx ? '#e6f4f4' : '#ffffff',
                                cursor: 'pointer',
                              }}
                            >
                              <strong>{new Date(v.visitDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                              <div style={{ fontSize: '0.84rem', color: '#334155' }}>{v.diagnosis || v.chiefComplaint}</div>
                            </button>
                          ))}
                        </div>

                        {(() => {
                          const activeVisit = selectedPatientDetail.visits[selectedVisitIdx];
                          if (!activeVisit) return null;
                          const rx = activeVisit.prescriptions?.[0];
                          const rxItems = rx
                            ? (rx.amendments.length > 0 ? rx.amendments[rx.amendments.length - 1].amendedItemsJson : rx.items)
                            : [];
                          return (
                            <div style={{ background: '#f8fbfc', borderRadius: 14, padding: 16, border: '1px solid #e2e8f0' }}>
                              <h4 style={{ marginTop: 0 }}>
                                Visit Details – {new Date(activeVisit.visitDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </h4>
                              <p style={{ fontSize: '0.86rem', margin: '4px 0' }}><strong>Consulted By:</strong> Dr. {activeVisit.dentistName}</p>
                              <p style={{ fontSize: '0.86rem', margin: '4px 0' }}><strong>Diagnosis:</strong> {activeVisit.diagnosis || activeVisit.chiefComplaint}</p>
                              <p style={{ fontSize: '0.86rem', margin: '4px 0' }}><strong>Treatment:</strong> {activeVisit.recommendedTreatment || 'Routine dental care'}</p>

                              {rxItems.length > 0 && (
                                <div style={{ marginTop: 10 }}>
                                  <strong style={{ fontSize: '0.86rem' }}>Prescription</strong>
                                  {rxItems.map((m, i) => (
                                    <div key={i} style={{ fontSize: '0.82rem', color: '#334155', marginTop: 4 }}>
                                      <strong>{m.medicineName} {m.dosage}</strong> — {m.frequency} • {m.duration}
                                    </div>
                                  ))}
                                </div>
                              )}

                              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                                {rx && (
                                  <>
                                    <button
                                      type="button"
                                      className="doc-btn-teal"
                                      onClick={() =>
                                        setPrintableRx({
                                          ...rx,
                                          patientName: selectedPatientDetail.patient.fullName,
                                          patientCode: selectedPatientDetail.patient.patientCode,
                                          patientAge: selectedPatientDetail.patient.age,
                                          patientGender: selectedPatientDetail.patient.gender,
                                        })
                                      }
                                    >
                                      <Printer size={14} /> Print Prescription
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() =>
                                        setPrintableRx({
                                          ...rx,
                                          patientName: selectedPatientDetail.patient.fullName,
                                          patientCode: selectedPatientDetail.patient.patientCode,
                                          patientAge: selectedPatientDetail.patient.age,
                                          patientGender: selectedPatientDetail.patient.gender,
                                        })
                                      }
                                    >
                                      <Download size={14} /> Download
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )
                  )}

                  {profileTab === 'prescriptions' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      {selectedPatientDetail.prescriptions.map((rx) => (
                        <div key={rx.id} className="doc-appt-row">
                          <div>
                            <strong>{rx.prescriptionNumber} (v{rx.version})</strong>
                            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                              Dr. {rx.dentistName} • {new Date(rx.issuedAt).toLocaleDateString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="doc-btn-teal"
                            onClick={() =>
                              setPrintableRx({
                                ...rx,
                                patientName: selectedPatientDetail.patient.fullName,
                                patientCode: selectedPatientDetail.patient.patientCode,
                                patientAge: selectedPatientDetail.patient.age,
                                patientGender: selectedPatientDetail.patient.gender,
                              })
                            }
                          >
                            <Printer size={14} /> Print / View
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {profileTab === 'payments' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      {selectedPatientDetail.invoices.map((inv) => (
                        <div key={String(inv.id)} className="doc-appt-row">
                          <div>
                            <strong>{String(inv.invoiceNumber)}</strong>
                            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{String(inv.status)}</div>
                          </div>
                          <strong>₹{(Number(inv.paidCents) / 100).toFixed(0)} / ₹{(Number(inv.totalCents) / 100).toFixed(0)}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 4. BILLING & PAYMENTS */}
          {tab === 'billing' && (
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className="doc-avatar-sm">
                      {(selectedBillPatient?.fullName || 'P').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <select
                        className="select"
                        style={{ fontWeight: 700 }}
                        value={billPatientId}
                        onChange={(e) => setBillPatientId(e.target.value)}
                      >
                        {patients.map((p) => (
                          <option key={p.id} value={p.id}>{p.fullName} ({p.patientCode})</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {selectedBillPatient && (
                    <button type="button" className="doc-btn-teal" onClick={() => openPatientProfile(selectedBillPatient.id, 'payments')}>
                      View History
                    </button>
                  )}
                </div>

                <div className="grid-2">
                  <div style={{ background: '#f8fbfc', padding: 16, borderRadius: 14, border: '1px solid #e2e8f0' }}>
                    <h4 style={{ marginTop: 0 }}>Add Bill</h4>
                    <label className="field-label">Visit / Treatment Preset</label>
                    <select
                      className="select"
                      style={{ marginBottom: 12 }}
                      value={billPreset}
                      onChange={(e) => {
                        setBillPreset(e.target.value);
                        const preset = TREATMENT_BILL_PRESETS[e.target.value];
                        if (preset) {
                          setBillRows(preset);
                          setAmountReceived(String(preset.reduce((s, r) => s + r.amount, 0)));
                        }
                      }}
                    >
                      {Object.keys(TREATMENT_BILL_PRESETS).map((k) => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>

                    <table>
                      <thead><tr><th>Service / Item</th><th>Amount (₹)</th><th></th></tr></thead>
                      <tbody>
                        {billRows.map((row, idx) => (
                          <tr key={idx}>
                            <td>
                              <input
                                className="input"
                                style={{ padding: '5px 8px' }}
                                value={row.description}
                                onChange={(e) =>
                                  setBillRows((prev) => prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)))
                                }
                              />
                            </td>
                            <td>
                              <input
                                className="input"
                                type="number"
                                style={{ padding: '5px 8px', width: 100 }}
                                value={row.amount}
                                onChange={(e) =>
                                  setBillRows((prev) => prev.map((r, i) => (i === idx ? { ...r, amount: Number(e.target.value || 0) } : r)))
                                }
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer' }}
                                onClick={() => setBillRows((prev) => prev.filter((_, i) => i !== idx))}
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <input className="input" placeholder="Add service item..." value={newBillItemName} onChange={(e) => setNewBillItemName(e.target.value)} />
                      <input className="input" type="number" style={{ width: 110 }} placeholder="₹" value={newBillItemAmount} onChange={(e) => setNewBillItemAmount(e.target.value)} />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          if (!newBillItemName.trim()) return;
                          const next = [...billRows, { description: newBillItemName.trim(), amount: Number(newBillItemAmount || 0) }];
                          setBillRows(next);
                          setAmountReceived(String(next.reduce((s, r) => s + r.amount, 0)));
                          setNewBillItemName('');
                          setNewBillItemAmount('');
                        }}
                      >
                        + Add Item
                      </button>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, paddingTop: 10, borderTop: '1px solid #cbd5e1', fontSize: '1.08rem', fontWeight: 800 }}>
                      <span>Total Amount</span>
                      <span>₹{billTotal.toLocaleString()}</span>
                    </div>
                  </div>

                  <div style={{ background: '#f8fbfc', padding: 16, borderRadius: 14, border: '1px solid #e2e8f0', display: 'grid', gap: 12, alignContent: 'start' }}>
                    <h4 style={{ margin: 0 }}>Payment</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <label className="field-label">Payment Mode *</label>
                        <select className="select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'UPI' | 'CASH' | 'CARD' | 'INSURANCE')}>
                          <option value="UPI">UPI</option>
                          <option value="CASH">Cash</option>
                          <option value="CARD">Card</option>
                          <option value="INSURANCE">Insurance</option>
                        </select>
                      </div>
                      <div>
                        <label className="field-label">Amount Received (₹) *</label>
                        <input className="input" type="number" value={amountReceived} onChange={(e) => setAmountReceived(e.target.value)} />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
                      <button
                        type="button"
                        className="doc-btn-teal"
                        disabled={!billPatientId || billRows.length === 0}
                        onClick={async () => {
                          setError('');
                          try {
                            const invRes = await api.createAdminInvoice({
                              patientId: billPatientId,
                              items: billRows.map((r) => ({
                                description: r.description,
                                quantity: 1,
                                unitPriceCents: Math.round(r.amount * 100),
                              })),
                            });
                            const invId = String((invRes.invoice as Record<string, unknown>).id);
                            const paidCents = Math.round(Number(amountReceived || 0) * 100);
                            if (paidCents > 0) {
                              await api.recordInvoicePayment(invId, {
                                amountCents: paidCents,
                                method: paymentMethod,
                                reference: `${paymentMethod}-${Date.now().toString().slice(-5)}`,
                              });
                            }
                            await loadAll();
                            showToast('Invoice saved & payment collected!');
                          } catch (err) {
                            setError((err as Error).message);
                          }
                        }}
                      >
                        Save & Collect Payment
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                        <Printer size={14} /> Print Receipt
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0, fontWeight: 800 }}>Clinic Invoices ({invoices.length})</h3>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Invoice #</th><th>Status</th><th>Total</th><th>Paid</th></tr></thead>
                    <tbody>
                      {invoices.map((inv) => (
                        <tr key={String(inv.id)}>
                          <td><code>{String(inv.invoiceNumber)}</code></td>
                          <td><span className="doc-pill-checked">{String(inv.status)}</span></td>
                          <td>₹{(Number(inv.totalCents) / 100).toLocaleString()}</td>
                          <td>₹{(Number(inv.paidCents) / 100).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. PRESCRIPTIONS */}
          {tab === 'prescriptions' && (
            <div className="card">
              <h3 style={{ marginTop: 0, fontWeight: 800 }}>Clinic Digital Prescriptions</h3>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Rx #</th><th>Patient</th><th>Dentist</th><th>Date</th><th>Version</th><th>Action</th></tr></thead>
                  <tbody>
                    {clinicPrescriptions.map((rx) => (
                      <tr key={rx.id}>
                        <td><code>{rx.prescriptionNumber}</code></td>
                        <td><strong>{rx.patientName}</strong> ({rx.patientCode})</td>
                        <td>Dr. {rx.dentistName}</td>
                        <td>{new Date(rx.issuedAt).toLocaleDateString()}</td>
                        <td><span className="badge badge-teal">v{rx.version}</span></td>
                        <td>
                          <button type="button" className="doc-btn-teal" onClick={() => setPrintableRx(rx)}>
                            <Printer size={14} /> Print Prescription
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. DOCTORS */}
          {tab === 'doctors' && (
            <div className="grid-2">
              <div className="card">
                <h3 style={{ marginTop: 0, fontWeight: 800 }}>Onboard Dentist</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError('');
                    try {
                      await api.createAdminDentist({
                        branchId: newDentist.branchId,
                        fullName: newDentist.fullName,
                        mobileNumber: newDentist.mobileNumber,
                        registrationNo: newDentist.registrationNo,
                        specialties: newDentist.specialties.split(',').map((s) => s.trim()),
                        consultationFeeCents: Math.round(Number(newDentist.consultationFeeDollars) * 100),
                        slotDurationMins: Number(newDentist.slotDurationMins),
                      });
                      setNewDentist((d) => ({ ...d, fullName: '', mobileNumber: '', registrationNo: '' }));
                      await loadAll();
                      showToast('Dentist onboarded!');
                    } catch (err) {
                      setError((err as Error).message);
                    }
                  }}
                  style={{ display: 'grid', gap: 10 }}
                >
                  <input className="input" required placeholder="Doctor Full Name" value={newDentist.fullName} onChange={(e) => setNewDentist({ ...newDentist, fullName: e.target.value })} />
                  <input className="input" required placeholder="Mobile Number" value={newDentist.mobileNumber} onChange={(e) => setNewDentist({ ...newDentist, mobileNumber: e.target.value })} />
                  <input className="input" required placeholder="Registration No." value={newDentist.registrationNo} onChange={(e) => setNewDentist({ ...newDentist, registrationNo: e.target.value })} />
                  <input className="input" required placeholder="Specialties (comma separated)" value={newDentist.specialties} onChange={(e) => setNewDentist({ ...newDentist, specialties: e.target.value })} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input className="input" type="number" placeholder="Fee (₹)" value={newDentist.consultationFeeDollars} onChange={(e) => setNewDentist({ ...newDentist, consultationFeeDollars: e.target.value })} />
                    <input className="input" type="number" placeholder="Slot (mins)" value={newDentist.slotDurationMins} onChange={(e) => setNewDentist({ ...newDentist, slotDurationMins: e.target.value })} />
                  </div>
                  <button className="doc-btn-teal" type="submit">Create Dentist Account</button>
                </form>
              </div>
              <div className="card">
                <h3 style={{ marginTop: 0, fontWeight: 800 }}>Clinic Dentists ({dentists.length})</h3>
                {dentists.map((d) => (
                  <div key={d.id} style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>Dr. {d.fullName}</strong>
                      <span className="badge badge-teal">{d.slotDurationMins} min slots</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
                      Reg: {d.registrationNo} • {d.specialties.join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. REPORTS */}
          {tab === 'reports' && (
            <div className="card">
              <h3 style={{ marginTop: 0, fontWeight: 800 }}>Operational Reports & Dentist Utilization</h3>
              <pre style={{ background: '#f8fbfc', padding: 14, borderRadius: 12, overflow: 'auto', fontSize: '0.84rem' }}>
                {JSON.stringify(reports, null, 2)}
              </pre>
            </div>
          )}

          {/* 8. SETTINGS */}
          {tab === 'settings' && clinicInfo && (
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="grid-2">
                <div className="card">
                  <h3 style={{ marginTop: 0, fontWeight: 800 }}>Branches ({clinicInfo.branches.length})</h3>
                  {clinicInfo.branches.map((b) => (
                    <div key={String(b.id)} style={{ padding: 10, borderBottom: '1px solid #e2e8f0' }}>
                      <strong>{String(b.name)}</strong> (<code>{String(b.code)}</code>)
                      <div style={{ fontSize: '0.84rem', color: '#64748b' }}>{String(b.address)}, {String(b.city)}</div>
                    </div>
                  ))}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await api.createBranch(newBranch);
                      setNewBranch({ name: '', code: '', phone: '', address: '', city: '' });
                      await loadAll();
                      showToast('Branch added!');
                    }}
                    style={{ display: 'grid', gap: 8, marginTop: 14 }}
                  >
                    <input className="input" required placeholder="Branch Name" value={newBranch.name} onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })} />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <input className="input" required placeholder="Branch Code" value={newBranch.code} onChange={(e) => setNewBranch({ ...newBranch, code: e.target.value })} />
                      <input className="input" required placeholder="City" value={newBranch.city} onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })} />
                    </div>
                    <input className="input" required placeholder="Phone" value={newBranch.phone} onChange={(e) => setNewBranch({ ...newBranch, phone: e.target.value })} />
                    <input className="input" required placeholder="Address" value={newBranch.address} onChange={(e) => setNewBranch({ ...newBranch, address: e.target.value })} />
                    <button className="doc-btn-teal" type="submit">Add Clinic Branch</button>
                  </form>
                </div>
                <div className="card">
                  <h3 style={{ marginTop: 0, fontWeight: 800 }}>SaaS Subscription Plan</h3>
                  <pre style={{ background: '#f8fbfc', padding: 12, borderRadius: 10, overflow: 'auto', fontSize: '0.82rem' }}>
                    {JSON.stringify(clinicInfo.subscription, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0, fontWeight: 800 }}>
                  <ShieldCheck size={18} style={{ verticalAlign: 'middle' }} /> Immutable Clinic Audit Trail
                </h3>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Timestamp</th><th>Action</th><th>Actor Role</th><th>Entity</th></tr></thead>
                    <tbody>
                      {auditLogs.map((log) => (
                        <tr key={String(log.id)}>
                          <td>{new Date(String(log.createdAt)).toLocaleString()}</td>
                          <td><code>{String(log.action)}</code></td>
                          <td>{String(log.actorRole || 'SYSTEM')}</td>
                          <td>{String(log.entityType)} ({String(log.entityId).slice(0, 8)}…)</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ADD NEW PATIENT MODAL */}
      {showAddPatient && (
        <div className="modal-backdrop" onClick={() => setShowAddPatient(false)}>
          <form
            className="card"
            style={{ width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                const res = await api.registerAdminPatient({
                  branchId: newPatient.branchId,
                  fullName: newPatient.fullName,
                  mobileNumber: newPatient.mobileNumber,
                  email: newPatient.email || undefined,
                  age: newPatient.age ? Number(newPatient.age) : undefined,
                  gender: newPatient.gender.toUpperCase(),
                  dateOfBirth: newPatient.dateOfBirth || undefined,
                  address: newPatient.address || undefined,
                  primaryDentistId: newPatient.primaryDentistId || undefined,
                });
                setShowAddPatient(false);
                setNewPatient((p) => ({ ...p, fullName: '', mobileNumber: '', email: '', age: '', dateOfBirth: '', address: '' }));
                await loadAll();
                showToast(`Registered ${res.patient.fullName} (${res.patient.patientCode})!`);
              } catch (err) {
                setError((err as Error).message);
              }
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontWeight: 800 }}>Add New Patient</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddPatient(false)}><X size={15} /></button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <strong style={{ fontSize: '0.88rem', color: '#0d6e70' }}>Basic Details</strong>
              <div>
                <label className="field-label">Full Name *</label>
                <input className="input" required value={newPatient.fullName} onChange={(e) => setNewPatient({ ...newPatient, fullName: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label className="field-label">Phone Number *</label>
                  <input className="input" required value={newPatient.mobileNumber} onChange={(e) => setNewPatient({ ...newPatient, mobileNumber: e.target.value })} />
                </div>
                <div>
                  <label className="field-label">Email</label>
                  <input className="input" type="email" value={newPatient.email} onChange={(e) => setNewPatient({ ...newPatient, email: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 8 }}>
                <div>
                  <label className="field-label">Age *</label>
                  <input className="input" type="number" value={newPatient.age} onChange={(e) => setNewPatient({ ...newPatient, age: e.target.value })} />
                </div>
                <div>
                  <label className="field-label">Gender *</label>
                  <select className="select" value={newPatient.gender} onChange={(e) => setNewPatient({ ...newPatient, gender: e.target.value })}>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="field-label">DOB</label>
                  <input className="input" type="date" value={newPatient.dateOfBirth} onChange={(e) => setNewPatient({ ...newPatient, dateOfBirth: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="field-label">Address</label>
                <textarea className="textarea" rows={2} value={newPatient.address} onChange={(e) => setNewPatient({ ...newPatient, address: e.target.value })} />
              </div>

              <strong style={{ fontSize: '0.88rem', color: '#0d6e70', marginTop: 4 }}>Clinical Allocation</strong>
              <div>
                <label className="field-label">Assign to Doctor</label>
                <select className="select" value={newPatient.primaryDentistId} onChange={(e) => setNewPatient({ ...newPatient, primaryDentistId: e.target.value })}>
                  <option value="">Select Primary Dentist...</option>
                  {dentists.map((d) => (
                    <option key={d.id} value={d.id}>Dr. {d.fullName}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddPatient(false)}>Cancel</button>
                <button type="submit" className="doc-btn-teal">Save Patient</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* WALK-IN BOOKING MODAL */}
      {showWalkInModal && (
        <div className="modal-backdrop" onClick={() => setShowWalkInModal(false)}>
          <form
            className="card"
            style={{ width: '100%', maxWidth: 480 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                const startDt = new Date(walkIn.start);
                const endDt = new Date(startDt.getTime() + 30 * 60000);
                await api.createAdminAppointment({
                  branchId: walkIn.branchId,
                  patientId: walkIn.patientId,
                  dentistId: walkIn.dentistId,
                  scheduledStart: startDt.toISOString(),
                  scheduledEnd: endDt.toISOString(),
                  chiefComplaint: walkIn.chiefComplaint,
                });
                setShowWalkInModal(false);
                await loadAll();
                showToast('Walk-in appointment booked & confirmed!');
              } catch (err) {
                setError((err as Error).message);
              }
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontWeight: 800 }}>Book Walk-in Appointment</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowWalkInModal(false)}><X size={15} /></button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <div>
                <label className="field-label">Patient</label>
                <select className="select" value={walkIn.patientId} onChange={(e) => setWalkIn({ ...walkIn, patientId: e.target.value })}>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.fullName} ({p.patientCode})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Doctor</label>
                <select className="select" value={walkIn.dentistId} onChange={(e) => setWalkIn({ ...walkIn, dentistId: e.target.value })}>
                  {dentists.map((d) => (
                    <option key={d.id} value={d.id}>Dr. {d.fullName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Start Date & Time</label>
                <input className="input" type="datetime-local" required value={walkIn.start} onChange={(e) => setWalkIn({ ...walkIn, start: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Service / Reason</label>
                <input className="input" placeholder="e.g. Tooth Pain / Consultation" value={walkIn.chiefComplaint} onChange={(e) => setWalkIn({ ...walkIn, chiefComplaint: e.target.value })} />
              </div>
              <button type="submit" className="doc-btn-teal" style={{ justifyContent: 'center' }}>Confirm Walk-in Slot</button>
            </div>
          </form>
        </div>
      )}

      {/* CONFIRM PENDING REQUEST MODAL */}
      {confirmingAppt && (
        <div className="modal-backdrop" onClick={() => setConfirmingAppt(null)}>
          <form className="card" style={{ width: '100%', maxWidth: 480 }} onClick={(e) => e.stopPropagation()} onSubmit={handleConfirmAppointment}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontWeight: 800 }}>Accept & Confirm Slot</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmingAppt(null)}><X size={15} /></button>
            </div>
            <p style={{ fontSize: '0.88rem', color: '#475569', marginTop: 0 }}>
              Patient: <strong>{confirmingAppt.patientName}</strong> ({confirmingAppt.patientMobile}) • Dr. {confirmingAppt.dentistName}
            </p>
            <div style={{ display: 'grid', gap: 10 }}>
              <div>
                <label className="field-label">Exact Start Time</label>
                <input className="input" type="datetime-local" required value={confirmStart} onChange={(e) => setConfirmStart(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Exact End Time</label>
                <input className="input" type="datetime-local" required value={confirmEnd} onChange={(e) => setConfirmEnd(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Call Verification Notes</label>
                <input className="input" value={callLogNotes} onChange={(e) => setCallLogNotes(e.target.value)} />
              </div>
              <button className="doc-btn-teal" type="submit" style={{ justifyContent: 'center' }}>Confirm Slot (Double-Booking Guarded)</button>
            </div>
          </form>
        </div>
      )}

      {printableRx && (
        <PrintableRxModal
          rx={printableRx}
          clinicName={session.user.clinicName}
          clinicAddress={clinicData?.address}
          clinicPhone={clinicData?.phone}
          onClose={() => setPrintableRx(null)}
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
