import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

const KEYBOARD_HIDE_GRACE_MS = 350;

export function useKeyboardSheetState(active: boolean) {
  const [rawKeyboardHeight, setRawKeyboardHeight] = useState(0);
  const keyboardOpenRef = useRef(false);
  const lastKeyboardHideAtRef = useRef(0);

  useEffect(() => {
    if (!active) {
      keyboardOpenRef.current = false;
      return undefined;
    }

    const initialHeight = Keyboard.metrics?.()?.height ?? 0;
    if (initialHeight > 0 || Keyboard.isVisible()) {
      keyboardOpenRef.current = true;
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      keyboardOpenRef.current = true;
      setRawKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      if (keyboardOpenRef.current) {
        lastKeyboardHideAtRef.current = Date.now();
      }
      keyboardOpenRef.current = false;
      setRawKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [active]);

  const dismissKeyboardIfActive = useCallback((): boolean => {
    const keyboardWasActive =
      keyboardOpenRef.current ||
      Keyboard.isVisible() ||
      Date.now() - lastKeyboardHideAtRef.current < KEYBOARD_HIDE_GRACE_MS;
    if (keyboardWasActive) {
      Keyboard.dismiss();
      return true;
    }
    return false;
  }, []);

  const keyboardHeight = active ? (rawKeyboardHeight || (Keyboard.metrics?.()?.height ?? 0)) : 0;

  return { keyboardHeight, dismissKeyboardIfActive };
}
