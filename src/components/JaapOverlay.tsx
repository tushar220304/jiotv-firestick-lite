import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { colors } from '../styles/theme';

type Props = {
  countdown: number;
  total: number;
  subtitle?: string;
  hint?: string;
  channelName?: string;
};

export default function JaapOverlay({
  countdown,
  total,
  subtitle = 'नाम जाप करो',
  hint,
  channelName,
}: Props) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.12,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  const progress = ((total - countdown) / total) * 100;

  return (
    <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
      <View style={styles.content}>
        <Text style={styles.title}>श्री राधे</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        <Animated.Text
          style={[styles.timer, { transform: [{ scale: pulseAnim }] }]}>
          {countdown}
        </Animated.Text>

        <View style={styles.progressTrack}>
          <Animated.View
            style={[styles.progressFill, { width: `${progress}%` }]}
          />
        </View>

        {channelName && (
          <View style={styles.channelPill}>
            <Text style={styles.pillLabel}>UP NEXT</Text>
            <Text style={styles.pillName}>{channelName}</Text>
          </View>
        )}

        {hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.jaapOverlay,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 200,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  title: {
    fontSize: 38,
    fontWeight: 'bold',
    color: colors.jaapGold,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 24,
  },
  timer: {
    fontSize: 60,
    fontWeight: '800',
    color: colors.jaapGold,
    marginBottom: 20,
    includeFontPadding: false,
  },
  progressTrack: {
    width: 240,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 20,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.jaapGold,
    borderRadius: 2,
  },
  channelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 8,
    gap: 8,
  },
  pillLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pillName: {
    color: colors.jaapGold,
    fontSize: 14,
    fontWeight: '600',
  },
  hint: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.3)',
    marginTop: 4,
  },
});
