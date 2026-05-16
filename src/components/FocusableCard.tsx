import React, { useEffect, useRef, memo } from 'react';
import {
  View,
  Image,
  Text,
  StyleSheet,
  Animated,
  Pressable,
} from 'react-native';
import { colors, radius, focusScale } from '../styles/theme';
import { channelLogoUrl } from '../services/api';
import { useGridFocused } from '../hooks/useGridFocused';

type Props = {
  channel: any;
  onPress: (ch: any) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (channelId: number) => void;
  cardWidth: number;
  cardHeight: number;
  cardImageHeight: number;
  tvFocused?: boolean;
  /** When provided, card subscribes to grid focus events at this index */
  gridIndex?: number;
};

function propsAreEqual(prev: Props, next: Props) {
  return (
    prev.channel?.channel_id === next.channel?.channel_id &&
    prev.tvFocused === next.tvFocused &&
    prev.isFavorite === next.isFavorite &&
    prev.cardWidth === next.cardWidth &&
    prev.cardHeight === next.cardHeight &&
    prev.cardImageHeight === next.cardImageHeight &&
    prev.gridIndex === next.gridIndex
  );
}

export default memo(function FocusableCard({
  channel,
  onPress,
  isFavorite = false,
  onToggleFavorite,
  cardWidth,
  cardHeight,
  cardImageHeight,
  tvFocused = false,
  gridIndex,
}: Props) {
  // Subscribe to grid focus events locally — only this card re-renders on focus change
  // Pass -1 when not in grid mode (FavoritesRow, SimilarChannels use tvFocused prop instead)
  const gridFocused = useGridFocused(gridIndex ?? -1);
  const isFocused = gridIndex !== undefined ? gridFocused : tvFocused;

  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isFocused ? focusScale : 1,
      useNativeDriver: true,
      friction: 8,
    }).start();
  }, [isFocused, scaleAnim]);

  const fontSize = Math.max(10, Math.min(13, cardWidth * 0.06));

  return (
    <Pressable onPress={() => onPress(channel)} accessible={false}>
      <Animated.View
        style={[
          styles.card,
          {
            width: cardWidth,
            height: cardHeight,
            transform: [{ scale: scaleAnim }],
          },
          isFocused && styles.cardFocused,
        ]}>
        {isFavorite && (
          <View style={styles.favBadge}>
            <Text style={styles.favHeart}>{'\u2665'}</Text>
          </View>
        )}

        <View style={[styles.imageWrap, { height: cardImageHeight }]}>
          <Image
            source={{ uri: channelLogoUrl(channel) }}
            style={styles.image}
            resizeMode="contain"
          />
        </View>

        <Text style={[styles.name, { fontSize }]} numberOfLines={2}>
          {channel.channel_name}
        </Text>

        {channel.languageName && (
          <Text style={[styles.meta, { fontSize: fontSize - 2 }]} numberOfLines={1}>
            {channel.languageName}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
}, propsAreEqual);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    margin: 4,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    overflow: 'hidden',
  },
  cardFocused: {
    borderColor: colors.focusBorder,
    backgroundColor: colors.cardFocused,
  },
  imageWrap: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '75%',
    height: '85%',
  },
  name: {
    color: colors.text,
    textAlign: 'center',
    fontWeight: '500',
    marginTop: 2,
  },
  meta: {
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 1,
  },
  favBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    zIndex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  favHeart: {
    color: colors.accent,
    fontSize: 11,
  },
});
