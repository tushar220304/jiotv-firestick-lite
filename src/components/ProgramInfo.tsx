import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { colors, spacing, radius } from '../styles/theme';
import { programThumbnailUrl } from '../services/api';

type Props = {
  program: any;
};

export default function ProgramInfo({ program }: Props) {
  if (!program) return null;

  const progress =
    program.startEpoch && program.endEpoch
      ? Math.min(
          100,
          Math.max(
            0,
            ((Date.now() / 1000 - program.startEpoch) /
              (program.endEpoch - program.startEpoch)) *
              100,
          ),
        )
      : 0;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {program.episodeThumbnail ? (
          <Image
            source={{ uri: programThumbnailUrl(program.episodeThumbnail) }}
            style={styles.thumb}
            resizeMode="cover"
          />
        ) : null}
        <View style={styles.details}>
          <Text style={styles.name} numberOfLines={1}>{program.showname}</Text>
          <Text style={styles.time}>
            {program.showtime} — {program.endtime}
          </Text>
          {program.showGenre ? (
            <View style={styles.genrePill}>
              <Text style={styles.genreText}>{program.showGenre}</Text>
            </View>
          ) : null}
          {program.description ? (
            <Text style={styles.desc} numberOfLines={2}>
              {program.description}
            </Text>
          ) : null}
          {progress > 0 && (
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  row: {
    flexDirection: 'row',
  },
  thumb: {
    width: 100,
    height: 66,
    borderRadius: radius.sm,
    marginRight: spacing.md,
  },
  details: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 3,
  },
  time: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  genrePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(245,197,24,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.round,
    marginBottom: 4,
  },
  genreText: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
  },
  desc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  progressBar: {
    height: 3,
    backgroundColor: colors.progressBg,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 6,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
});
