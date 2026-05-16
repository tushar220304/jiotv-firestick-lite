import React, { useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { colors, radius } from '../styles/theme';

type Props = {
  label: string;
  onPress: () => void;
  focusKey?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
  disabled?: boolean;
  active?: boolean;
  icon?: React.ReactNode;
};

export default function FocusableButton({
  label,
  onPress,
  focusKey,
  style,
  textStyle,
  disabled = false,
  active = false,
  icon,
}: Props) {
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  const onFocus = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1.06,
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
    onEnterPress: disabled ? undefined : onPress,
    onFocus,
    onBlur,
    focusKey,
  });

  return (
    <Pressable onPress={disabled ? undefined : onPress} accessible={false}>
      <Animated.View
        ref={ref}
        style={[
          styles.button,
          style,
          { transform: [{ scale: scaleAnim }] },
          focused && styles.focused,
          active && styles.active,
          disabled && styles.disabled,
        ]}>
        {icon && <View style={styles.iconWrap}>{icon}</View>}
        <Text style={[styles.text, textStyle, disabled && styles.disabledText]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: 'transparent',
    minWidth: 72,
  },
  focused: {
    borderColor: colors.focusBorder,
    backgroundColor: colors.surfaceLight,
  },
  active: {
    backgroundColor: colors.primary,
  },
  disabled: {
    opacity: 0.4,
  },
  iconWrap: {
    marginRight: 8,
  },
  text: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  disabledText: {
    color: colors.textDisabled,
  },
});
