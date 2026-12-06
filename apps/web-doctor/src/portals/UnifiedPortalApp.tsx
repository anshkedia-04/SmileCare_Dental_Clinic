import React, { useMemo, useState } from 'react';
import { DentalApiClient, type AuthSession } from '@dental/shared';
import { SmileCareWebLogin, type DemoShortcut } from '../components/SmileCareLogin';
import { PatientPortalView } from './PatientPortalView';
import { DoctorPortalView } from './DoctorPortalView';
import { AdminPortalView } from './AdminPortalView';

const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:4500');
const SESSION_STORAGE_KEY = 'smilecare_portal_session';

const DEMO_SHORTCUTS: DemoShortcut[] = [
  { label: 'Patient: Aarav', segment: 'PATIENT', clinicCode: 'SMILE01', mobile: '+919000000100' },
  { label: 'Doctor: Dr. Arjun', segment: 'STAFF_DOCTOR', clinicCode: 'SMILE01', mobile: '+919000000010' },
  { label: 'Admin: Meera', segment: 'STAFF_DOCTOR', clinicCode: 'SMILE01', mobile: '+919000000001' },
  { label: 'Reception: Rohan', segment: 'STAFF_DOCTOR', clinicCode: 'SMILE01', mobile: '+919000000002' },
];

