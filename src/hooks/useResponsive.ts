import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export type DeviceType = 'phone' | 'tablet' | 'tv';

export interface ResponsiveInfo {
  width: number;
  height: number;
  isPortrait: boolean;
  isLandscape: boolean;
  device: DeviceType;
  numColumns: number;
  cardWidth: number;
  cardHeight: number;
  cardImageHeight: number;
  playerFontScale: number;
  uiFontScale: number;
  controlSize: number;
  iconSize: number;
}

export function useResponsive(): ResponsiveInfo {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const isPortrait = height >= width;
    const isLandscape = !isPortrait;
    const shortSide = Math.min(width, height);

    // Fire Stick Lite: always treat as TV
    let device: DeviceType = 'tv';
    if (shortSide < 600) device = 'phone';
    else if (shortSide < 900) device = 'tablet';

    // Columns based on width — optimized for TV landscape
    let numColumns: number;
    if (width >= 1200) numColumns = 7;
    else if (width >= 900) numColumns = 5;
    else if (width >= 600) numColumns = 4;
    else numColumns = 3;

    // Card sizing
    const horizontalPadding = 16;
    const cardGap = 8;
    const totalGaps = numColumns * cardGap * 2;
    const cardWidth = Math.floor((width - horizontalPadding - totalGaps) / numColumns);
    const cardHeight = Math.floor(cardWidth * 0.78);
    const cardImageHeight = Math.floor(cardHeight * 0.58);

    // Scaling
    const playerFontScale = device === 'tv' ? 1.3 : device === 'tablet' ? 1.1 : 1;
    const uiFontScale = device === 'tv' ? 1.2 : device === 'tablet' ? 1.05 : 1;
    const controlSize = device === 'tv' ? 56 : device === 'tablet' ? 48 : 40;
    const iconSize = device === 'tv' ? 28 : device === 'tablet' ? 24 : 20;

    return {
      width,
      height,
      isPortrait,
      isLandscape,
      device,
      numColumns,
      cardWidth,
      cardHeight,
      cardImageHeight,
      playerFontScale,
      uiFontScale,
      controlSize,
      iconSize,
    };
  }, [width, height]);
}
