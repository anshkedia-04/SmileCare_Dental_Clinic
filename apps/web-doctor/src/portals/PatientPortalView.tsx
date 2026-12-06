import React, { useEffect, useMemo, useState } from 'react';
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
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Home,
  LogOut,
  Pill,
  User,
} from 'lucide-react';
import { Odontogram } from '../components/Odontogram';
import { NotificationsPopover } from '../components/NotificationsPopover';

interface Props {
  session: AuthSession;
  apiBase: string;
  onSessionUpdate: (s: AuthSession) => void;
  onLogout: () => void;
}

type PatientTab = 'home' | 'appointments' | 'history' | 'profile';
type SubView = 'none' | 'visitDetail' | 'prescriptions' | 'reports';

export const PatientPortalView: React.FC<Props> = ({
  session,
  apiBase,
  onSessionUpdate,
  onLogout,
}) => {
  const api = useMemo(
    () =>
      new DentalApiClient({
        baseUrl: apiBase,
        getToken: () => session.accessToken,
        onUnauthorized: onLogout,
      }),
    [apiBase, session.accessToken, onLogout]
  );

  const [tab, setTab] = useState<PatientTab>('home');
  const [subView, setSubView] = useState<SubView>('none');
  const [selectedVisit, setSelectedVisit] = useState<DentalVisitRecord | null>(null);
  const [showNotifs, setShowNotifs] = useState(false);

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
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // First-time onboarding
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('MALE');
  const [address, setAddress] = useState('');

  // Appointment request
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedDentistId, setSelectedDentistId] = useState('');
  const [requestedDate, setRequestedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slotLabel, setSlotLabel] = useState('11:00 AM');
  const [complaint, setComplaint] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadPatientData = async () => {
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
    if (!session.requiresProfileCompletion) {
      loadPatientData();
      const timer = setInterval(loadPatientData, 10000);
      return () => clearInterval(timer);
    }
  }, [session.accessToken, session.requiresProfileCompletion]);

  const nextSevenDays = useMemo(() => {
    const days: string[] = [];
    for (let i = 0; i <= 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      days.push(d.toISOString().slice(0, 10));
    }
    return days;
  }, []);

  if (session.requiresProfileCompletion) {
    return (
      <div className="login-wrapper">
        <div className="login-stack">
          <div className="login-card">
            <h2 style={{ marginTop: 0, fontWeight: 800 }}>Complete Your Clinic Profile</h2>
            <p style={{ color: '#64748b', fontSize: '0.88rem' }}>
              Patient ID: <code>{session.patient?.patientCode}</code> • {session.user.clinicName}
            </p>
            <form
              style={{ display: 'grid', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await api.updatePatientProfile({
                  fullName,
                  age: age ? Number(age) : undefined,
                  gender,
                  address,
                });
                onSessionUpdate({ ...session, patient: res.profile, requiresProfileCompletion: false });
              }}
            >
              <input className="input" required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input className="input" type="number" placeholder="Age" value={age} onChange={(e) => setAge(e.target.value)} />
                <select className="select" value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <input className="input" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
              <button type="submit" className="btn-otp-gradient">Save Profile & Continue</button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const firstName = session.patient?.fullName?.split(' ')[0] || 'Patient';
  const nextAppt = dashboard?.upcomingAppointments[0];

  return (
    <div className="doc-shell">
      {/* Patient Sidebar matching SmileCare theme */}
      <aside className="doc-sidebar">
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
          <div className="doc-avatar-lg">{firstName.slice(0, 2).toUpperCase()}</div>
          <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{session.patient?.fullName}</div>
          <div style={{ fontSize: '0.74rem', color: '#a7f3d0', marginTop: 2 }}>
            Patient ID: {session.patient?.patientCode}
          </div>
        </div>

        <button type="button" className={`doc-nav-btn ${tab === 'home' && subView === 'none' ? 'active' : ''}`} onClick={() => { setTab('home'); setSubView('none'); }}>
          <Home size={17} /> <span>Home</span>
        </button>
        <button type="button" className={`doc-nav-btn ${tab === 'appointments' && subView === 'none' ? 'active' : ''}`} onClick={() => { setTab('appointments'); setSubView('none'); }}>
          <Calendar size={17} /> <span>Appointments</span>
        </button>
        <button type="button" className={`doc-nav-btn ${tab === 'history' || subView === 'visitDetail' ? 'active' : ''}`} onClick={() => { setTab('history'); setSubView('none'); }}>
          <Clock size={17} /> <span>Visit History</span>
        </button>
        <button type="button" className={`doc-nav-btn ${subView === 'prescriptions' ? 'active' : ''}`} onClick={() => setSubView('prescriptions')}>
          <Pill size={17} /> <span>Prescriptions</span>
        </button>
        <button type="button" className={`doc-nav-btn ${subView === 'reports' ? 'active' : ''}`} onClick={() => setSubView('reports')}>
          <FileText size={17} /> <span>Dental Chart & Bills</span>
        </button>
        <button type="button" className={`doc-nav-btn ${tab === 'profile' && subView === 'none' ? 'active' : ''}`} onClick={() => { setTab('profile'); setSubView('none'); }}>
          <User size={17} /> <span>Profile</span>
        </button>

        <div style={{ marginTop: 'auto' }}>
          <button type="button" className="doc-nav-btn" onClick={onLogout}>
            <LogOut size={17} /> <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="doc-main-wrap">
        <header className="doc-header">
          <div>
            <h1 className="doc-title">Hello, {firstName} 👋</h1>
            <div className="doc-subtitle">
              Patient ID: <code>{session.patient?.patientCode}</code> • {session.user.clinicName}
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
                await loadPatientData();
              }}
              onRefresh={loadPatientData}
            />
          </div>
        </header>

        <main className="main-area">
          {error && <div className="alert alert-error">{error}</div>}

          {/* VISIT DETAILS DRILL-DOWN */}
          {subView === 'visitDetail' && selectedVisit && (
            <div style={{ display: 'grid', gap: 16 }}>
              <div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSubView('none'); setSelectedVisit(null); }}>
                  <ArrowLeft size={15} /> Back to Visit History
                </button>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{new Date(selectedVisit.visitDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</h3>
                    <div style={{ color: '#475569' }}>{selectedVisit.diagnosis || selectedVisit.chiefComplaint}</div>
                  </div>
                  <span className="doc-pill-checked">Completed</span>
                </div>
                <div style={{ display: 'flex', gap: 24, marginTop: 14, paddingTop: 14, borderTop: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
                  <div><div className="field-label">Consulted By</div><strong>Dr. {selectedVisit.dentistName}</strong></div>
                  <div><div className="field-label">Oral Hygiene</div><strong>{selectedVisit.oralHygiene || 'Fair'}</strong></div>
                  <div><div className="field-label">Gum Condition</div><strong>{selectedVisit.gumCondition || 'Healthy'}</strong></div>
                </div>
              </div>

              <div className="grid-2">
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Doctor's Instructions</h3>
                  <ul style={{ paddingLeft: 18, color: '#334155' }}>
                    <li>{selectedVisit.patientInstructions || 'Take prescribed medicines on time.'}</li>
                    {selectedVisit.recommendedTreatment && <li>{selectedVisit.recommendedTreatment}</li>}
                    <li>Avoid hard/sticky food on treated teeth and maintain oral hygiene.</li>
                  </ul>
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Prescribed Medicines</h3>
                  {(selectedVisit.prescriptions || []).flatMap((rx) =>
                    rx.amendments.length > 0 ? rx.amendments[rx.amendments.length - 1].amendedItemsJson : rx.items
                  ).map((m, idx) => (
                    <div key={idx} className="doc-appt-row">
                      <div>
                        <strong>{m.medicineName} {m.dosage}</strong>
                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {m.frequency} ({m.mealTiming.replace('_', ' ')}) × {m.duration}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PRESCRIPTIONS VIEW */}
          {subView === 'prescriptions' && (
            <div style={{ display: 'grid', gap: 14 }}>
              <div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSubView('none')}>
                  <ArrowLeft size={15} /> Back to Home
                </button>
              </div>
              {(dashboard?.prescriptions || []).map((rx) => {
                const effectiveItems = rx.amendments.length > 0 ? rx.amendments[rx.amendments.length - 1].amendedItemsJson : rx.items;
                return (
                  <div key={rx.id} className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{rx.prescriptionNumber}</strong>
                      <span className="doc-pill-checked">Version {rx.version}</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: 10 }}>
                      Dr. {rx.dentistName} • {new Date(rx.issuedAt).toLocaleDateString()}
                    </div>
                    {effectiveItems.map((m, idx) => (
                      <div key={idx} className="doc-appt-row">
                        <strong>{m.medicineName} {m.dosage}</strong>
                        <span style={{ fontSize: '0.84rem', color: '#475569' }}>
                          {m.frequency} • {m.mealTiming.replace('_', ' ')} • {m.duration}
                        </span>
                      </div>
                    ))}
                    {rx.amendments.length > 0 && (
                      <div style={{ fontSize: '0.8rem', color: '#b45309', marginTop: 6 }}>
                        Amended v{rx.amendments[rx.amendments.length - 1].versionNumber}: {rx.amendments[rx.amendments.length - 1].reason}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* REPORTS, ODONTOGRAM & BILLS */}
          {subView === 'reports' && (
            <div style={{ display: 'grid', gap: 16 }}>
              <div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSubView('none')}>
                  <ArrowLeft size={15} /> Back to Home
                </button>
              </div>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Interactive Dental Chart (Read-Only)</h3>
                <Odontogram entries={odontogram} readOnly />
              </div>

              <div className="grid-2">
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Treatment Progress</h3>
                  {(dashboard?.treatmentPlans || []).map((plan) => (
                    <div key={plan.id} style={{ padding: 12, borderRadius: 12, background: '#f8fbfc', border: '1px solid #e2e8f0', marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{plan.title}</strong>
                        <span className="doc-pill-checked">{plan.status}</span>
                      </div>
                      <ul style={{ paddingLeft: 18, marginBottom: 0 }}>
                        {plan.sessions.map((s) => (
                          <li key={s.id}>Visit {s.sessionNumber}: {s.procedureName} ({s.status})</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Bills & Payment History</h3>
                  {(dashboard?.invoices || []).map((inv) => (
                    <div key={String(inv.id)} className="doc-appt-row">
                      <div>
                        <strong>{String(inv.invoiceNumber)}</strong>
                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{String(inv.status)}</div>
                      </div>
                      <strong>₹{(Number(inv.paidCents) / 100).toLocaleString()} / ₹{(Number(inv.totalCents) / 100).toLocaleString()}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* HOME TAB */}
          {subView === 'none' && tab === 'home' && (
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="doc-kpi-grid">
                <button type="button" className="doc-kpi-card" style={{ textAlign: 'left', cursor: 'pointer', background: 'linear-gradient(135deg, #0d6e70, #169391)', color: '#fff', border: 'none' }} onClick={() => setTab('appointments')}>
                  <Calendar size={24} color="#ffffff" />
                  <div className="doc-kpi-num" style={{ color: '#ffffff', fontSize: '1.25rem' }}>Book Appointment</div>
                  <div style={{ fontSize: '0.82rem', color: '#ccfbf1' }}>Request up to 7 days ahead</div>
                </button>
                <button type="button" className="doc-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setTab('history')}>
                  <ClipboardList size={24} color="#0d6e70" />
                  <div className="doc-kpi-num" style={{ fontSize: '1.25rem' }}>My Visit History</div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b' }}>{dashboard?.recentVisits.length ?? 0} visit(s)</div>
                </button>
                <button type="button" className="doc-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setSubView('prescriptions')}>
                  <Pill size={24} color="#0d6e70" />
                  <div className="doc-kpi-num" style={{ fontSize: '1.25rem' }}>Prescriptions</div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b' }}>{dashboard?.prescriptions.length ?? 0} digital Rx</div>
                </button>
                <button type="button" className="doc-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setSubView('reports')}>
                  <FileText size={24} color="#0d6e70" />
                  <div className="doc-kpi-num" style={{ fontSize: '1.25rem' }}>Reports & Chart</div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Odontogram, plans & bills</div>
                </button>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0, fontWeight: 800 }}>Upcoming Appointment</h3>
                {nextAppt ? (
                  <div className="doc-appt-row">
                    <div>
                      <strong>
                        {new Date(nextAppt.requestedDate).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })} • {nextAppt.preferredSlotLabel}
                      </strong>
                      <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                        Dr. {nextAppt.dentistName} • {nextAppt.chiefComplaint || 'Dental Visit'}
                      </div>
                    </div>
                    <span className={nextAppt.status === 'CONFIRMED' ? 'doc-pill-checked' : 'doc-pill-sched'}>
                      {nextAppt.status}
                    </span>
                  </div>
                ) : (
                  <p style={{ color: '#64748b', margin: 0 }}>No upcoming appointments. Click Book Appointment to request a slot.</p>
                )}
              </div>
            </div>
          )}

          {/* HISTORY TAB */}
          {subView === 'none' && tab === 'history' && (
            <div className="card">
              <h3 style={{ marginTop: 0, fontWeight: 800 }}>Visit History</h3>
              {(dashboard?.recentVisits || []).map((v) => (
                <div key={v.id} className="doc-appt-row">
                  <div>
                    <strong>{new Date(v.visitDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                    <div style={{ fontSize: '0.84rem', color: '#475569' }}>{v.diagnosis || v.chiefComplaint}</div>
                  </div>
                  <button
                    type="button"
                    className="doc-btn-teal"
                    onClick={() => {
                      setSelectedVisit(v);
                      setSubView('visitDetail');
                    }}
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* APPOINTMENTS TAB */}
          {subView === 'none' && tab === 'appointments' && (
            <div className="grid-2">
              <form
                className="card"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  try {
                    await api.requestPatientAppointment({
                      branchId: selectedBranchId || branches[0]?.id,
                      dentistId: selectedDentistId,
                      requestedDate,
                      preferredSlotLabel: slotLabel,
                      chiefComplaint: complaint,
                    });
                    setComplaint('');
                    await loadPatientData();
                    showToast('Appointment requested! Admin will confirm exact time.');
                  } catch (err) {
                    setError((err as Error).message);
                  }
                }}
              >
                <h3 style={{ marginTop: 0, fontWeight: 800 }}>Request Appointment (Next 7 Days)</h3>
                <div style={{ display: 'grid', gap: 10 }}>
                  <div>
                    <label className="field-label">Preferred Date</label>
                    <select className="select" value={requestedDate} onChange={(e) => setRequestedDate(e.target.value)}>
                      {nextSevenDays.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Dentist & Availability</label>
                    <select className="select" value={selectedDentistId} onChange={(e) => setSelectedDentistId(e.target.value)}>
                      {dentists.map((d) => (
                        <option key={d.id} value={d.id}>
                          Dr. {d.fullName} ({d.specialties.join(', ')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Preferred Slot</label>
                    <select className="select" value={slotLabel} onChange={(e) => setSlotLabel(e.target.value)}>
                      {['09:30 AM', '11:00 AM', '02:30 PM', '04:30 PM'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <input className="input" placeholder="Chief complaint..." value={complaint} onChange={(e) => setComplaint(e.target.value)} />
                  <button type="submit" className="doc-btn-teal" style={{ justifyContent: 'center' }}>Request Appointment</button>
                </div>
              </form>

              <div className="card">
                <h3 style={{ marginTop: 0, fontWeight: 800 }}>My Appointments</h3>
                {(dashboard?.upcomingAppointments || []).map((a) => (
                  <div key={a.id} className="doc-appt-row">
                    <div>
                      <strong>{new Date(a.requestedDate).toLocaleDateString()} • {a.preferredSlotLabel}</strong>
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Dr. {a.dentistName}</div>
                    </div>
                    <span className={a.status === 'CONFIRMED' ? 'doc-pill-checked' : 'doc-pill-sched'}>{a.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROFILE TAB */}
          {subView === 'none' && tab === 'profile' && session.patient && (
            <div className="card">
              <h3 style={{ marginTop: 0, fontWeight: 800 }}>{session.patient.fullName}</h3>
              <p><strong>Patient ID:</strong> {session.patient.patientCode}</p>
              <p><strong>Mobile:</strong> {session.patient.mobileNumber}</p>
              <p><strong>Primary Dentist:</strong> {session.patient.primaryDentist ? `Dr. ${session.patient.primaryDentist.fullName}` : 'Unassigned'}</p>
              <p><strong>Address:</strong> {session.patient.address || 'N/A'}</p>
            </div>
          )}
        </main>
      </div>

      {toast && (
        <div className="toast">
          <CheckCircle2 size={17} color="#34d399" /> {toast}
        </div>
      )}
    </div>
  );
};
