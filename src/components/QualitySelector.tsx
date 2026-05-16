import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import FocusableButton from './FocusableButton';
import { colors, spacing, radius } from '../styles/theme';

type Level = {
  index: number;
  height: number;
  width: number;
  bitrate: number;
  label: string;
};

type Props = {
  levels: Level[];
  currentLevel: number;
  onSelect: (levelIndex: number) => void;
  onClose: () => void;
};

export default function QualitySelector({
  levels,
  currentLevel,
  onSelect,
  onClose,
}: Props) {
  const { ref, focusKey } = useFocusable({
    focusKey: 'QUALITY_SELECTOR',
    isFocusBoundary: true,
  });

  return (
    <Pressable style={styles.overlay} onPress={onClose}>
      <FocusContext.Provider value={focusKey}>
        <View ref={ref} style={styles.menu}>
          <Text style={styles.heading}>Quality</Text>
          <FocusableButton
            label="Auto"
            active={currentLevel === -1}
            onPress={() => {
              onSelect(-1);
              onClose();
            }}
            style={styles.option}
            textStyle={styles.optionText}
          />
          {levels.map(l => (
            <FocusableButton
              key={l.index}
              label={l.label}
              active={currentLevel === l.index}
              onPress={() => {
                onSelect(l.index);
                onClose();
              }}
              style={styles.option}
              textStyle={styles.optionText}
            />
          ))}
          <FocusableButton
            label="Close"
            onPress={onClose}
            style={styles.closeBtn}
          />
        </View>
      </FocusContext.Provider>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlayLight,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 32,
    zIndex: 160,
  },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    minWidth: 180,
    elevation: 8,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  option: {
    marginVertical: 3,
    justifyContent: 'flex-start',
    borderWidth: 0,
    borderRadius: radius.sm,
  },
  optionText: {
    fontSize: 14,
  },
  closeBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.accent,
    borderWidth: 0,
  },
});
