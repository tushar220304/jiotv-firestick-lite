import React, { useEffect, useCallback, useRef, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  BackHandler,
  StatusBar,
  Platform,
  DeviceEventEmitter,
  TextInput,
} from 'react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { setFocus as setSpatialFocus, doesFocusableExist } from '@noriginmedia/norigin-spatial-navigation';
import FocusableCard from '../components/FocusableCard';
import FocusableButton from '../components/FocusableButton';
import FocusableInput from '../components/FocusableInput';
import FavoritesRow from '../components/FavoritesRow';
import FilterPanel from '../components/FilterPanel';
import MarqueeBar from '../components/MarqueeBar';
import JaapOverlay from '../components/JaapOverlay';
import { useChannels } from '../hooks/useChannels';
import { useFavorites } from '../hooks/useFavorites';
import { useCountdown } from '../hooks/useCountdown';
import { useResponsive } from '../hooks/useResponsive';
import { useTVGridNav } from '../hooks/useTVGridNav';
import { colors, spacing } from '../styles/theme';
import { focusEmitter } from '../utils/focusEmitter';
import { RootStackParamList } from '../navigation/RootNavigator';

type NavProp = NativeStackNavigationProp<RootStackParamList, 'Channels'>;

export default function ChannelsScreen() {
  const navigation = useNavigation<NavProp>();
  const resp = useResponsive();
  const isScreenFocused = useIsFocused();

  const {
    channels,
    filteredChannels,
    filters,
    selLangs,
    selCats,
    search,
    setSearch,
    loading,
    showFilters,
    setShowFilters,
    activeFilterCount,
    applyFilters,
    clearFilters,
    toggleFilter,
    initialize,
  } = useChannels();

  const { favorites, toggleFavorite, isFavorite, favoriteChannels } =
    useFavorites(channels);

  const favoritesSet = useMemo(() => new Set(favorites), [favorites]);

  const jaap = useCountdown(null);
  const [pendingChannel, setPendingChannel] = React.useState<any>(null);

  const flatListRef = useRef<FlatList>(null);
  const searchInputRef = useRef<TextInput>(null);
  const lastFocusedIndex = useRef(0);

  // Focus zone: 'grid' = D-pad controls the channel grid
  //             'header' = D-pad controls search bar / filter button via spatial nav
  const [focusZone, setFocusZone] = useState<'grid' | 'header'>('grid');

  // Header zone tracks which element has spatial focus
  const headerFocusRef = useRef<'search' | 'filter'>('search');

  useEffect(() => {
    initialize();
  }, [initialize]);

  const jaapStart = jaap.start;
  const handlePlayChannel = useCallback(
    (ch: any) => {
      setPendingChannel(ch);
      jaapStart(10);
    },
    [jaapStart],
  );

  useEffect(() => {
    if (!jaap.isActive && pendingChannel && jaap.countdown === null) {
      navigation.navigate('Player', {
        channel: pendingChannel,
        channels,
        favorites,
      });
      setPendingChannel(null);
    }
  }, [jaap.isActive, jaap.countdown, pendingChannel, navigation, channels, favorites]);

  // Card row height for scroll calculation (card height + vertical margin)
  const rowHeight = resp.cardHeight + 8;

  // TV Grid Navigation (no React state — focus is event-driven)
  const { setFocus: setGridFocus } = useTVGridNav({
    itemCount: filteredChannels.length,
    numColumns: resp.numColumns,
    rowHeight,
    flatListRef,
    enabled: isScreenFocused && !showFilters && !jaap.isActive && focusZone === 'grid',
    onSelect: (index: number) => {
      if (index >= 0 && index < filteredChannels.length) {
        handlePlayChannel(filteredChannels[index]);
      }
    },
    onExitUp: () => {
      // Move focus from grid to header (search bar / filter button)
      setFocusZone('header');
    },
  });

  // When entering header zone, set spatial nav focus on search bar
  useEffect(() => {
    if (focusZone === 'header' && Platform.OS === 'android') {
      headerFocusRef.current = 'search';
      if (doesFocusableExist('CHANNELS_SEARCH')) {
        setSpatialFocus('CHANNELS_SEARCH');
      } else if (doesFocusableExist('CHANNELS_FILTER_BTN')) {
        headerFocusRef.current = 'filter';
        setSpatialFocus('CHANNELS_FILTER_BTN');
      }
    }
  }, [focusZone]);

  // Header zone D-pad listener: handle all directions for search/filter navigation
  useEffect(() => {
    if (Platform.OS !== 'android' || focusZone !== 'header' || !isScreenFocused) return;

    const ENTER_CODES = new Set([23, 66, 160]);

    const sub = DeviceEventEmitter.addListener('onTVKeyDown', (evt) => {
      const keyCode: number = evt?.keyCode ?? 0;

      if (keyCode === 20) {
        // DOWN → return to grid
        setFocusZone('grid');
        setGridFocus(lastFocusedIndex.current);
      } else if (keyCode === 22) {
        // RIGHT → move from search to filter
        if (headerFocusRef.current === 'search' && doesFocusableExist('CHANNELS_FILTER_BTN')) {
          headerFocusRef.current = 'filter';
          setSpatialFocus('CHANNELS_FILTER_BTN');
        }
      } else if (keyCode === 21) {
        // LEFT → move from filter to search
        if (headerFocusRef.current === 'filter' && doesFocusableExist('CHANNELS_SEARCH')) {
          headerFocusRef.current = 'search';
          setSpatialFocus('CHANNELS_SEARCH');
        }
      } else if (ENTER_CODES.has(keyCode)) {
        // ENTER → trigger the focused element's action
        if (headerFocusRef.current === 'search') {
          // Focus the native TextInput for typing
          searchInputRef.current?.focus();
        } else if (headerFocusRef.current === 'filter') {
          setShowFilters(true);
          setFocusZone('grid'); // Return grid control when filters close
        }
      }
    });

    return () => sub.remove();
  }, [focusZone, isScreenFocused, setGridFocus, setShowFilters]);

  // Track last focused index for restoring focus when returning from Player
  useEffect(() => {
    return focusEmitter.subscribe((_prev, next) => {
      lastFocusedIndex.current = next;
    });
  }, []);

  // Restore focus when screen becomes active again (returning from Player)
  useEffect(() => {
    if (isScreenFocused && filteredChannels.length > 0) {
      setGridFocus(lastFocusedIndex.current);
    }
  }, [isScreenFocused]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showFilters) {
        setShowFilters(false);
        return true;
      }
      // If focus is in the header zone, return to grid instead of exiting
      if (focusZone === 'header') {
        setFocusZone('grid');
        setGridFocus(lastFocusedIndex.current);
        return true;
      }
      return false;
    });
    return () => handler.remove();
  }, [showFilters, focusZone, setGridFocus]);

  const renderChannel = useCallback(
    ({ item, index }: { item: any; index: number }) => (
      <FocusableCard
        channel={item}
        onPress={handlePlayChannel}
        isFavorite={favoritesSet.has(item.channel_id)}
        onToggleFavorite={toggleFavorite}
        cardWidth={resp.cardWidth}
        cardHeight={resp.cardHeight}
        cardImageHeight={resp.cardImageHeight}
        gridIndex={index}
      />
    ),
    [handlePlayChannel, favoritesSet, toggleFavorite, resp.cardWidth, resp.cardHeight, resp.cardImageHeight],
  );

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <MarqueeBar position="top" />
      <MarqueeBar position="bottom" />

      {jaap.isActive && (
        <JaapOverlay
          countdown={jaap.countdown!}
          total={10}
          hint={`Channel will play in ${jaap.countdown}s`}
          channelName={pendingChannel?.channel_name}
        />
      )}

      {showFilters && (
        <FilterPanel
          languages={filters.languages}
          categories={filters.categories}
          selLangs={selLangs}
          selCats={selCats}
          onToggle={toggleFilter}
          onApply={applyFilters}
          onClear={clearFilters}
          onClose={() => setShowFilters(false)}
        />
      )}

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>Jio</Text>
            <Text style={styles.logoTV}>TV</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <FocusableButton
            label={`Filters${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`}
            onPress={() => setShowFilters(true)}
            focusKey="CHANNELS_FILTER_BTN"
            style={styles.headerBtn}
            textStyle={styles.headerBtnText}
          />
        </View>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchWrap}>
          <FocusableInput
            placeholder="Search channels..."
            value={search}
            onChangeText={setSearch}
            focusKey="CHANNELS_SEARCH"
            inputRef={searchInputRef}
          />
        </View>
        <Text style={styles.count}>
          {filteredChannels.length} channels
        </Text>
      </View>

      <View style={styles.content}>
        {loading && !channels.length ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={styles.loadingText}>Loading channels...</Text>
          </View>
        ) : filteredChannels.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>No channels found</Text>
            <Text style={styles.emptyHint}>Try adjusting your filters</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={filteredChannels}
            keyExtractor={item => String(item.channel_id)}
            renderItem={renderChannel}
            numColumns={resp.numColumns}
            key={`grid-${resp.numColumns}`}
            contentContainerStyle={styles.grid}
            columnWrapperStyle={styles.gridRow}
            ListHeaderComponent={
              favoriteChannels.length > 0 ? (
                <FavoritesRow
                  channels={favoriteChannels}
                  onPlay={handlePlayChannel}
                />
              ) : null
            }
            showsVerticalScrollIndicator={false}
            initialNumToRender={resp.numColumns * 4}
            maxToRenderPerBatch={resp.numColumns * 2}
            windowSize={5}
            updateCellsBatchingPeriod={50}
            removeClippedSubviews={false}
            onScrollToIndexFailed={() => {}}
            scrollEnabled={Platform.OS !== 'android' || resp.device !== 'tv'}
          />
        )}
      </View>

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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.text,
  },
  logoTV: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.primary,
    marginLeft: 2,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  headerBtn: {
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 0,
  },
  headerBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: 10,
  },
  searchWrap: {
    flex: 1,
  },
  count: {
    color: colors.textMuted,
    fontSize: 12,
  },
  content: {
    flex: 1,
  },
  grid: {
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  gridRow: {
    justifyContent: 'flex-start',
  },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 16,
  },
  emptyHint: {
    color: colors.textMuted,
    fontSize: 13,
  },
});
