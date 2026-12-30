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
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ScreenPager } from './src/components/ScreenPager';
import { TopNavBar } from './src/components/TopNavBar';
import { UndoToast } from './src/components/UndoToast';
import { Transaction } from './src/domain/types';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { RecordScreen } from './src/screens/RecordScreen';
import { SettingsModal } from './src/screens/SettingsModal';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { AppStoreProvider, useAppStore } from './src/state/AppStore';

interface ToastState {
  txId: string;
  message: string;
}

function AppShell() {
  const { palette, repo, refresh } = useAppStore();
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activePage, setActivePage] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const navigateToPage = useCallback((index: number) => {
    setActivePage(index);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const handleSavedTransaction = useCallback(
    (tx: Transaction, summaryText: string) => {
      dismissToast();
      setToast({ txId: tx.id, message: summaryText });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 4000);
    },
    [dismissToast],
  );

  const handleUndo = useCallback(() => {
    if (!toast) return;
    repo.deleteTransaction(toast.txId);
    dismissToast();
    refresh();
  }, [toast, repo, dismissToast, refresh]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (activePage !== 0) {
        navigateToPage(0);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activePage, settingsOpen, navigateToPage]);

  return (
    <View style={[styles.outerFrame, { backgroundColor: Platform.OS === 'web' ? '#0B0814' : palette.bg }]}>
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
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <ScreenPager
          activePage={activePage}
          onPageSelected={setActivePage}
          pages={[
            <RecordScreen key="rec" onSaved={handleSavedTransaction} />,
            <HistoryScreen key="his" onOpenSettings={() => setSettingsOpen(true)} />,
            <SummaryScreen
              key="sum"
              onJumpToHistory={() => navigateToPage(1)}
              onOpenSettings={() => setSettingsOpen(true)}
            />,
          ]}
        />

        {toast ? (
          <UndoToast
            palette={palette}
            message={toast.message}
            onUndo={handleUndo}
            onDismiss={dismissToast}
          />
        ) : null}

        <SettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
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
