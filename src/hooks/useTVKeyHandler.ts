import { useEffect } from 'react';
import { DeviceEventEmitter, Platform } from 'react-native';
import {
  SpatialNavigation,
  navigateByDirection,
  getCurrentFocusKey,
  setFocus,
  doesFocusableExist,
  resume,
} from '@noriginmedia/norigin-spatial-navigation';

/**
 * Bridges Android TV D-pad key events to norigin-spatial-navigation.
 *
 * The native TVKeyEventModule in MainActivity intercepts dispatchKeyEvent
 * and emits 'onTVKeyDown' events with the Android keyCode.
 * This hook catches those and manually drives the spatial navigation.
 */

const directionMap: Record<number, string> = {
  19: 'up',    // KEYCODE_DPAD_UP
  20: 'down',  // KEYCODE_DPAD_DOWN
  21: 'left',  // KEYCODE_DPAD_LEFT
  22: 'right', // KEYCODE_DPAD_RIGHT
};

const enterKeyCodes = new Set([
  23,  // KEYCODE_DPAD_CENTER
  66,  // KEYCODE_ENTER
  160, // KEYCODE_NUMPAD_ENTER
]);

export function useTVKeyHandler() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = DeviceEventEmitter.addListener('onTVKeyDown', (evt) => {
      const keyCode: number = evt?.keyCode ?? 0;

      // Debug: log all key events
      if (__DEV__) console.log('[TVKey] keyCode:', keyCode);

      const direction = directionMap[keyCode];
      if (direction) {
        // Ensure navigation is active
        resume();

        // If nothing is focused yet, find a focusable screen and set focus
        const currentKey = getCurrentFocusKey();
        if (!currentKey || currentKey === 'SN:ROOT') {
          const screens = ['CHANNELS_SCREEN', 'PLAYER_SCREEN'];
          for (const screen of screens) {
            if (doesFocusableExist(screen)) {
              setFocus(screen);
              break;
            }
          }
          return;
        }

        navigateByDirection(direction, {});
        return;
      }

      if (enterKeyCodes.has(keyCode)) {
        const focusKey = getCurrentFocusKey();
        if (focusKey && focusKey !== 'SN:ROOT') {
          (SpatialNavigation as any).onEnterPress?.({ pressedKeys: {} });
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);
}
