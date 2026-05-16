import React, { useRef, useCallback } from 'react';
import {
  TextInput,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  TextInputProps,
} from 'react-native';
import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { colors, radius } from '../styles/theme';

type Props = TextInputProps & {
  label?: string;
  focusKey?: string;
  inputRef?: React.RefObject<TextInput>;
};

export default function FocusableInput({ label, focusKey, style, inputRef: externalInputRef, ...props }: Props) {
  const internalRef = useRef<TextInput>(null);
  const inputRef = externalInputRef || internalRef;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const onFocus = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1.02,
      useNativeDriver: true,
      friction: 8,
    }).start();
  }, [scaleAnim]);

  const onBlur = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 8,
    }).start();
  }, [scaleAnim]);

  const { ref, focused } = useFocusable({
    onEnterPress: () => inputRef.current?.focus(),
    onFocus,
    onBlur,
    focusKey,
  });

  return (
    <Pressable onPress={() => inputRef.current?.focus()} accessible={false}>
      <Animated.View
        ref={ref}
        style={[
          styles.container,
          { transform: [{ scale: scaleAnim }] },
          focused && styles.focused,
        ]}>
        {label && <Text style={styles.label}>{label}</Text>}
        <TextInput
          ref={inputRef}
          style={[styles.input, style]}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          {...props}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  focused: {
    borderColor: colors.focusBorder,
    backgroundColor: colors.surfaceLight,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 11,
    marginBottom: 2,
  },
  input: {
    color: colors.text,
    fontSize: 15,
    paddingVertical: 8,
    minWidth: 200,
  },
});
