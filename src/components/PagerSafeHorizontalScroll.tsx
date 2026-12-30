import React, { useEffect } from 'react';
import { ScrollView, ScrollViewProps } from 'react-native';
import { usePagerControl } from './ScreenPager';

// Prevents Android ComposePagerView (react-native-pager-view v9) from stealing horizontal drags
export function PagerSafeHorizontalScroll({
  children,
  onTouchStart,
  onTouchEnd,
  onTouchCancel,
  onScrollBeginDrag,
  onScrollEndDrag,
  onMomentumScrollEnd,
  ...rest
}: ScrollViewProps) {
  const { setPagerScrollEnabled } = usePagerControl();

  useEffect(() => {
    return () => setPagerScrollEnabled(true);
  }, [setPagerScrollEnabled]);

  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onTouchStart={(e) => {
        setPagerScrollEnabled(false);
        onTouchStart?.(e);
      }}
      onTouchEnd={(e) => {
        setPagerScrollEnabled(true);
        onTouchEnd?.(e);
      }}
      onTouchCancel={(e) => {
        setPagerScrollEnabled(true);
        onTouchCancel?.(e);
      }}
      onScrollBeginDrag={(e) => {
        setPagerScrollEnabled(false);
        onScrollBeginDrag?.(e);
      }}
      onScrollEndDrag={(e) => {
        setPagerScrollEnabled(true);
        onScrollEndDrag?.(e);
      }}
      onMomentumScrollEnd={(e) => {
        setPagerScrollEnabled(true);
        onMomentumScrollEnd?.(e);
      }}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}
