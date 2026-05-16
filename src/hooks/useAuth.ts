import { useState, useEffect, useCallback } from 'react';
import * as api from '../services/api';

type AuthState = 'checking' | 'login' | 'otpSent' | 'authenticated';

export function useAuth() {
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.checkSession();
        setAuthState(data.logged_in ? 'authenticated' : 'login');
      } catch {
        setAuthState('login');
      }
    })();
  }, []);

  const sendOtp = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const data = await api.sendOtp(mobile);
      if (data.status === 'ok') {
        setAuthState('otpSent');
        setInfo('OTP sent to +91' + mobile);
      } else {
        setError(data.message || 'Failed to send OTP');
      }
    } catch (e: any) {
      setError(e.message);
    }
    setLoading(false);
  }, [mobile]);

  const verifyOtp = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const data = await api.verifyOtp(mobile, otp);
      if (data.status === 'ok') {
        setAuthState('authenticated');
      } else {
        setError(
          data.detail?.message || JSON.stringify(data.detail) || 'Verification failed',
        );
      }
    } catch (e: any) {
      setError(e.message);
    }
    setLoading(false);
  }, [mobile, otp]);

  const goBackToLogin = useCallback(() => {
    setAuthState('login');
    setOtp('');
    setInfo('');
    setError('');
  }, []);

  return {
    authState,
    mobile,
    setMobile,
    otp,
    setOtp,
    error,
    setError,
    info,
    loading,
    sendOtp,
    verifyOtp,
    goBackToLogin,
  };
}
