import React, { useCallback, useEffect, useRef } from 'react';
import { ScrollView, ScrollViewProps } from 'react-native';
import { usePagerControl } from './ScreenPager';

const SAFETY_UNLOCK_MS = 300;

// Prevents Android ComposePagerView (react-native-pager-view v9) from stealing horizontal drags
export function PagerSafeHorizontalScroll({
  children,
  onLayout,
  onContentSizeChange,
  onTouchStart,
  onTouchEnd,
  onTouchCancel,
  onScrollBeginDrag,
  onScrollEndDrag,
  onMomentumScrollEnd,
  ...rest
}: ScrollViewProps) {
  const { setPagerScrollEnabled } = usePagerControl();
  const containerWidthRef = useRef(0);
  const contentWidthRef = useRef(0);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSafetyTimer = useCallback(() => {
    if (safetyTimerRef.current !== null) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const unlockPager = useCallback(() => {
    clearSafetyTimer();
    setPagerScrollEnabled(true);
  }, [clearSafetyTimer, setPagerScrollEnabled]);

  useEffect(() => {
    return () => {
      clearSafetyTimer();
      setPagerScrollEnabled(true);
    };
  }, [clearSafetyTimer, setPagerScrollEnabled]);

  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onLayout={(e) => {
        containerWidthRef.current = e.nativeEvent.layout.width;
        onLayout?.(e);
      }}
      onContentSizeChange={(w, h) => {
        contentWidthRef.current = w;
        onContentSizeChange?.(w, h);
      }}
      onTouchStart={(e) => {
        if (contentWidthRef.current > containerWidthRef.current + 2) {
          setPagerScrollEnabled(false);
          clearSafetyTimer();
          safetyTimerRef.current = setTimeout(() => {
            safetyTimerRef.current = null;
            setPagerScrollEnabled(true);
          }, SAFETY_UNLOCK_MS);
        }
        onTouchStart?.(e);
      }}
      onTouchEnd={(e) => {
        unlockPager();
        onTouchEnd?.(e);
      }}
      onTouchCancel={(e) => {
        unlockPager();
        onTouchCancel?.(e);
      }}
      onScrollBeginDrag={(e) => {
        clearSafetyTimer();
        if (contentWidthRef.current > containerWidthRef.current + 2) {
          setPagerScrollEnabled(false);
        }
        onScrollBeginDrag?.(e);
      }}
      onScrollEndDrag={(e) => {
        unlockPager();
        onScrollEndDrag?.(e);
      }}
      onMomentumScrollEnd={(e) => {
        unlockPager();
        onMomentumScrollEnd?.(e);
      }}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}
