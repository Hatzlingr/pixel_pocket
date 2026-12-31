import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { useReduceMotion } from '../hooks/useReduceMotion';

interface PagerControlValue {
  setPagerScrollEnabled: (enabled: boolean) => void;
}

const PagerControlContext = createContext<PagerControlValue>({
  setPagerScrollEnabled: () => {},
});

export function usePagerControl(): PagerControlValue {
  return useContext(PagerControlContext);
}

interface ScreenPagerProps {
  activePage: number;
  onPageSelected: (index: number) => void;
  pages: [React.ReactNode, React.ReactNode, React.ReactNode];
}

export function ScreenPager({ activePage, onPageSelected, pages }: ScreenPagerProps) {
  const pagerRef = useRef<PagerView>(null);
  const lastNativePageRef = useRef(activePage);
  const reduceMotion = useReduceMotion();

  const setPagerScrollEnabled = useCallback((enabled: boolean) => {
    pagerRef.current?.setScrollEnabled(enabled);
  }, []);

  useEffect(() => {
    if (activePage !== lastNativePageRef.current) {
      lastNativePageRef.current = activePage;
      if (reduceMotion) {
        pagerRef.current?.setPageWithoutAnimation(activePage);
      } else {
        pagerRef.current?.setPage(activePage);
      }
    }
    // Always re-enable pager scroll after any page transition
    pagerRef.current?.setScrollEnabled(true);
  }, [activePage, reduceMotion]);

  const pagerControlValue = useMemo(
    () => ({ setPagerScrollEnabled }),
    [setPagerScrollEnabled],
  );

  return (
    <PagerControlContext value={pagerControlValue}>
      <PagerView
        ref={pagerRef}
        style={styles.pager}
        initialPage={0}
        onPageSelected={(e) => {
          const pos = e.nativeEvent.position;
          lastNativePageRef.current = pos;
          pagerRef.current?.setScrollEnabled(true);
          onPageSelected(pos);
        }}
      >
        <View key="record" collapsable={false} style={styles.pageFill}>
          {pages[0]}
        </View>
        <View key="history" collapsable={false} style={styles.pageFill}>
          {pages[1]}
        </View>
        <View key="summary" collapsable={false} style={styles.pageFill}>
          {pages[2]}
        </View>
      </PagerView>
    </PagerControlContext>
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
