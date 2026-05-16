import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { colors } from '../styles/theme';

const MARQUEE_TEXT =
  '  \u0936\u094D\u0930\u0940 \u0930\u093E\u0927\u0947    Shree Radhe    \u0936\u094D\u0930\u0940 \u0930\u093E\u0927\u0947    Shree Radhe  ';

type Props = {
  position: 'top' | 'bottom';
};

export default function MarqueeBar({ position }: Props) {
  const translateX = useRef(new Animated.Value(0)).current;
  const [copyWidth, setCopyWidth] = useState(0);
  const reverse = position === 'bottom';

  useEffect(() => {
    if (copyWidth === 0) return;

    // Scroll exactly one copy width so it loops seamlessly
    const from = reverse ? -copyWidth : 0;
    const to = reverse ? 0 : -copyWidth;

    translateX.setValue(from);
    const anim = Animated.loop(
      Animated.timing(translateX, {
        toValue: to,
        duration: 20000,
        useNativeDriver: true,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [translateX, reverse, copyWidth]);

  return (
    <View style={[styles.bar, position === 'top' ? styles.top : styles.bottom]}>
      <Animated.View style={[styles.row, { transform: [{ translateX }] }]}>
        {/* Render 3 copies side-by-side: when one scrolls away, the next takes its place */}
        <Text
          style={styles.text}
          numberOfLines={1}
          onLayout={e => {
            if (copyWidth === 0) {
              setCopyWidth(e.nativeEvent.layout.width);
            }
          }}>
          {MARQUEE_TEXT}
        </Text>
        <Text style={styles.text} numberOfLines={1}>
          {MARQUEE_TEXT}
        </Text>
        <Text style={styles.text} numberOfLines={1}>
          {MARQUEE_TEXT}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 28,
    backgroundColor: colors.primary,
    overflow: 'hidden',
    justifyContent: 'center',
    zIndex: 100,
  },
  top: {
    top: 0,
  },
  bottom: {
    bottom: 0,
  },
  row: {
    flexDirection: 'row',
  },
  text: {
    color: colors.background,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
    lineHeight: 28,
  },
});
