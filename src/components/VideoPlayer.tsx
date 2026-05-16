import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  forwardRef,
  useImperativeHandle,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  Image,
  ActivityIndicator,
} from 'react-native';
import Video from 'react-native-video';
import LinearGradient from 'react-native-linear-gradient';
import { colors, spacing, radius } from '../styles/theme';
import { useResponsive } from '../hooks/useResponsive';
import * as api from '../services/api';

// ────────────── Types ──────────────

export type QualityLevel = {
  index: number;
  height: number;
  width: number;
  bitrate: number;
  label: string;
};

export type AspectMode = 'contain' | 'cover' | 'stretch';
const ASPECT_MODES: AspectMode[] = ['contain', 'cover', 'stretch'];
const ASPECT_LABELS: Record<AspectMode, string> = {
  contain: 'FIT',
  cover: 'FILL',
  stretch: 'STRETCH',
};

type Props = {
  streamUrl: string | null;
  channel: any;
  program: any;
  isPlaying: boolean;
  isMuted: boolean;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onBack: () => void;
  onPrevChannel: () => void;
  onNextChannel: () => void;
  onQualityLevels: (levels: QualityLevel[]) => void;
  onError: (msg: string) => void;
  onStalled?: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  currentQuality: number;
  onSelectQuality: (level: number) => void;
  levels: QualityLevel[];
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
};

export type VideoPlayerRef = {
  showControls: () => void;
  reload: () => void;
};

const STALL_CHECK_INTERVAL = 5000;  // Check every 5s (faster detection)
const STALL_THRESHOLD = 15000;      // Consider stalled if no progress for 15s

const CONTROLS_TIMEOUT = 5000;

// ── Live sync constants ──
const LIVE_SYNC_INTERVAL = 20000;   // Check live drift every 20s
const MAX_LIVE_DRIFT = 12;          // Seek to live edge if >12s behind
const DESYNC_CHECK_INTERVAL = 10000; // Check for A/V desync every 10s
const DESYNC_NUDGE_THRESHOLD = 3;   // Nudge seek after 3 stagnant checks

// ────────────── Component ──────────────

