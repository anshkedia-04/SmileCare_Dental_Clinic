import React, { useState } from 'react';
import {
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

interface Props {
  defaultSegment: 'PATIENT' | 'STAFF_DOCTOR';
  clinicCode: string;
  onClinicCodeChange: (v: string) => void;
  mobileNumber: string;
  onMobileNumberChange: (v: string) => void;
  otp: string;
  onOtpChange: (v: string) => void;
  otpSent: boolean;
  error: string;
  onSubmit: () => void;
  demoChips?: Array<{ label: string; clinicCode: string; mobile: string }>;
  onSelectDemo?: (clinicCode: string, mobile: string) => void;
}

export const SmileCareLogin: React.FC<Props> = ({
  defaultSegment,
  clinicCode,
  onClinicCodeChange,
  mobileNumber,
  onMobileNumberChange,
  otp,
  onOtpChange,
  otpSent,
  error,
  onSubmit,
  demoChips,
  onSelectDemo,
}) => {
  const [segment, setSegment] = useState<'PATIENT' | 'STAFF_DOCTOR'>(defaultSegment);
  const [notice, setNotice] = useState('');

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.heroWrap} pointerEvents="none">
        <Image source={require('../../assets/dental-hero.jpg')} style={styles.heroImage} resizeMode="cover" />
        <LinearGradient
          colors={['rgba(243,249,250,0.88)', 'rgba(243,249,250,0.35)', '#eef7f8']}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 1, y: 0.9 }}
          style={StyleSheet.absoluteFillObject}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brandWrap}>
          <Svg width={72} height={64} viewBox="0 0 80 72" fill="none">
            <Defs>
              <SvgGradient id="toothGrad" x1="10" y1="14" x2="70" y2="66" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#26B8B6" />
                <Stop offset="1" stopColor="#0D6E70" />
              </SvgGradient>
            </Defs>
            <Path
              d="M23 14C14 14 10 22 10 31C10 42 15 51 18 59C20 64 23 66 26 66C29.5 66 31.5 59 34.5 53C36.5 49 43.5 49 45.5 53C48.5 59 50.5 66 54 66C57 66 60 64 62 59C65 51 70 42 70 31C70 22 66 14 57 14C50 14 45 18 40 18C35 18 30 14 23 14Z"
              stroke="url(#toothGrad)"
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M17 34C27 42 48 41 63 26"
              stroke="url(#toothGrad)"
              strokeWidth={4.5}
              strokeLinecap="round"
            />
            <Path
              d="M66 6L68.2 12.2L74.5 14.5L68.2 16.8L66 23L63.8 16.8L57.5 14.5L63.8 12.2L66 6Z"
              fill="#149694"
            />
          </Svg>
          <Text style={styles.wordmark}>
            <Text style={{ color: '#0f2933' }}>Smile</Text>
            <Text style={{ color: '#0e8f8d' }}>Care</Text>
          </Text>
          <Text style={styles.subBrand}>DENTAL CLINIC</Text>
        </View>

        <Text style={styles.heading}>Login to Your Account</Text>
        <Text style={styles.subheading}>
          Manage appointments, patients and clinic operations with ease.
        </Text>

        <View style={styles.card}>
          <View style={styles.segmentWrap}>
            <TouchableOpacity style={styles.segBtn} onPress={() => { setSegment('PATIENT'); setNotice(''); }}>
              {segment === 'PATIENT' ? (
                <LinearGradient colors={['#0b5a5c', '#169391']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.segActive}>
                  <Text style={styles.segActiveTxt}>Patient Login</Text>
                </LinearGradient>
              ) : (
                <Text style={styles.segTxt}>Patient Login</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.segBtn} onPress={() => { setSegment('STAFF_DOCTOR'); setNotice(''); }}>
              {segment === 'STAFF_DOCTOR' ? (
                <LinearGradient colors={['#0b5a5c', '#169391']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.segActive}>
                  <Text style={styles.segActiveTxt}>Staff / Doctor Login</Text>
                </LinearGradient>
              ) : (
                <Text style={styles.segTxt}>Staff / Doctor Login</Text>
              )}
            </TouchableOpacity>
          </View>

          {segment !== defaultSegment && (
            <Text style={styles.noticeText}>
              {defaultSegment === 'PATIENT'
                ? 'This is the Patient App. Switch to "Patient Login" above, or run mobile-doctor / mobile-staff for staff access.'
                : 'This is the Staff / Doctor App. Switch to "Staff / Doctor Login" above, or run npm run dev:mobile-patient for the Patient Portal.'}
            </Text>
          )}
          {otpSent && !error ? (
            <Text style={styles.noticeText}>OTP sent! Enter {otp || '123456'} below and tap Verify.</Text>
          ) : null}
          {error ? <Text style={styles.errText}>{error}</Text> : null}
          {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}

          <View style={styles.clinicRow}>
            <Text style={styles.clinicLbl}>CLINIC CODE</Text>
            <TextInput
              style={styles.clinicInput}
              value={clinicCode}
              onChangeText={(t) => onClinicCodeChange(t.toUpperCase())}
              autoCapitalize="characters"
            />
          </View>

          <View style={styles.phoneBox}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"
                stroke="#64748b"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
            <TextInput
              style={styles.phoneInput}
              placeholder="Enter Mobile Number"
              placeholderTextColor="#94a3b8"
              value={mobileNumber}
              onChangeText={onMobileNumberChange}
              keyboardType="phone-pad"
            />
          </View>

          {otpSent && (
            <TextInput
              style={styles.otpInput}
              placeholder="Enter 6-digit OTP"
              placeholderTextColor="#94a3b8"
              value={otp}
              onChangeText={onOtpChange}
              keyboardType="number-pad"
            />
          )}

          <TouchableOpacity activeOpacity={0.9} onPress={onSubmit} style={{ marginTop: 12 }}>
            <LinearGradient
              colors={['#4dbbbb', '#0f7d7d', '#0a5255']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.ctaBtn}
            >
              <Text style={styles.ctaTxt}>{otpSent ? 'Verify OTP & Login' : 'Send OTP'}</Text>
              <Text style={styles.ctaArrow}>→</Text>
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.orRow}>
            <View style={styles.orLine} />
            <Text style={styles.orTxt}>OR</Text>
            <View style={styles.orLine} />
          </View>

          <TouchableOpacity
            style={styles.googleBtn}
            onPress={() =>
              setNotice('Google Sign-In is shown for demo UI only. Please use Mobile Number + OTP above.')
            }
          >
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
              <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </Svg>
            <Text style={styles.googleTxt}>Continue with Google</Text>
          </TouchableOpacity>

          {demoChips && onSelectDemo && (
            <View style={styles.demoRow}>
              {demoChips.map((d) => (
                <TouchableOpacity
                  key={d.label}
                  style={styles.demoChip}
                  onPress={() => onSelectDemo(d.clinicCode, d.mobile)}
                >
                  <Text style={styles.demoChipTxt}>{d.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerTxt}>New here? </Text>
          <TouchableOpacity
            onPress={() =>
              setNotice('First-time patients are auto-registered on OTP login; staff accounts are created by Clinic Admin.')
            }
          >
            <Text style={styles.footerLink}>Create an Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#eef7f8' },
  heroWrap: { position: 'absolute', top: 0, right: 0, width: '78%', height: 300, overflow: 'hidden' },
  heroImage: { width: '100%', height: '100%', opacity: 0.48 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  brandWrap: { alignItems: 'center', marginBottom: 10 },
  wordmark: { fontSize: 30, fontWeight: '800', marginTop: 4 },
  subBrand: { fontSize: 11, fontWeight: '600', letterSpacing: 3, color: '#475569', marginTop: 2 },
  heading: { fontSize: 23, fontWeight: '800', color: '#1e293b', textAlign: 'center', marginTop: 6 },
  subheading: { fontSize: 14, color: '#475569', textAlign: 'center', marginTop: 6, marginBottom: 18, paddingHorizontal: 14 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#0f4146',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 6,
  },
  segmentWrap: { flexDirection: 'row', backgroundColor: '#f1f5f9', borderRadius: 14, padding: 4, marginBottom: 14 },
  segBtn: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  segActive: { width: '100%', paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
  segActiveTxt: { color: '#fff', fontWeight: '700', fontSize: 13 },
  segTxt: { color: '#334155', fontWeight: '600', fontSize: 13, paddingVertical: 10 },
  clinicRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  clinicLbl: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  clinicInput: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingVertical: 4, paddingHorizontal: 10, fontWeight: '700', fontSize: 12, color: '#0f172a', minWidth: 96, textAlign: 'center', backgroundColor: '#fff' },
  phoneBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, paddingHorizontal: 14, backgroundColor: '#fff' },
  phoneInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#0f172a' },
  otpInput: { borderWidth: 1, borderColor: '#0e8f8d', borderRadius: 12, padding: 12, fontSize: 15, color: '#0f172a', backgroundColor: '#fff', marginTop: 10 },
  ctaBtn: { borderRadius: 999, paddingVertical: 14, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  ctaTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  ctaArrow: { color: '#fff', fontSize: 17, fontWeight: '700' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  orLine: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
  orTxt: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 13, paddingVertical: 12, backgroundColor: '#fff' },
  googleTxt: { fontSize: 15, fontWeight: '600', color: '#1e293b' },
  demoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 12 },
  demoChip: { backgroundColor: '#f1f5f9', borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 },
  demoChipTxt: { fontSize: 11, fontWeight: '700', color: '#334155' },
  errText: { color: '#dc2626', fontSize: 12, fontWeight: '700', marginBottom: 8 },
  noticeText: { color: '#0f766e', backgroundColor: '#f0fdfa', padding: 8, borderRadius: 8, fontSize: 12, fontWeight: '600', marginBottom: 8 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  footerTxt: { fontSize: 14, color: '#334155' },
  footerLink: { fontSize: 14, fontWeight: '700', color: '#0e8f8d' },
});
