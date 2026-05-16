import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import FocusableButton from './FocusableButton';
import { colors, spacing, radius } from '../styles/theme';

type Props = {
  roomCode: string;
  remoteUrl: string;
  connected: boolean;
  onClose: () => void;
  onDisconnect: () => void;
};

export default function RemoteCodeOverlay({
  roomCode,
  remoteUrl,
  connected,
  onClose,
  onDisconnect,
}: Props) {
  const { ref, focusKey } = useFocusable({
    focusKey: 'REMOTE_OVERLAY',
    isFocusBoundary: true,
  });

  return (
    <Pressable style={styles.overlay} onPress={onClose}>
      <FocusContext.Provider value={focusKey}>
        <Pressable ref={ref} style={styles.card} onPress={e => e.stopPropagation()}>
          <Text style={styles.heading}>Phone Remote</Text>

          <Text style={styles.code}>{roomCode}</Text>

          <View style={styles.qrWrap}>
            <QRCode
              value={remoteUrl}
              size={160}
              backgroundColor="#ffffff"
              color="#000000"
            />
          </View>

          <Text style={styles.instruction}>
            Scan with your phone or open:
          </Text>
          <Text style={styles.url} numberOfLines={1}>{remoteUrl}</Text>

          <View style={styles.statusRow}>
            <View
              style={[styles.statusDot, connected && styles.statusConnected]}
            />
            <Text style={styles.statusText}>
              {connected ? 'Phone connected' : 'Waiting for phone...'}
            </Text>
          </View>

          <View style={styles.actions}>
            <FocusableButton
              label="Close"
              onPress={onClose}
              style={styles.closeBtn}
            />
            <FocusableButton
              label="Disconnect"
              onPress={onDisconnect}
              style={styles.disconnectBtn}
            />
          </View>
        </Pressable>
      </FocusContext.Provider>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 170,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    minWidth: 320,
    maxWidth: '90%',
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.lg,
  },
  code: {
    fontSize: 42,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 8,
    marginBottom: spacing.lg,
  },
  qrWrap: {
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: radius.md,
    marginBottom: spacing.lg,
  },
  instruction: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  url: {
    fontSize: 11,
    color: colors.primary,
    marginBottom: spacing.lg,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textMuted,
    marginRight: 8,
  },
  statusConnected: {
    backgroundColor: colors.success,
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  closeBtn: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 0,
  },
  disconnectBtn: {
    backgroundColor: colors.accent,
    borderWidth: 0,
  },
});
