import React, { useState } from 'react';
import { ArrowRight, Phone, User, Users } from 'lucide-react';

export interface DemoShortcut {
  label: string;
  segment: 'PATIENT' | 'STAFF_DOCTOR';
  clinicCode: string;
  mobile: string;
}

interface SmileCareWebLoginProps {
  segment: 'PATIENT' | 'STAFF_DOCTOR';
  onSegmentChange: (seg: 'PATIENT' | 'STAFF_DOCTOR') => void;
  clinicCode: string;
  onClinicCodeChange: (code: string) => void;
  mobileNumber: string;
  onMobileNumberChange: (mobile: string) => void;
  otp: string;
  onOtpChange: (otp: string) => void;
  otpRequested: boolean;
  error: string;
  authMsg: string;
  onRequestOtp: (e: React.FormEvent) => void;
  onVerifyOtp: (e: React.FormEvent) => void;
  onCreateAccountClick?: () => void;
  demoShortcuts?: DemoShortcut[];
  onSelectDemo?: (shortcut: DemoShortcut) => void;
}

export const SmileCareWebLogin: React.FC<SmileCareWebLoginProps> = ({
  segment,
  onSegmentChange,
  clinicCode,
  onClinicCodeChange,
  mobileNumber,
  onMobileNumberChange,
  otp,
  onOtpChange,
  otpRequested,
  error,
  authMsg,
  onRequestOtp,
  onVerifyOtp,
  onCreateAccountClick,
  demoShortcuts,
  onSelectDemo,
}) => {
  const [demoNotice, setDemoNotice] = useState('');

  return (
    <div className="login-wrapper">
      <div className="login-hero-bg" aria-hidden="true" />

      <div className="login-stack">
        <div className="smile-brand">
          <svg width="74" height="64" viewBox="0 0 80 72" fill="none" aria-hidden="true">
            <path
              d="M23 14C14 14 10 22 10 31C10 42 15 51 18 59C20 64 23 66 26 66C29.5 66 31.5 59 34.5 53C36.5 49 43.5 49 45.5 53C48.5 59 50.5 66 54 66C57 66 60 64 62 59C65 51 70 42 70 31C70 22 66 14 57 14C50 14 45 18 40 18C35 18 30 14 23 14Z"
              stroke="url(#toothGrad)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M17 34C27 42 48 41 63 26"
              stroke="url(#toothGrad)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M66 6L68.2 12.2L74.5 14.5L68.2 16.8L66 23L63.8 16.8L57.5 14.5L63.8 12.2L66 6Z"
              fill="#149694"
            />
            <defs>
              <linearGradient id="toothGrad" x1="10" y1="14" x2="70" y2="66" gradientUnits="userSpaceOnUse">
                <stop stopColor="#26B8B6" />
                <stop offset="1" stopColor="#0D6E70" />
              </linearGradient>
            </defs>
          </svg>
          <div className="smile-wordmark">
            <span className="dark">Smile</span>
            <span className="teal">Care</span>
          </div>
          <div className="smile-subbrand">DENTAL CLINIC</div>
        </div>

        <h1 className="login-heading">Login to Your Account</h1>
        <p className="login-subheading">
          Manage appointments, patients and clinic operations with ease.
        </p>

        <div className="login-card">
          <div className="role-segment">
            <button
              type="button"
              className={`role-seg-btn ${segment === 'PATIENT' ? 'active' : ''}`}
              onClick={() => {
                onSegmentChange('PATIENT');
                setDemoNotice('');
              }}
            >
              <User size={16} /> Patient Login
            </button>
            <button
              type="button"
              className={`role-seg-btn ${segment === 'STAFF_DOCTOR' ? 'active' : ''}`}
              onClick={() => {
                onSegmentChange('STAFF_DOCTOR');
                setDemoNotice('');
              }}
            >
              <Users size={16} /> Staff / Doctor Login
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {authMsg && <div className="alert alert-info">{authMsg}</div>}
          {demoNotice && <div className="alert alert-info">{demoNotice}</div>}

          <form onSubmit={otpRequested ? onVerifyOtp : onRequestOtp} style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>CLINIC CODE</span>
              <input
                className="input"
                style={{ width: 120, padding: '5px 10px', fontSize: '0.82rem', fontWeight: 700, textAlign: 'center' }}
                value={clinicCode}
                onChange={(e) => onClinicCodeChange(e.target.value.toUpperCase())}
                required
              />
            </div>

            <div className="phone-input-wrap">
              <Phone size={17} className="phone-input-icon" />
              <input
                className="phone-input"
                placeholder="Enter Mobile Number"
                value={mobileNumber}
                onChange={(e) => onMobileNumberChange(e.target.value)}
                required
              />
            </div>

            {otpRequested && (
              <div>
                <input
                  className="input"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => onOtpChange(e.target.value)}
                  required
                />
              </div>
            )}

            <button className="btn-otp-gradient" type="submit">
              <span>{otpRequested ? 'Verify OTP & Sign In' : 'Send OTP'}</span>
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="or-divider">OR</div>

          <button
            type="button"
            className="btn-google-demo"
            onClick={() =>
              setDemoNotice('Google Sign-In is shown for demo UI only. Please sign in using Mobile Number + OTP.')
            }
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            <span>Continue with Google</span>
          </button>

          {demoShortcuts && onSelectDemo && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', marginTop: 14 }}>
              {demoShortcuts.map((d) => (
                <button
                  key={d.label}
                  type="button"
                  className="mini-pill"
                  onClick={() => onSelectDemo(d)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="login-footer">
          New here?
          <button
            type="button"
            className="login-footer-link"
            onClick={() => {
              if (onCreateAccountClick) {
                onCreateAccountClick();
              } else {
                setDemoNotice('Select Patient Login with any new mobile number to create a patient account, or register a clinic.');
              }
            }}
          >
            Create an Account
          </button>
        </div>
      </div>
    </div>
  );
};
