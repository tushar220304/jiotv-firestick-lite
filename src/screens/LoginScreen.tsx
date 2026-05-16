import React, { useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import FocusableInput from '../components/FocusableInput';
import FocusableButton from '../components/FocusableButton';
import MarqueeBar from '../components/MarqueeBar';
import { useAuth } from '../hooks/useAuth';
import { colors, spacing, radius } from '../styles/theme';
import { RootStackParamList } from '../navigation/RootNavigator';

type NavProp = NativeStackNavigationProp<RootStackParamList, 'Login'>;

export default function LoginScreen() {
  const navigation = useNavigation<NavProp>();
  const {
    authState,
    mobile,
    setMobile,
    otp,
    setOtp,
    error,
    info,
    loading,
    sendOtp,
    verifyOtp,
    goBackToLogin,
  } = useAuth();

  const { ref, focusKey } = useFocusable({
    focusKey: 'LOGIN_SCREEN',
    isFocusBoundary: true,
  });

  useEffect(() => {
    if (authState === 'authenticated') {
      navigation.replace('Channels');
    }
  }, [authState, navigation]);

  return (
    <FocusContext.Provider value={focusKey}>
      <View ref={ref} style={styles.container}>
        <StatusBar hidden />
        <MarqueeBar position="top" />
        <MarqueeBar position="bottom" />

        <View style={styles.content}>
          <View style={styles.logoRow}>
            <Text style={styles.logoJio}>Jio</Text>
            <Text style={styles.logoTV}>TV</Text>
          </View>

          <View style={styles.card}>
            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {authState === 'login' && (
              <>
                <Text style={styles.heading}>Sign in</Text>
                <Text style={styles.subheading}>Enter your Jio mobile number</Text>
                <FocusableInput
                  placeholder="10-digit mobile number"
                  value={mobile}
                  onChangeText={text => setMobile(text.replace(/\D/g, '').slice(0, 10))}
                  keyboardType="numeric"
                  maxLength={10}
                  focusKey="LOGIN_MOBILE_INPUT"
                />
                <View style={styles.buttonRow}>
                  <FocusableButton
                    label={loading ? 'Sending...' : 'Send OTP'}
                    onPress={sendOtp}
                    disabled={mobile.length !== 10 || loading}
                    style={styles.primaryBtn}
                    focusKey="LOGIN_SEND_OTP"
                  />
                </View>
              </>
            )}

            {authState === 'otpSent' && (
              <>
                <Text style={styles.heading}>Verify OTP</Text>
                {info ? <Text style={styles.infoText}>{info}</Text> : null}
                <FocusableInput
                  placeholder="Enter OTP"
                  value={otp}
                  onChangeText={text => setOtp(text.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="numeric"
                  maxLength={6}
                  focusKey="LOGIN_OTP_INPUT"
                />
                <View style={styles.buttonRow}>
                  <FocusableButton
                    label={loading ? 'Verifying...' : 'Verify'}
                    onPress={verifyOtp}
                    disabled={otp.length < 4 || loading}
                    style={styles.primaryBtn}
                    focusKey="LOGIN_VERIFY_OTP"
                  />
                  <FocusableButton
                    label="Back"
                    onPress={goBackToLogin}
                    style={styles.secondaryBtn}
                    focusKey="LOGIN_BACK"
                  />
                </View>
              </>
            )}
          </View>
        </View>
      </View>
    </FocusContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
    paddingTop: 28,
    paddingBottom: 28,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logoJio: {
    fontSize: 40,
    fontWeight: '900',
    color: colors.text,
  },
  logoTV: {
    fontSize: 40,
    fontWeight: '900',
    color: colors.primary,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xxl,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
    textAlign: 'center',
  },
  subheading: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: spacing.lg,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 32,
    borderWidth: 0,
  },
  secondaryBtn: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 0,
  },
  errorBanner: {
    backgroundColor: 'rgba(255,68,68,0.12)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
    width: '100%',
  },
  errorText: {
    color: colors.error,
    fontSize: 13,
    textAlign: 'center',
  },
  infoText: {
    color: colors.success,
    fontSize: 13,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
});
