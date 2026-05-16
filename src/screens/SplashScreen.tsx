import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import JaapOverlay from '../components/JaapOverlay';
import { useCountdown } from '../hooks/useCountdown';
import { useAuth } from '../hooks/useAuth';
import { preloadChannels } from '../services/channelCache';
import { RootStackParamList } from '../navigation/RootNavigator';

type NavProp = NativeStackNavigationProp<RootStackParamList, 'Splash'>;

export default function SplashScreen() {
  const navigation = useNavigation<NavProp>();
  const { countdown } = useCountdown(30);
  const { authState } = useAuth();

  // Start fetching channels in background while user watches the 30s countdown
  useEffect(() => {
    if (authState === 'authenticated') {
      preloadChannels();
    }
  }, [authState]);

  useEffect(() => {
    if (countdown !== null && countdown > 0) return;
    // Don't navigate until auth check has completed
    if (authState === 'checking') return;

    if (authState === 'authenticated') {
      navigation.replace('Channels');
    } else {
      navigation.replace('Login');
    }
  }, [countdown, authState, navigation]);

  return (
    <View style={styles.container}>
      {countdown !== null && countdown > 0 && (
        <JaapOverlay
          countdown={countdown}
          total={30}
          subtitle="Aapki application load ho rahi hai, jab tak naam jap kijiye"
          hint="Loading..."
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a0a2e',
  },
});
