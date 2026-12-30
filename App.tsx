import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  Silkscreen_400Regular,
  Silkscreen_700Bold,
} from '@expo-google-fonts/silkscreen';
import { VT323_400Regular } from '@expo-google-fonts/vt323';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { PixelPopup } from './src/components/PixelPopup';
import { ScreenPager } from './src/components/ScreenPager';
import { TopNavBar } from './src/components/TopNavBar';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { RecordScreen } from './src/screens/RecordScreen';
import { SettingsModal, SettingsSectionTarget } from './src/screens/SettingsModal';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { AppStoreProvider, useAppStore } from './src/state/AppStore';

function AppShell() {
  const { palette, drilldown, setDrilldown, popup, dismissPopup } = useAppStore();

  const [activePage, setActivePage] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSectionTarget>('top');

  const navigateToPage = useCallback((index: number) => {
    setActivePage(index);
  }, []);

  const openSettings = useCallback((section: SettingsSectionTarget = 'top') => {
    setSettingsSection(section);
    setSettingsOpen(true);
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (popup) {
        dismissPopup();
        return true;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (activePage === 1 && drilldown) {
        setDrilldown(null);
        return true;
      }
      if (activePage !== 0) {
        navigateToPage(0);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activePage, settingsOpen, drilldown, popup, dismissPopup, setDrilldown, navigateToPage]);

  return (
    <View
      style={[
        styles.outerFrame,
        { backgroundColor: Platform.OS === 'web' ? '#0B0814' : palette.bg },
      ]}
    >
      <SafeAreaView
        style={[
          styles.safe,
          { backgroundColor: palette.bg },
          Platform.OS === 'web' && [styles.webPhoneShell, { borderColor: palette.border }],
        ]}
        edges={['top', 'bottom']}
      >
        <StatusBar style={palette.statusBarStyle} />
        <TopNavBar
          palette={palette}
          activeIndex={activePage}
          onSelectTab={navigateToPage}
          onOpenSettings={() => openSettings('top')}
        />

        <ScreenPager
          activePage={activePage}
          onPageSelected={setActivePage}
          pages={[
            <RecordScreen key="rec" />,
            <HistoryScreen key="his" onOpenSettings={() => openSettings('top')} />,
            <SummaryScreen
              key="sum"
              onJumpToHistory={() => navigateToPage(1)}
              onOpenCycleSettings={() => openSettings('cycle')}
            />,
          ]}
        />

        <SettingsModal
          visible={settingsOpen}
          initialSection={settingsSection}
          onClose={() => setSettingsOpen(false)}
        />

        <PixelPopup palette={palette} popup={popup} onDismiss={dismissPopup} />
      </SafeAreaView>
    </View>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Silkscreen_400Regular,
    Silkscreen_700Bold,
    VT323_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>PIXEL POCKET</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AppStoreProvider>
        <AppShell />
      </AppStoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerFrame: {
    flex: 1,
    alignItems: 'center',
  },
  safe: {
    flex: 1,
    width: '100%',
  },
  webPhoneShell: {
    maxWidth: 430,
    borderLeftWidth: 2,
    borderRightWidth: 2,
  },
  loading: {
    flex: 1,
    backgroundColor: '#141020',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#FFD166',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2,
  },
});
