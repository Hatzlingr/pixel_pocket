import React from 'react';
import { StyleSheet, View } from 'react-native';

interface ScreenPagerProps {
  activePage: number;
  onPageSelected: (index: number) => void;
  pages: [React.ReactNode, React.ReactNode, React.ReactNode];
}

export function ScreenPager({ activePage, pages }: ScreenPagerProps) {
  return <View style={styles.pageFill}>{pages[activePage] ?? pages[0]}</View>;
}

const styles = StyleSheet.create({
  pageFill: {
    flex: 1,
  },
});
