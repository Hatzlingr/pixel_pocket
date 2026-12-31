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
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { Appearance, BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { PixelPopup } from './src/components/PixelPopup';
import { ScreenPager } from './src/components/ScreenPager';
import { TopNavBar } from './src/components/TopNavBar';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { RecordScreen } from './src/screens/RecordScreen';
import { SettingsModal, SettingsSectionTarget } from './src/screens/SettingsModal';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { AppStoreProvider, useAppStore, usePopupState } from './src/state/AppStore';

if (Platform.OS !== 'web') {
  SplashScreen.preventAutoHideAsync().catch(() => {});
}

function PopupHost() {
  const { palette, dismissPopup } = useAppStore();
  const popup = usePopupState();
  return <PixelPopup palette={palette} popup={popup} onDismiss={dismissPopup} />;
}

function AppShell() {
  const { palette, drilldown, setDrilldown } = useAppStore();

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
    if (Platform.OS !== 'web' && typeof Appearance.setColorScheme === 'function') {
      Appearance.setColorScheme(palette.mode === 'dark_rpg' ? 'dark' : 'light');
    }
  }, [palette.mode]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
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
  }, [activePage, drilldown, setDrilldown, navigateToPage]);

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
        edges={['top', 'bottom', 'left', 'right']}
      >
        <StatusBar style={palette.statusBarStyle} />

        <View
          style={styles.mainContent}
          importantForAccessibility={settingsOpen ? 'no-hide-descendants' : 'auto'}
        >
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
        </View>

        <SettingsModal
          visible={settingsOpen}
          initialSection={settingsSection}
          onClose={() => setSettingsOpen(false)}
        />

        <PopupHost />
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

  useEffect(() => {
    if (Platform.OS !== 'web' && (fontsLoaded || fontError)) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    if (Platform.OS !== 'web') {
      return null;
    }
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>PIXEL POCKET</Text>
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AppStoreProvider>
          <AppShell />
        </AppStoreProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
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
    position: 'relative',
  },
  mainContent: {
    flex: 1,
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