const VideoPlayer = forwardRef<VideoPlayerRef, Props>(
  (
    {
      streamUrl,
      channel,
      program,
      isPlaying,
      isMuted,
      onTogglePlay,
      onToggleMute,
      onBack,
      onPrevChannel,
      onNextChannel,
      onQualityLevels,
      onError,
      onStalled,
      isFavorite,
      onToggleFavorite,
      currentQuality,
      onSelectQuality,
      levels,
      isFullscreen,
      onToggleFullscreen,
    },
    ref,
  ) => {
    const resp = useResponsive();
    const videoRef = useRef<any>(null);

    // ── State ──
    const [controlsVisible, setControlsVisible] = useState(true);
    const [isBuffering, setIsBuffering] = useState(false);
    const [showQualityMenu, setShowQualityMenu] = useState(false);
    const [aspectMode, setAspectMode] = useState<AspectMode>('contain');
    const [videoError, setVideoError] = useState(false);

    // ── Stall detection ──
    const lastProgressTime = useRef<number>(0);
    const lastCurrentTime = useRef<number>(-1);
    const stallTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const onStalledRef = useRef(onStalled);
    onStalledRef.current = onStalled;

    // ── Live sync & desync recovery ──
    const playableDurationRef = useRef<number>(0);
    const liveSyncTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const desyncTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const desyncStagnantCount = useRef<number>(0);
    const lastDesyncCheckTime = useRef<number>(-1);

    // ── Animations ──
    const controlsOpacity = useRef(new Animated.Value(1)).current;
    const controlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const playPauseScale = useRef(new Animated.Value(1)).current;

    // ── Expose methods ──
    useImperativeHandle(ref, () => ({
      showControls: () => showControlsWithTimer(),
      reload: () => {
        // Seek to near live edge to force ExoPlayer resync
        if (videoRef.current?.seek) {
          const liveEdge = playableDurationRef.current;
          videoRef.current.seek(liveEdge > 2 ? liveEdge - 1 : 0);
        }
      },
    }));

    // ── Controls fade ──
    const fadeIn = useCallback(() => {
      Animated.timing(controlsOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }, [controlsOpacity]);

    const fadeOut = useCallback(() => {
      Animated.timing(controlsOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setControlsVisible(false);
        setShowQualityMenu(false);
      });
    }, [controlsOpacity]);

    const showControlsWithTimer = useCallback(() => {
      if (!controlsVisible) {
        setControlsVisible(true);
        controlsOpacity.setValue(0);
      }
      fadeIn();
      if (controlsTimer.current) clearTimeout(controlsTimer.current);
      controlsTimer.current = setTimeout(() => {
        if (isPlaying) fadeOut();
      }, CONTROLS_TIMEOUT);
    }, [controlsVisible, isPlaying, fadeIn, fadeOut, controlsOpacity]);

    const hideControls = useCallback(() => {
      if (controlsTimer.current) clearTimeout(controlsTimer.current);
      fadeOut();
    }, [fadeOut]);

    useEffect(() => {
      return () => {
        if (controlsTimer.current) clearTimeout(controlsTimer.current);
      };
    }, []);

    // Show controls on pause
    useEffect(() => {
      if (!isPlaying) {
        showControlsWithTimer();
        if (controlsTimer.current) clearTimeout(controlsTimer.current);
      }
    }, [isPlaying]);

    // Initial show
    useEffect(() => {
      showControlsWithTimer();
    }, []);

    // ── Play/pause bounce ──
    const bouncePlayPause = useCallback(() => {
      Animated.sequence([
        Animated.timing(playPauseScale, {
          toValue: 0.85,
          duration: 80,
          useNativeDriver: true,
        }),
        Animated.spring(playPauseScale, {
          toValue: 1,
          friction: 4,
          useNativeDriver: true,
        }),
      ]).start();
    }, [playPauseScale]);

    // ── Tap handler (single tap toggles controls) ──
    const handleTap = useCallback(() => {
      if (controlsVisible) hideControls();
      else showControlsWithTimer();
    }, [controlsVisible, hideControls, showControlsWithTimer]);

    // ── Aspect mode cycle ──
    const cycleAspect = useCallback(() => {
      setAspectMode(prev => {
        const idx = ASPECT_MODES.indexOf(prev);
        return ASPECT_MODES[(idx + 1) % ASPECT_MODES.length];
      });
    }, []);

    // ── Video callbacks (react-native-video v5 API) ──
    const onVideoLoad = useCallback(
      (data: any) => {
        setIsBuffering(false);
        setVideoError(false);
        // v5: videoTracks may be available via onLoad data
        if (data.videoTracks && data.videoTracks.length > 0) {
          const lvls = data.videoTracks.map((t: any, i: number) => ({
            index: i,
            height: t.height || 0,
            width: t.width || 0,
            bitrate: t.bitrate || 0,
            label: t.height
              ? `${t.height}p`
              : `${Math.round((t.bitrate || 0) / 1000)}k`,
          }));
          onQualityLevels(lvls);
        }
      },
      [onQualityLevels],
    );

    const onVideoError = useCallback(
      (e: any) => {
        setIsBuffering(false);
        const msg =
          e?.error?.errorString || e?.error?.errorCode || 'Unknown playback error';
        // Try auto-recovery first via stall handler; only show error if no handler
        if (onStalledRef.current) {
          onStalledRef.current();
        } else {
          setVideoError(true);
          onError(`Playback failed: ${msg}`);
        }
      },
      [onError],
    );

    const onVideoBuffer = useCallback((data: any) => {
      setIsBuffering(data.isBuffering);
    }, []);

    const hasReceivedProgress = useRef(false);

    const onVideoProgress = useCallback((data: any) => {
      const now = Date.now();
      hasReceivedProgress.current = true;

      // Track playable duration (live edge position)
      if (data.playableDuration) {
        playableDurationRef.current = data.playableDuration;
      } else if (data.seekableDuration) {
        playableDurationRef.current = data.seekableDuration;
      }

      if (data.currentTime !== lastCurrentTime.current) {
        lastCurrentTime.current = data.currentTime;
        lastProgressTime.current = now;
        desyncStagnantCount.current = 0; // Reset desync counter on real progress
      }
    }, []);

    const onVideoEnd = useCallback(() => {
      // Live streams shouldn't end — treat as stall and recover
      onStalledRef.current?.();
    }, []);

    // Stall detection: check if currentTime has stopped advancing
    useEffect(() => {
      if (!streamUrl || !isPlaying) {
        if (stallTimerRef.current) {
          clearInterval(stallTimerRef.current);
          stallTimerRef.current = null;
        }
        return;
      }

      lastProgressTime.current = Date.now();
      lastCurrentTime.current = -1;
      hasReceivedProgress.current = false;

      stallTimerRef.current = setInterval(() => {
        // Only check for stall after we've received at least one progress event
        if (!hasReceivedProgress.current) return;
        const elapsed = Date.now() - lastProgressTime.current;
        if (elapsed > STALL_THRESHOLD) {
          onStalledRef.current?.();
          // Reset so we don't fire repeatedly
          lastProgressTime.current = Date.now();
          hasReceivedProgress.current = false;
        }
      }, STALL_CHECK_INTERVAL);

      return () => {
        if (stallTimerRef.current) {
          clearInterval(stallTimerRef.current);
          stallTimerRef.current = null;
        }
      };
    }, [streamUrl, isPlaying]);

    // ── Live edge drift correction ──
    // If player drifts too far behind the live edge, seek forward to resync
    useEffect(() => {
      if (!streamUrl || !isPlaying) {
        if (liveSyncTimerRef.current) {
          clearInterval(liveSyncTimerRef.current);
          liveSyncTimerRef.current = null;
        }
        return;
      }

      liveSyncTimerRef.current = setInterval(() => {
        const playable = playableDurationRef.current;
        const current = lastCurrentTime.current;
        if (playable > 0 && current > 0) {
          const drift = playable - current;
          if (drift > MAX_LIVE_DRIFT) {
            // Drifted too far behind live edge — seek to ~2s before live edge
            videoRef.current?.seek(playable - 2);
            lastCurrentTime.current = playable - 2;
            lastProgressTime.current = Date.now();
          }
        }
      }, LIVE_SYNC_INTERVAL);

      return () => {
        if (liveSyncTimerRef.current) {
          clearInterval(liveSyncTimerRef.current);
          liveSyncTimerRef.current = null;
        }
      };
    }, [streamUrl, isPlaying]);

    // ── Audio/Video desync recovery ──
    // Detects when progress events fire but currentTime doesn't advance
    // (video frozen while audio plays, or vice versa). Forces a small seek
    // to nudge ExoPlayer's decoders back into sync.
    useEffect(() => {
      if (!streamUrl || !isPlaying) {
        if (desyncTimerRef.current) {
          clearInterval(desyncTimerRef.current);
          desyncTimerRef.current = null;
        }
        desyncStagnantCount.current = 0;
        lastDesyncCheckTime.current = -1;
        return;
      }

      desyncTimerRef.current = setInterval(() => {
        if (!hasReceivedProgress.current) return;
        const current = lastCurrentTime.current;

        if (current > 0 && current === lastDesyncCheckTime.current) {
          // currentTime hasn't changed since last check — possible desync
          desyncStagnantCount.current += 1;

          if (desyncStagnantCount.current >= DESYNC_NUDGE_THRESHOLD) {
            // Force a small forward seek to re-synchronize A/V decoders
            const target = playableDurationRef.current > 2
              ? playableDurationRef.current - 2
              : current + 0.5;
            videoRef.current?.seek(target);
            desyncStagnantCount.current = 0;
            lastProgressTime.current = Date.now();
          }
        } else {
          desyncStagnantCount.current = 0;
        }

        lastDesyncCheckTime.current = current;
      }, DESYNC_CHECK_INTERVAL);

      return () => {
        if (desyncTimerRef.current) {
          clearInterval(desyncTimerRef.current);
          desyncTimerRef.current = null;
        }
      };
    }, [streamUrl, isPlaying]);

    // ── Quality label ──
    const qualityLabel =
      currentQuality === -1
        ? 'Auto'
        : levels[currentQuality]?.label || 'Auto';

    const qualityBadge =
      levels.length > 0 && currentQuality !== -1 && levels[currentQuality]?.height >= 720
        ? 'HD'
        : levels.length > 0
        ? 'SD'
        : null;

    // ── Sizing ──
    const fs = resp.playerFontScale;

    return (
      <View style={[styles.container, isFullscreen && styles.containerFullscreen]}>
        {/* ── Video (react-native-video v5 API) ── */}
        {streamUrl ? (
          <Video
            ref={videoRef}
            source={{ uri: streamUrl }}
            style={styles.video}
            resizeMode={aspectMode}
            paused={!isPlaying}
            muted={isMuted}
            onLoad={onVideoLoad}
            onBuffer={onVideoBuffer}
            onError={onVideoError}
            onProgress={onVideoProgress}
            onEnd={onVideoEnd}
            progressUpdateInterval={1000}
            useTextureView={false}
            selectedVideoTrack={
              currentQuality === -1
                ? { type: 'resolution', value: 1080 }
                : { type: 'index', value: currentQuality }
            }
            bufferConfig={{
              minBufferMs: 5000,
              maxBufferMs: 15000,
              bufferForPlaybackMs: 1500,
              bufferForPlaybackAfterRebufferMs: 3000,
            }}
            maxBitRate={0}
          />
        ) : (
          <View style={styles.placeholder}>
            {videoError ? (
              <View style={styles.errorContainer}>
                <Text style={[styles.errorIcon, { fontSize: 36 * fs }]}>!</Text>
                <Text style={[styles.errorText, { fontSize: 14 * fs }]}>
                  Unable to play this channel
                </Text>
                <Pressable
                  onPress={() => {
                    setVideoError(false);
                    onError('');
                  }}
                  style={styles.retryBtn}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            ) : (
              <ActivityIndicator size="large" color={colors.accent} />
            )}
          </View>
        )}

        {/* ── Buffering spinner ── */}
        {isBuffering && streamUrl && (
          <View style={styles.bufferingOverlay}>
            <ActivityIndicator size="large" color="#fff" />
          </View>
        )}

        {/* ── Touch layer ── */}
        <View style={styles.touchLayer}>
          <Pressable style={styles.touchArea} onPress={handleTap} />
        </View>

        {/* ── Controls overlay ── */}
        {controlsVisible && (
          <Animated.View
            style={[styles.controlsOverlay, { opacity: controlsOpacity }]}
            pointerEvents="box-none">
            {/* ── TOP BAR ── */}
            <LinearGradient
              colors={['rgba(0,0,0,0.82)', 'rgba(0,0,0,0.3)', 'transparent']}
              style={styles.topGradient}>
              <View style={styles.topBar}>
                <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
                  <Text style={[styles.backArrow, { fontSize: 20 * fs }]}>
                    {'\u2190'}
                  </Text>
                </Pressable>

                <View style={styles.topInfo}>
                  {channel && (
                    <Image
                      source={{ uri: api.channelLogoUrl(channel) }}
                      style={[
                        styles.topLogo,
                        {
                          width: 28 * fs,
                          height: 28 * fs,
                        },
                      ]}
                      resizeMode="contain"
                    />
                  )}
                  <View style={styles.topTextWrap}>
                    <Text
                      style={[styles.topChannelName, { fontSize: 15 * fs }]}
                      numberOfLines={1}>
                      {channel?.channel_name}
                    </Text>
                    {program && (
                      <Text
                        style={[styles.topProgramName, { fontSize: 12 * fs }]}
                        numberOfLines={1}>
                        {program.showname}
                      </Text>
                    )}
                  </View>
                </View>

                <View style={styles.topBadges}>
                  <View style={styles.liveBadge}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveText}>LIVE</Text>
                  </View>
                  {qualityBadge && (
                    <View
                      style={[
                        styles.qualityBadge,
                        qualityBadge === 'HD' && styles.hdBadge,
                      ]}>
                      <Text style={styles.qualityBadgeText}>{qualityBadge}</Text>
                    </View>
                  )}
                </View>
              </View>
            </LinearGradient>

            {/* ── CENTER CONTROLS ── */}
            <View style={styles.centerControls} pointerEvents="box-none">
              <Pressable
                onPress={() => {
                  onPrevChannel();
                  showControlsWithTimer();
                }}
                style={[
                  styles.centerBtn,
                  { width: resp.controlSize, height: resp.controlSize, borderRadius: resp.controlSize / 2 },
                ]}>
                <Text style={[styles.centerBtnIcon, { fontSize: resp.iconSize }]}>
                  {'\u23EE'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  bouncePlayPause();
                  onTogglePlay();
                  showControlsWithTimer();
                }}
                style={[
                  styles.playPauseOuter,
                  {
                    width: resp.controlSize * 1.5,
                    height: resp.controlSize * 1.5,
                    borderRadius: resp.controlSize * 0.75,
                  },
                ]}>
                <Animated.View
                  style={[
                    styles.playPauseInner,
                    {
                      width: resp.controlSize * 1.5,
                      height: resp.controlSize * 1.5,
                      borderRadius: resp.controlSize * 0.75,
                      transform: [{ scale: playPauseScale }],
                    },
                  ]}>
                  <Text
                    style={[styles.playPauseIcon, { fontSize: resp.iconSize * 1.4 }]}>
                    {isPlaying ? '\u23F8' : '\u25B6'}
                  </Text>
                </Animated.View>
              </Pressable>

              <Pressable
                onPress={() => {
                  onNextChannel();
                  showControlsWithTimer();
                }}
                style={[
                  styles.centerBtn,
                  { width: resp.controlSize, height: resp.controlSize, borderRadius: resp.controlSize / 2 },
                ]}>
                <Text style={[styles.centerBtnIcon, { fontSize: resp.iconSize }]}>
                  {'\u23ED'}
                </Text>
              </Pressable>
            </View>

            {/* ── BOTTOM BAR ── */}
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0.88)']}
              style={styles.bottomGradient}>
              <View style={styles.liveBar}>
                <View style={styles.liveBarFill} />
              </View>

              <View style={styles.bottomRow}>
                <View style={styles.bottomLeft}>
                  <Pressable
                    onPress={() => {
                      onToggleMute();
                      showControlsWithTimer();
                    }}
                    style={styles.bottomBtn}
                    hitSlop={8}>
                    <Text style={[styles.bottomIcon, { fontSize: 16 * fs }]}>
                      {isMuted ? '\uD83D\uDD07' : '\uD83D\uDD0A'}
                    </Text>
                  </Pressable>

                  <Text style={[styles.bottomLabel, { fontSize: 12 * fs }]}>
                    {channel?.channel_name}
                  </Text>
                </View>

                <View style={styles.bottomRight}>
                  <Pressable
                    onPress={() => {
                      setShowQualityMenu(q => !q);
                      showControlsWithTimer();
                    }}
                    style={styles.chipBtn}>
                    <Text style={styles.chipText}>{qualityLabel}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      cycleAspect();
                      showControlsWithTimer();
                    }}
                    style={styles.chipBtn}>
                    <Text style={styles.chipText}>
                      {ASPECT_LABELS[aspectMode]}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      onToggleFavorite();
                      showControlsWithTimer();
                    }}
                    style={styles.bottomBtn}
                    hitSlop={8}>
                    <Text
                      style={[
                        styles.bottomIcon,
                        { fontSize: 16 * fs },
                        isFavorite && { color: colors.primary },
                      ]}>
                      {isFavorite ? '\u2665' : '\u2661'}
                    </Text>
                  </Pressable>

                  {onToggleFullscreen && (
                    <Pressable
                      onPress={() => {
                        onToggleFullscreen();
                        showControlsWithTimer();
                      }}
                      style={styles.bottomBtn}
                      hitSlop={8}>
                      <Text style={[styles.bottomIcon, { fontSize: 16 * fs }]}>
                        {isFullscreen ? '\u2750' : '\u26F6'}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </LinearGradient>

            {/* ── Quality menu ── */}
            {showQualityMenu && levels.length > 0 && (
              <Pressable
                style={styles.qualityOverlay}
                onPress={() => setShowQualityMenu(false)}>
                <View style={styles.qualityMenu}>
                  <Text style={styles.qualityMenuTitle}>Quality</Text>
                  <Pressable
                    onPress={() => {
                      onSelectQuality(-1);
                      setShowQualityMenu(false);
                    }}
                    style={[
                      styles.qualityOption,
                      currentQuality === -1 && styles.qualityOptionActive,
                    ]}>
                    <Text
                      style={[
                        styles.qualityOptionText,
                        currentQuality === -1 && styles.qualityOptionTextActive,
                      ]}>
                      Auto
                    </Text>
                  </Pressable>
                  {levels.map(l => (
                    <Pressable
                      key={l.index}
                      onPress={() => {
                        onSelectQuality(l.index);
                        setShowQualityMenu(false);
                      }}
                      style={[
                        styles.qualityOption,
                        currentQuality === l.index && styles.qualityOptionActive,
                      ]}>
                      <Text
                        style={[
                          styles.qualityOptionText,
                          currentQuality === l.index &&
                            styles.qualityOptionTextActive,
                        ]}>
                        {l.label}
                      </Text>
                      {l.height >= 720 && (
                        <View style={styles.hdTag}>
                          <Text style={styles.hdTagText}>HD</Text>
                        </View>
                      )}
                    </Pressable>
                  ))}
                </View>
              </Pressable>
            )}
          </Animated.View>
        )}
      </View>
    );
  },
);

