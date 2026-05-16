import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  BackHandler,
  Image,
  Pressable,
  ScrollView,
  Animated,
  StatusBar,
  DeviceEventEmitter,
  Platform,
} from 'react-native';
import { useNavigation, useRoute, RouteProp, useIsFocused } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import VideoPlayer, { QualityLevel, VideoPlayerRef } from '../components/VideoPlayer';
import ProgramInfo from '../components/ProgramInfo';
import SimilarChannels from '../components/SimilarChannels';
import JaapOverlay from '../components/JaapOverlay';
import MarqueeBar from '../components/MarqueeBar';
import { useEpg } from '../hooks/useEpg';
import { useCountdown } from '../hooks/useCountdown';
import { useFavorites } from '../hooks/useFavorites';
import { useResponsive } from '../hooks/useResponsive';
import * as api from '../services/api';
import { colors, spacing, radius } from '../styles/theme';
import { RootStackParamList } from '../navigation/RootNavigator';

type PlayerRoute = RouteProp<RootStackParamList, 'Player'>;
type NavProp = NativeStackNavigationProp<RootStackParamList, 'Player'>;

export default function PlayerScreen() {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<PlayerRoute>();
  const resp = useResponsive();
  const { channel: initialChannel, channels, favorites: initFavs } =
    route.params;

  const [current, setCurrent] = useState(initialChannel);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [levels, setLevels] = useState<QualityLevel[]>([]);
  const [currentLevel, setCurrentLevel] = useState(-1);
  const [isFullscreen, setIsFullscreen] = useState(
    resp.device === 'phone' || resp.device === 'tv' || resp.isLandscape,
  );

  const videoPlayerRef = useRef<VideoPlayerRef>(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const mountedRef = useRef(true);
  const stallRecoveryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (stallRecoveryTimer.current) clearTimeout(stallRecoveryTimer.current);
    };
  }, []);

  const { currentProgram } = useEpg(current?.channel_id || null);
  const { favorites, toggleFavorite, isFavorite } = useFavorites(channels);

  useEffect(() => {
    if (resp.device !== 'phone') {
      setIsFullscreen(resp.isLandscape || resp.device === 'tv');
    }
  }, [resp.isLandscape, resp.device]);

  const jaap = useCountdown(null);
  const jaapStart = jaap.start;
  const jaapIsActiveRef = useRef(jaap.isActive);
  jaapIsActiveRef.current = jaap.isActive;

  const [pendingChannel, setPendingChannel] = React.useState<any>(null);
  const isScreenFocused = useIsFocused();

  const stallCountRef = useRef(0);

  const prewarmAdjacent = useCallback((ch: any) => {
    if (!channels.length) return;
    const idx = channels.findIndex((c: any) => c.channel_id === ch.channel_id);
    if (idx === -1) return;
    const prevIdx = idx <= 0 ? channels.length - 1 : idx - 1;
    const nextIdx = idx >= channels.length - 1 ? 0 : idx + 1;
    const ids = [channels[prevIdx].channel_id, channels[nextIdx].channel_id];
    api.prewarmChannels(ids);
  }, [channels]);

  const startPlayback = useCallback(async (ch: any) => {
    setCurrent(ch);
    setStreamUrl(null);
    setError('');
    setLevels([]);
    setCurrentLevel(-1);
    setIsPlaying(true);
    stallCountRef.current = 0;

    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();

    try {
      const data = await api.playChannel(ch.channel_id);
      if (!mountedRef.current) return;
      if (data.url) {
        setStreamUrl(data.url);
        // Pre-fetch stream URLs for prev/next channels in background
        prewarmAdjacent(ch);
      } else {
        setError('No stream URL returned');
      }
    } catch (e: any) {
      if (!mountedRef.current) return;
      setError(e?.message || 'Failed to load channel');
    }
  }, [fadeAnim, prewarmAdjacent]);

  // Auto-recover when video stalls (freeze without error)
  const handleStalled = useCallback(async () => {
    if (!current || !isPlaying || !mountedRef.current) return;
    stallCountRef.current += 1;

    if (stallCountRef.current > 5) {
      setError('Stream keeps stalling. Try another channel.');
      return;
    }

    // First attempt: try a lightweight seek-to-live via the player ref
    // This avoids destroying/recreating the player which causes visible flicker
    if (stallCountRef.current <= 2) {
      videoPlayerRef.current?.reload();
      return;
    }

    // Further attempts: fetch a fresh stream URL (the old one may have expired)
    try {
      const data = await api.playChannel(current.channel_id);
      if (!mountedRef.current) return;
      if (data.url) {
        setStreamUrl(null);
        stallRecoveryTimer.current = setTimeout(() => {
          if (!mountedRef.current) return;
          setStreamUrl(data.url!);
          setIsPlaying(true);
        }, 300);
      }
    } catch (e: any) {
      if (!mountedRef.current) return;
      setError(e?.message || 'Failed to reload stream');
    }
  }, [current, isPlaying]);

  useEffect(() => {
    startPlayback(initialChannel);
  }, [initialChannel, startPlayback]);

  const currentRef = useRef(current);
  currentRef.current = current;

  const playChannelWithJaap = useCallback(
    (ch: any) => {
      if (ch.channel_id === currentRef.current?.channel_id) return;
      setPendingChannel(ch);
      setIsPlaying(false);
      setStreamUrl(null);
      jaapStart(10);
    },
    [jaapStart],
  );

  useEffect(() => {
    if (!jaap.isActive && pendingChannel && jaap.countdown === null) {
      startPlayback(pendingChannel);
      setPendingChannel(null);
    }
  }, [jaap.isActive, jaap.countdown, pendingChannel, startPlayback]);

  const navigateChannel = useCallback(
    (direction: string) => {
      if (!channels.length || !currentRef.current || jaapIsActiveRef.current) return;
      const idx = channels.findIndex(
        (ch: any) => ch.channel_id === currentRef.current!.channel_id,
      );
      let newIdx: number;
      if (direction === 'next') {
        newIdx = idx >= channels.length - 1 ? 0 : idx + 1;
      } else {
        newIdx = idx <= 0 ? channels.length - 1 : idx - 1;
      }
      playChannelWithJaap(channels[newIdx]);
    },
    [channels, playChannelWithJaap],
  );

  // TV D-pad handler for PlayerScreen
  useEffect(() => {
    if (Platform.OS !== 'android' || !isScreenFocused) return;
    const sub = DeviceEventEmitter.addListener('onTVKeyDown', (evt) => {
      const keyCode: number = evt?.keyCode ?? 0;
      if (keyCode === 21) navigateChannel('prev');
      else if (keyCode === 22) navigateChannel('next');
      else if (keyCode === 23 || keyCode === 66 || keyCode === 160) {
        setIsPlaying(p => !p);
      } else if (keyCode === 19) {
        videoPlayerRef.current?.showControls();
      }
    });
    return () => sub.remove();
  }, [isScreenFocused, navigateChannel]);

  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isFullscreen && !resp.isLandscape) {
        setIsFullscreen(false);
        return true;
      }
      navigation.goBack();
      return true;
    });
    return () => handler.remove();
  }, [navigation, isFullscreen, resp.isLandscape]);

  const similarChannels = useMemo(() => {
    if (!current) return [];
    return channels
      .filter(
        (ch: any) =>
          ch.channel_id !== current.channel_id &&
          (ch.channelLanguageId === current.channelLanguageId ||
            ch.channelCategoryId === current.channelCategoryId),
      )
      .slice(0, 20);
  }, [current, channels]);

  const currentIdx = current
    ? channels.findIndex((ch: any) => ch.channel_id === current.channel_id)
    : -1;
  const prevChannel =
    channels.length > 0 && currentIdx !== -1
      ? channels[currentIdx <= 0 ? channels.length - 1 : currentIdx - 1]
      : null;
  const nextChannel =
    channels.length > 0 && currentIdx !== -1
      ? channels[currentIdx >= channels.length - 1 ? 0 : currentIdx + 1]
      : null;

  return (
    <View style={[styles.container, isFullscreen && styles.containerFullscreen]}>
        <StatusBar hidden={isFullscreen} />
        {!isFullscreen && <MarqueeBar position="top" />}
        {!isFullscreen && <MarqueeBar position="bottom" />}

        {isFullscreen ? (
          <Animated.View style={[{ opacity: fadeAnim, flex: 1 }]}>
            {jaap.isActive ? (
              <View style={styles.jaapContainerFullscreen}>
                <JaapOverlay
                  countdown={jaap.countdown!}
                  total={10}
                  hint={`Switching to ${pendingChannel?.channel_name}`}
                  channelName={pendingChannel?.channel_name}
                />
              </View>
            ) : (
              <VideoPlayer
                ref={videoPlayerRef}
                streamUrl={streamUrl}
                channel={current}
                program={currentProgram}
                isPlaying={isPlaying}
                isMuted={isMuted}
                onTogglePlay={() => setIsPlaying(p => !p)}
                onToggleMute={() => setIsMuted(m => !m)}
                onBack={() => {
                  if (!resp.isLandscape) {
                    setIsFullscreen(false);
                  } else {
                    navigation.goBack();
                  }
                }}
                onPrevChannel={() => navigateChannel('prev')}
                onNextChannel={() => navigateChannel('next')}
                onQualityLevels={setLevels}
                onError={setError}
                onStalled={handleStalled}
                isFavorite={current ? isFavorite(current.channel_id) : false}
                onToggleFavorite={() =>
                  current && toggleFavorite(current.channel_id)
                }

                currentQuality={currentLevel}
                onSelectQuality={setCurrentLevel}
                levels={levels}
                isFullscreen={true}
                onToggleFullscreen={() => setIsFullscreen(false)}
              />
            )}
          </Animated.View>
        ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>

          <Animated.View style={{ opacity: fadeAnim }}>
            {jaap.isActive ? (
              <View style={styles.jaapContainer}>
                <JaapOverlay
                  countdown={jaap.countdown!}
                  total={10}
                  hint={`Switching to ${pendingChannel?.channel_name}`}
                  channelName={pendingChannel?.channel_name}
                />
              </View>
            ) : (
              <VideoPlayer
                ref={videoPlayerRef}
                streamUrl={streamUrl}
                channel={current}
                program={currentProgram}
                isPlaying={isPlaying}
                isMuted={isMuted}
                onTogglePlay={() => setIsPlaying(p => !p)}
                onToggleMute={() => setIsMuted(m => !m)}
                onBack={() => navigation.goBack()}
                onPrevChannel={() => navigateChannel('prev')}
                onNextChannel={() => navigateChannel('next')}
                onQualityLevels={setLevels}
                onError={setError}
                onStalled={handleStalled}
                isFavorite={current ? isFavorite(current.channel_id) : false}
                onToggleFavorite={() =>
                  current && toggleFavorite(current.channel_id)
                }

                currentQuality={currentLevel}
                onSelectQuality={setCurrentLevel}
                levels={levels}
                isFullscreen={false}
                onToggleFullscreen={() => setIsFullscreen(true)}
              />
            )}
          </Animated.View>

          <View style={styles.belowVideo}>
            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.channelStrip}>
              <Pressable
                onPress={() => navigateChannel('prev')}
                style={styles.channelNavBtn}>
                <Text style={styles.navArrow}>{'\u25C0'}</Text>
                <View style={styles.navChannelInfo}>
                  {prevChannel && (
                    <Image
                      source={{ uri: api.channelLogoUrl(prevChannel) }}
                      style={styles.navThumb}
                      resizeMode="contain"
                    />
                  )}
                  <Text style={styles.navName} numberOfLines={1}>
                    {prevChannel?.channel_name || '\u2014'}
                  </Text>
                </View>
              </Pressable>

              <View style={styles.channelCurrent}>
                {current && (
                  <Image
                    source={{ uri: api.channelLogoUrl(current) }}
                    style={styles.currentLogo}
                    resizeMode="contain"
                  />
                )}
                <View>
                  <Text style={styles.currentName}>{current?.channel_name}</Text>
                  <Text style={styles.currentMeta}>
                    {current?.languageName} {'\u2022'} {current?.categoryName}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => navigateChannel('next')}
                style={[styles.channelNavBtn, { justifyContent: 'flex-end' }]}>
                <View style={[styles.navChannelInfo, { justifyContent: 'flex-end' }]}>
                  <Text style={[styles.navName, { textAlign: 'right' }]} numberOfLines={1}>
                    {nextChannel?.channel_name || '\u2014'}
                  </Text>
                  {nextChannel && (
                    <Image
                      source={{ uri: api.channelLogoUrl(nextChannel) }}
                      style={styles.navThumb}
                      resizeMode="contain"
                    />
                  )}
                </View>
                <Text style={styles.navArrow}>{'\u25B6'}</Text>
              </Pressable>
            </View>

            {currentProgram && <ProgramInfo program={currentProgram} />}

            {similarChannels.length > 0 && (
              <SimilarChannels
                channels={similarChannels}
                onPlay={playChannelWithJaap}
                isFavorite={isFavorite}
              />
            )}

            <View style={{ height: 48 }} />
          </View>
        </ScrollView>
        )}
      </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 28,
    paddingBottom: 28,
  },
  containerFullscreen: {
    paddingTop: 0,
    paddingBottom: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  jaapContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    position: 'relative',
  },
  jaapContainerFullscreen: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
  },
  belowVideo: {
    flex: 1,
  },
  errorBanner: {
    backgroundColor: 'rgba(255,68,68,0.12)',
    paddingVertical: 10,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,68,68,0.2)',
  },
  errorBannerText: {
    color: colors.error,
    fontSize: 13,
  },
  channelStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  channelNavBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 6,
  },
  navArrow: {
    color: colors.textMuted,
    fontSize: 10,
  },
  navChannelInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  navThumb: {
    width: 22,
    height: 22,
    borderRadius: 3,
  },
  navName: {
    color: colors.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  channelCurrent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  currentLogo: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
  },
  currentName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  currentMeta: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
});
