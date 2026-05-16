import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import FocusableButton from './FocusableButton';
import { colors, spacing, radius } from '../styles/theme';

type FilterItem = { id: number; name: string };

type Props = {
  languages: FilterItem[];
  categories: FilterItem[];
  selLangs: number[];
  selCats: number[];
  onToggle: (type: 'lang' | 'cat', id: number) => void;
  onApply: () => void;
  onClear: () => void;
  onClose: () => void;
};

export default function FilterPanel({
  languages,
  categories,
  selLangs,
  selCats,
  onToggle,
  onApply,
  onClear,
  onClose,
}: Props) {
  const { ref, focusKey } = useFocusable({
    focusKey: 'FILTER_PANEL',
    isFocusBoundary: true,
  });

  return (
    <Pressable style={styles.overlay} onPress={onClose}>
      <FocusContext.Provider value={focusKey}>
        <Pressable ref={ref} style={styles.panel} onPress={e => e.stopPropagation()}>
          <Text style={styles.heading}>Filters</Text>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
            <Text style={styles.sectionTitle}>Categories</Text>
            <View style={styles.chipsRow}>
              {categories.map(c => (
                <FocusableButton
                  key={`cat-${c.id}`}
                  label={c.name}
                  active={selCats.includes(c.id)}
                  onPress={() => onToggle('cat', c.id)}
                  style={styles.chip}
                  textStyle={styles.chipText}
                />
              ))}
            </View>
          </ScrollView>

          <View style={styles.actions}>
            <FocusableButton
              label="Apply"
              onPress={onApply}
              style={styles.applyBtn}
            />
            <FocusableButton
              label="Clear All"
              onPress={onClear}
              style={styles.clearBtn}
            />
            <FocusableButton
              label="Close"
              onPress={onClose}
              style={styles.closeBtn}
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
    backgroundColor: colors.overlayLight,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 150,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    width: '80%',
    maxWidth: 600,
    maxHeight: '80%',
  },
  scroll: {
    maxHeight: 400,
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.round,
    minWidth: 50,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: {
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: spacing.xl,
  },
  applyBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 28,
    borderWidth: 0,
  },
  clearBtn: {
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 20,
    borderWidth: 0,
  },
  closeBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 20,
    borderWidth: 0,
  },
});