export function UnifiedPortalApp() {
  const [session, setSession] = useState<AuthSession | null>(() => {
    const raw =
      localStorage.getItem(SESSION_STORAGE_KEY) ||
      localStorage.getItem('dental_doctor_session') ||
      localStorage.getItem('dental_admin_session');
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  });

  const [authMode, setAuthMode] = useState<'login' | 'onboard'>('login');
  const [segment, setSegment] = useState<'PATIENT' | 'STAFF_DOCTOR'>('PATIENT');
  const [clinicCode, setClinicCode] = useState('SMILE01');
  const [mobileNumber, setMobileNumber] = useState('+919000000100');
  const [otp, setOtp] = useState('123456');
  const [otpRequested, setOtpRequested] = useState(false);
  const [authMsg, setAuthMsg] = useState('');
  const [error, setError] = useState('');

  const [onboardForm, setOnboardForm] = useState({
    clinicName: '',
    clinicCode: '',
    phone: '',
    email: '',
    address: '',
    branchName: 'Main Branch',
    adminName: '',
    adminMobile: '',
    planCode: 'GROWTH',
    billingCycle: 'MONTHLY' as 'MONTHLY' | 'YEARLY',
  });

  const handleLogout = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem('dental_doctor_session');
    localStorage.removeItem('dental_admin_session');
    setSession(null);
    setOtpRequested(false);
    setAuthMsg('');
    setError('');
  };

  const persistSession = (s: AuthSession) => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(s));
    setSession(s);
  };

  const api = useMemo(
    () =>
      new DentalApiClient({
        baseUrl: API_BASE,
        getToken: () => session?.accessToken ?? null,
        onUnauthorized: handleLogout,
      }),
    [session?.accessToken]
  );

  const handleSegmentChange = (nextSeg: 'PATIENT' | 'STAFF_DOCTOR') => {
    setSegment(nextSeg);
    setOtpRequested(false);
    setAuthMsg('');
    setError('');
    if (nextSeg === 'PATIENT' && ['+919000000010', '+919000000011', '+919000000001', '+919000000002'].includes(mobileNumber)) {
      setMobileNumber('+919000000100');
    } else if (nextSeg === 'STAFF_DOCTOR' && mobileNumber === '+919000000100') {
      setMobileNumber('+919000000010');
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setAuthMsg('');
    try {
      const portalType = segment === 'PATIENT' ? 'PATIENT' : 'STAFF_DOCTOR';
      const res = await api.requestOtp({ clinicCode, mobileNumber, portalType });
      setOtpRequested(true);
      setAuthMsg(res.devOtpHint ? `${res.message} (Dev OTP: ${res.devOtpHint})` : res.message);
      if (res.devOtpHint) setOtp(res.devOtpHint);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const portalType = segment === 'PATIENT' ? 'PATIENT' : 'STAFF_DOCTOR';
      const s = await api.verifyOtp({ clinicCode, mobileNumber, otp, portalType });
      persistSession(s);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!session) {
    if (authMode === 'onboard') {
      return (
        <div className="login-wrapper">
          <div className="login-hero-bg" aria-hidden="true" />
          <div className="login-stack" style={{ maxWidth: 540 }}>
            <div className="login-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h2 style={{ margin: 0, fontWeight: 800 }}>Register New SaaS Clinic</h2>
                  <small style={{ color: '#6b7280' }}>Launch an isolated multi-branch clinic tenant</small>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAuthMode('login')}>
                  Back to Login
                </button>
              </div>
              {error && <div className="alert alert-error">{error}</div>}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  try {
                    await api.onboardClinic(onboardForm);
                    setSegment('STAFF_DOCTOR');
                    setClinicCode(onboardForm.clinicCode.toUpperCase());
                    setMobileNumber(onboardForm.adminMobile);
                    setAuthMsg(`Clinic ${onboardForm.clinicName} registered! Sign in with your Admin mobile.`);
                    setAuthMode('login');
                  } catch (err) {
                    setError((err as Error).message);
                  }
                }}
                style={{ display: 'grid', gap: 10 }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                  <input className="input" required placeholder="Dental Clinic Name" value={onboardForm.clinicName} onChange={(e) => setOnboardForm({ ...onboardForm, clinicName: e.target.value })} />
                  <input className="input" required placeholder="Code (CARE01)" value={onboardForm.clinicCode} onChange={(e) => setOnboardForm({ ...onboardForm, clinicCode: e.target.value.toUpperCase() })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input className="input" required placeholder="Clinic Phone" value={onboardForm.phone} onChange={(e) => setOnboardForm({ ...onboardForm, phone: e.target.value })} />
                  <input className="input" required type="email" placeholder="Clinic Email" value={onboardForm.email} onChange={(e) => setOnboardForm({ ...onboardForm, email: e.target.value })} />
                </div>
                <input className="input" required placeholder="Clinic Address" value={onboardForm.address} onChange={(e) => setOnboardForm({ ...onboardForm, address: e.target.value })} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input className="input" required placeholder="Admin Full Name" value={onboardForm.adminName} onChange={(e) => setOnboardForm({ ...onboardForm, adminName: e.target.value })} />
                  <input className="input" required placeholder="Admin Mobile" value={onboardForm.adminMobile} onChange={(e) => setOnboardForm({ ...onboardForm, adminMobile: e.target.value })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <select className="select" value={onboardForm.planCode} onChange={(e) => setOnboardForm({ ...onboardForm, planCode: e.target.value })}>
                    <option value="STARTER">Starter ($49/mo)</option>
                    <option value="GROWTH">Growth Multi-Branch ($129/mo)</option>
                    <option value="ENTERPRISE">Hospital Enterprise ($299/mo)</option>
                  </select>
                  <select className="select" value={onboardForm.billingCycle} onChange={(e) => setOnboardForm({ ...onboardForm, billingCycle: e.target.value as 'MONTHLY' | 'YEARLY' })}>
                    <option value="MONTHLY">Monthly Plan</option>
                    <option value="YEARLY">Yearly Plan</option>
                  </select>
                </div>
                <button className="btn-otp-gradient" type="submit">Launch New SaaS Clinic Tenant</button>
              </form>
            </div>
          </div>
        </div>
      );
    }

    return (
      <SmileCareWebLogin
        segment={segment}
        onSegmentChange={handleSegmentChange}
        clinicCode={clinicCode}
        onClinicCodeChange={setClinicCode}
        mobileNumber={mobileNumber}
        onMobileNumberChange={setMobileNumber}
        otp={otp}
        onOtpChange={setOtp}
        otpRequested={otpRequested}
        error={error}
        authMsg={authMsg}
        onRequestOtp={handleRequestOtp}
        onVerifyOtp={handleVerifyOtp}
        onCreateAccountClick={() => {
          setError('');
          setAuthMode('onboard');
        }}
        demoShortcuts={DEMO_SHORTCUTS}
        onSelectDemo={(shortcut) => {
          setSegment(shortcut.segment);
          setClinicCode(shortcut.clinicCode);
          setMobileNumber(shortcut.mobile);
          setOtpRequested(false);
          setAuthMsg('');
          setError('');
        }}
      />
    );
  }

  if (session.user.role === 'PATIENT') {
    return (
      <PatientPortalView
        session={session}
        apiBase={API_BASE}
        onSessionUpdate={persistSession}
        onLogout={handleLogout}
      />
    );
  }

  if (session.user.role === 'DENTIST') {
    return (
      <DoctorPortalView
        session={session}
        apiBase={API_BASE}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <AdminPortalView
      session={session}
      apiBase={API_BASE}
      onLogout={handleLogout}
    />
  );
}
