import React, { memo } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import FocusableCard from './FocusableCard';
import { colors, spacing } from '../styles/theme';
import { useResponsive } from '../hooks/useResponsive';

type Props = {
  channels: any[];
  onPlay: (ch: any) => void;
};

export default memo(function FavoritesRow({ channels, onPlay }: Props) {
  const resp = useResponsive();
  const { ref, focusKey } = useFocusable({
    focusKey: 'FAVORITES_ROW',
  });

  if (!channels.length) return null;

  const cardW = Math.floor(resp.cardWidth * 0.85);
  const cardH = Math.floor(cardW * 0.78);
  const cardImgH = Math.floor(cardH * 0.58);

  return (
    <FocusContext.Provider value={focusKey}>
      <View ref={ref} style={styles.container}>
        <Text style={styles.title}>{'\u2665'} Favorites</Text>
        <FlatList
          horizontal
          data={channels}
          keyExtractor={item => String(item.channel_id)}
          renderItem={({ item }) => (
            <FocusableCard
              channel={item}
              onPress={onPlay}
              isFavorite
              cardWidth={cardW}
              cardHeight={cardH}
              cardImageHeight={cardImgH}
            />
          )}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.list}
        />
      </View>
    </FocusContext.Provider>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  list: {
    paddingHorizontal: spacing.sm,
  },
});
