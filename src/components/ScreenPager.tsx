import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';

interface ScreenPagerProps {
  activePage: number;
  onPageSelected: (index: number) => void;
  pages: [React.ReactNode, React.ReactNode, React.ReactNode];
}

export function ScreenPager({ activePage, onPageSelected, pages }: ScreenPagerProps) {
  const pagerRef = useRef<PagerView>(null);

  useEffect(() => {
    pagerRef.current?.setPage(activePage);
  }, [activePage]);

  return (
    <PagerView
      ref={pagerRef}
      style={styles.pager}
      initialPage={0}
      onPageSelected={(e) => onPageSelected(e.nativeEvent.position)}
    >
      <View key="record" style={styles.pageFill}>
        {pages[0]}
      </View>
      <View key="history" style={styles.pageFill}>
        {pages[1]}
      </View>
      <View key="summary" style={styles.pageFill}>
        {pages[2]}
      </View>
    </PagerView>
  );
}

const styles = StyleSheet.create({
  pager: {
    flex: 1,
  },
  pageFill: {
    flex: 1,
  },
});