export default VideoPlayer;

// ────────────── Styles ──────────────

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    position: 'relative',
    overflow: 'hidden',
  },
  containerFullscreen: {
    flex: 1,
    aspectRatio: undefined,
  },
  video: {
    ...StyleSheet.absoluteFillObject,
  },
  placeholder: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  errorContainer: {
    alignItems: 'center',
    padding: 20,
  },
  errorIcon: {
    color: colors.textMuted,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  errorText: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  retryText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  bufferingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 5,
  },
  touchLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 15,
  },
  touchArea: {
    flex: 1,
  },
  controlsOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 10,
    paddingHorizontal: 12,
    paddingBottom: 32,
    zIndex: 22,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  backArrow: {
    color: '#fff',
    fontWeight: 'bold',
  },
  topInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  topLogo: {
    borderRadius: 4,
    marginRight: 8,
  },
  topTextWrap: {
    flex: 1,
  },
  topChannelName: {
    color: '#fff',
    fontWeight: '700',
  },
  topProgramName: {
    color: 'rgba(255,255,255,0.6)',
    marginTop: 1,
  },
  topBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 8,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.live,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.xs,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#fff',
    marginRight: 4,
  },
  liveText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  qualityBadge: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radius.xs,
  },
  hdBadge: {
    borderColor: colors.primary,
  },
  qualityBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },
  centerControls: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 36,
    zIndex: 21,
  },
  centerBtn: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerBtnIcon: {
    color: '#fff',
  },
  playPauseOuter: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  playPauseInner: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playPauseIcon: {
    color: '#fff',
  },
  bottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 40,
    paddingBottom: 8,
    paddingHorizontal: 12,
    zIndex: 22,
  },
  liveBar: {
    height: 3,
    backgroundColor: colors.progressBg,
    borderRadius: 1.5,
    marginBottom: 8,
    overflow: 'hidden',
  },
  liveBarFill: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: 1.5,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bottomLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  bottomRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bottomBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomIcon: {
    color: '#fff',
  },
  bottomLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '500',
    flex: 1,
  },
  chipBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
  },
  chipText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  qualityOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: 12,
    zIndex: 25,
  },
  qualityMenu: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 12,
    minWidth: 160,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  qualityMenuTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
    paddingHorizontal: 8,
  },
  qualityOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
  },
  qualityOptionActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  qualityOptionText: {
    color: colors.textSecondary,
    fontSize: 14,
    flex: 1,
  },
  qualityOptionTextActive: {
    color: colors.text,
    fontWeight: '600',
  },
  hdTag: {
    backgroundColor: colors.primary,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 2,
    marginLeft: 6,
  },
  hdTagText: {
    color: '#000',
    fontSize: 8,
    fontWeight: '900',
  },
});
