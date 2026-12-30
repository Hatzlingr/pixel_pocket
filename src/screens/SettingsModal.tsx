import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelBox } from '../components/PixelBox';
import { PixelButton } from '../components/PixelButton';
import { PixelChip } from '../components/PixelChip';
import {
  generateTransactionsCsv,
  parseAndValidateBackupJson,
  serializeBackupJson,
} from '../domain/backup';
import { getLocalDayKey } from '../domain/dateFormat';
import { formatRupiah, MAX_AMOUNT_VALUE } from '../domain/format';
import { Category, CategoryType, Wallet } from '../domain/types';
import { useKeyboardSheetState } from '../hooks/useKeyboardSheetState';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { exportTextFile, pickTextFile } from '../services/fileTransfer';
import { useAppStore } from '../state/AppStore';
import {
  CATEGORY_ICON_OPTIONS,
  PixelIcon,
  WALLET_ICON_OPTIONS,
} from '../theme/icons';
import {
  resolveSwatchColor,
  SWATCH_COLOR_LABELS,
  SWATCH_COLORS,
} from '../theme/palettes';
import { FONTS } from '../theme/typography';

export type SettingsSectionTarget = 'top' | 'cycle';

interface SettingsModalProps {
  visible: boolean;
  initialSection?: SettingsSectionTarget;
  onClose: () => void;
}

export function SettingsModal({ visible, initialSection = 'top', onClose }: SettingsModalProps) {
  const { palette, snapshot, walletBalances, repo, refresh, updateSettings, setDrilldown, showPopup } =
    useAppStore();
  const { settings, wallets, categories, transactions } = snapshot;
  const insets = useSafeAreaInsets();
  const { keyboardHeight, dismissKeyboardIfActive } = useKeyboardSheetState(visible);
  const reduceMotion = useReduceMotion();

  const mainScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [cycleSectionY, setCycleSectionY] = useState(0);

  const [catTab, setCatTab] = useState<CategoryType>('expense');
  const [busyTransfer, setBusyTransfer] = useState(false);

  // In-modal overlay editors (avoids nested Android <Modal> bugs)
  const [walletFormOpen, setWalletFormOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [wName, setWName] = useState('');
  const [wInitialAbsText, setWInitialAbsText] = useState('0');
  const [wInitialNegative, setWInitialNegative] = useState(false);
  const [wIcon, setWIcon] = useState('wallet');
  const [wColor, setWColor] = useState<string>(SWATCH_COLORS[0]);

  const [catFormOpen, setCatFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cName, setCName] = useState('');
  const [cIcon, setCIcon] = useState('coffee');
  const [cColor, setCColor] = useState<string>(SWATCH_COLORS[3]);

  useEffect(() => {
    if (!visible) {
      setWalletFormOpen(false);
      setCatFormOpen(false);
    }
  }, [visible]);

  useEffect(() => {
    if (visible && initialSection === 'cycle' && cycleSectionY > 0) {
      const t = setTimeout(() => {
        mainScrollRef.current?.scrollTo({
          y: Math.max(0, cycleSectionY - 12),
          animated: !reduceMotion,
        });
      }, 120);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [visible, initialSection, cycleSectionY, reduceMotion]);

  const activeWallets = useMemo(() => wallets.filter((w) => !w.isArchived), [wallets]);
  const archivedWallets = useMemo(() => wallets.filter((w) => w.isArchived), [wallets]);
  const activeCategories = useMemo(
    () => categories.filter((c) => c.type === catTab && !c.isArchived),
    [categories, catTab],
  );
  const archivedCategories = useMemo(
    () => categories.filter((c) => c.type === catTab && c.isArchived),
    [categories, catTab],
  );

  const parsedInitialBalance = useMemo(() => {
    const clean = wInitialAbsText.replace(/[^\d]/g, '');
    const mag = clean ? Math.trunc(Number(clean)) : 0;
    return wInitialNegative && mag > 0 ? -mag : mag;
  }, [wInitialAbsText, wInitialNegative]);

  const handleRequestClose = useCallback(() => {
    if (dismissKeyboardIfActive()) return;
    if (walletFormOpen) {
      setWalletFormOpen(false);
      return;
    }
    if (catFormOpen) {
      setCatFormOpen(false);
      return;
    }
    onClose();
  }, [dismissKeyboardIfActive, walletFormOpen, catFormOpen, onClose]);

  useEffect(() => {
    if (!visible) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleRequestClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, handleRequestClose]);

  // --- Wallet Handlers ---
  const openNewWallet = () => {
    setEditingWallet(null);
    setWName('');
    setWInitialAbsText('0');
    setWInitialNegative(false);
    setWIcon('wallet');
    setWColor(SWATCH_COLORS[0]);
    setWalletFormOpen(true);
  };

  const openEditWallet = (w: Wallet) => {
    setEditingWallet(w);
    setWName(w.name);
    setWInitialAbsText(String(Math.abs(w.initialBalance)));
    setWInitialNegative(w.initialBalance < 0);
    setWIcon(w.iconKey);
    setWColor(w.colorHex);
    setWalletFormOpen(true);
  };

  const saveWallet = () => {
    const trimmed = wName.trim();
    if (!trimmed) {
      Alert.alert('Nama wajib diisi', 'Masukkan nama dompet (contoh: BCA, GoPay, Tunai).');
      return;
    }
    if (!Number.isSafeInteger(parsedInitialBalance) || Math.abs(parsedInitialBalance) > MAX_AMOUNT_VALUE) {
      Alert.alert('Saldo awal tidak valid', 'Masukkan angka bulat maksimal 12 digit.');
      return;
    }

    try {
      if (editingWallet) {
        repo.updateWallet(editingWallet.id, {
          name: trimmed,
          initialBalance: parsedInitialBalance,
          iconKey: wIcon,
          colorHex: wColor,
        });
      } else {
        repo.createWallet({
          name: trimmed,
          initialBalance: parsedInitialBalance,
          iconKey: wIcon,
          colorHex: wColor,
        });
      }
      Keyboard.dismiss();
      setWalletFormOpen(false);
      refresh();
      showPopup({
        title: editingWallet ? 'DOMPET DIPERBARUI!' : 'DOMPET DITAMBAHKAN!',
        message: `${trimmed} (Saldo awal: ${formatRupiah(parsedInitialBalance)})`,
        tone: 'success',
      });
    } catch (err) {
      Alert.alert('Gagal menyimpan dompet', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  const requestArchiveWallet = (w: Wallet) => {
    if (activeWallets.length <= 1) {
      Alert.alert('Tidak bisa mengarsipkan', 'Minimal 1 dompet harus tetap aktif.');
      return;
    }
    const bal = walletBalances.get(w.id) ?? 0;
    const message =
      bal !== 0
        ? `Dompet "${w.name}" masih memiliki saldo ${formatRupiah(bal)}. Sebaiknya pindahkan saldo dulu, atau lanjut arsipkan (tidak masuk Total Saldo Aktif, tapi riwayat & ringkasan lama tetap aman).`
        : `Arsipkan dompet "${w.name}"? Dompet ini akan disembunyikan dari layar Catat dan bisa diaktifkan kembali kapan saja.`;

    Alert.alert('Arsipkan Dompet?', message, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Arsipkan',
        style: 'destructive',
        onPress: () => {
          try {
            repo.archiveWallet(w.id);
            refresh();
            showPopup({
              title: 'DOMPET DIARSIPKAN',
              message: `"${w.name}" disembunyikan dari layar Catat. Riwayat lama tetap aman.`,
              tone: 'info',
            });
          } catch (err) {
            Alert.alert('Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
          }
        },
      },
    ]);
  };

  // --- Category Handlers ---
  const openNewCategory = () => {
    setEditingCat(null);
    setCName('');
    setCIcon(catTab === 'expense' ? 'coffee' : 'coin');
    setCColor(catTab === 'expense' ? '#E6485A' : '#4CC97A');
    setCatFormOpen(true);
  };

  const openEditCategory = (c: Category) => {
    setEditingCat(c);
    setCName(c.name);
    setCIcon(c.iconKey);
    setCColor(c.colorHex);
    setCatFormOpen(true);
  };

  const saveCategory = () => {
    const trimmed = cName.trim();
    if (!trimmed) {
      Alert.alert('Nama wajib diisi', 'Masukkan nama kategori.');
      return;
    }
    try {
      if (editingCat) {
        repo.updateCategory(editingCat.id, { name: trimmed, iconKey: cIcon, colorHex: cColor });
      } else {
        repo.createCategory({ name: trimmed, type: catTab, iconKey: cIcon, colorHex: cColor });
      }
      Keyboard.dismiss();
      setCatFormOpen(false);
      refresh();
      showPopup({
        title: editingCat ? 'KATEGORI DIPERBARUI!' : 'KATEGORI DITAMBAHKAN!',
        message: `Kategori "${trimmed}" siap dipakai.`,
        tone: 'success',
      });
    } catch (err) {
      Alert.alert('Gagal menyimpan kategori', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  const requestArchiveCategory = (c: Category) => {
    if (activeCategories.length <= 1) {
      Alert.alert('Tidak bisa mengarsipkan', 'Minimal 1 kategori aktif harus tersisa untuk tipe ini.');
      return;
    }
    Alert.alert(
      'Arsipkan Kategori?',
      `Kategori "${c.name}" akan disembunyikan dari layar Catat. Riwayat transaksi lama tetap aman dan kategori bisa diaktifkan kembali kapan saja.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Arsipkan',
          style: 'destructive',
          onPress: () => {
            try {
              repo.archiveCategory(c.id);
              refresh();
              showPopup({
                title: 'KATEGORI DIARSIPKAN',
                message: `"${c.name}" disembunyikan dari layar Catat.`,
                tone: 'info',
              });
            } catch (err) {
              Alert.alert('Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
            }
          },
        },
      ],
    );
  };

  // --- Settings Updates ---
  const setCycleDay = (nextDay: number) => {
    const clamped = Math.min(31, Math.max(1, nextDay));
    updateSettings({ cycleStartDay: clamped });
  };

  // --- Offline Backup & Export ---
  const handleExportJson = async () => {
    setBusyTransfer(true);
    try {
      const payload = repo.exportBackupPayload();
      const raw = serializeBackupJson(payload);
      const stamp = getLocalDayKey(payload.exportedAt);
      await exportTextFile({
        filename: `pixel-pocket-backup-${stamp}.json`,
        content: raw,
        mimeType: 'application/json',
        dialogTitle: 'Simpan Backup JSON Pixel Pocket',
      });
    } catch (err) {
      Alert.alert('Export JSON gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusyTransfer(false);
    }
  };

  const handleRestoreJson = async () => {
    setBusyTransfer(true);
    try {
      const picked = await pickTextFile();
      if (!picked) return;

      const parsed = parseAndValidateBackupJson(picked.content);
      if (!parsed.ok) {
        Alert.alert('File Backup Tidak Valid', parsed.error);
        return;
      }

      const data = parsed.data;
      Alert.alert(
        'Pulihkan Backup?',
        `File: ${picked.name}\nIsi: ${data.wallets.length} dompet, ${data.categories.length} kategori, ${data.transactions.length} transaksi.\n\nSeluruh data saat ini akan diganti dengan isi backup ini.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Pulihkan',
            style: 'destructive',
            onPress: () => {
              try {
                repo.restoreBackupPayload(data);
                setDrilldown(null);
                refresh();
                showPopup({
                  title: 'BACKUP DIPULIHKAN!',
                  message: `${data.wallets.length} dompet & ${data.transactions.length} transaksi berhasil dipulihkan.`,
                  tone: 'success',
                });
              } catch (restoreErr) {
                Alert.alert(
                  'Restore dibatalkan',
                  restoreErr instanceof Error
                    ? restoreErr.message
                    : 'Gagal memulihkan data; data lama tetap utuh.',
                );
              }
            },
          },
        ],
      );
    } catch (err) {
      Alert.alert('Gagal membaca file', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusyTransfer(false);
    }
  };

  const handleExportCsv = async () => {
    setBusyTransfer(true);
    try {
      const csv = generateTransactionsCsv(transactions, wallets, categories);
      const stamp = getLocalDayKey(Date.now());
      await exportTextFile({
        filename: `pixel-pocket-transaksi-${stamp}.csv`,
        content: csv,
        mimeType: 'text/csv',
        dialogTitle: 'Export Transaksi CSV (Excel / Sheets)',
      });
    } catch (err) {
      Alert.alert('Export CSV gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusyTransfer(false);
    }
  };

  if (!visible) {
    return null;
  }

  const anySubOverlayOpen = walletFormOpen || catFormOpen;

  return (
    <View
      style={[styles.modalRoot, { backgroundColor: palette.bg }]}
      accessibilityViewIsModal
    >
      <View
        style={styles.safe}
        importantForAccessibility={anySubOverlayOpen ? 'no-hide-descendants' : 'auto'}
      >
        <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
          <Text style={[styles.topTitle, { color: palette.gold }]}>PENGATURAN</Text>
          <PixelButton palette={palette} label="TUTUP" icon="close" compact onPress={onClose} />
        </View>

        <ScrollView
          ref={mainScrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* 1. KELOLA DOMPET */}
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: palette.gold }]}>KELOLA DOMPET</Text>
            <PixelButton palette={palette} label="TAMBAH" icon="plus" compact onPress={openNewWallet} />
          </View>

          <PixelBox palette={palette} contentStyle={styles.listCard}>
            {activeWallets.map((w, idx) => (
              <View
                key={w.id}
                style={[
                  styles.itemRow,
                  idx < activeWallets.length - 1 && {
                    borderBottomWidth: 2,
                    borderBottomColor: palette.border,
                  },
                ]}
              >
                <View style={styles.itemLeft}>
                  <PixelIcon
                    name={w.iconKey}
                    size={18}
                    color={resolveSwatchColor(w.colorHex, palette.mode)}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemName, { color: palette.text }]}>{w.name}</Text>
                    <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                      Saldo: {formatRupiah(walletBalances.get(w.id) ?? 0, { masked: settings.hideBalances })}{' '}
                      (Awal: {formatRupiah(w.initialBalance, { masked: settings.hideBalances })})
                    </Text>
                  </View>
                </View>
                <View style={styles.itemActions}>
                  <Pressable
                    onPress={() => openEditWallet(w)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit dompet ${w.name}`}
                    style={styles.iconAction}
                  >
                    <PixelIcon name="edit" size={17} color={palette.gold} />
                  </Pressable>
                  <Pressable
                    onPress={() => requestArchiveWallet(w)}
                    accessibilityRole="button"
                    accessibilityLabel={`Arsipkan dompet ${w.name}`}
                    style={styles.iconAction}
                  >
                    <PixelIcon name="archive" size={17} color={palette.textMuted} />
                  </Pressable>
                </View>
              </View>
            ))}
          </PixelBox>

          {archivedWallets.length > 0 ? (
            <View style={styles.archivedWrap}>
              <Text style={[styles.archivedLabel, { color: palette.textMuted }]}>DOMPET DIARSIPKAN</Text>
              {archivedWallets.map((w) => (
                <View
                  key={w.id}
                  style={[styles.archivedRow, { backgroundColor: palette.inset, borderColor: palette.border }]}
                >
                  <Text style={[styles.itemSub, { color: palette.textMuted, flex: 1 }]}>
                    {w.name} ({formatRupiah(walletBalances.get(w.id) ?? 0, { masked: settings.hideBalances })})
                  </Text>
                  <PixelChip
                    palette={palette}
                    label="Aktifkan"
                    onPress={() => {
                      repo.unarchiveWallet(w.id);
                      refresh();
                      showPopup({
                        title: 'DOMPET AKTIF KEMBALI',
                        message: `"${w.name}" kembali muncul di layar Catat.`,
                        tone: 'success',
                      });
                    }}
                  />
                </View>
              ))}
            </View>
          ) : null}

          {/* 2. KELOLA KATEGORI */}
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: palette.gold }]}>KELOLA KATEGORI</Text>
            <PixelButton palette={palette} label="TAMBAH" icon="plus" compact onPress={openNewCategory} />
          </View>

          <View style={styles.inlineRow}>
            <PixelChip
              palette={palette}
              label="Pengeluaran"
              active={catTab === 'expense'}
              activeColor={palette.expense}
              activeTextColor={palette.onExpense}
              onPress={() => setCatTab('expense')}
            />
            <PixelChip
              palette={palette}
              label="Pemasukan"
              active={catTab === 'income'}
              activeColor={palette.income}
              activeTextColor={palette.onIncome}
              onPress={() => setCatTab('income')}
            />
          </View>

          <PixelBox palette={palette} contentStyle={styles.listCard}>
            {activeCategories.map((c, idx) => (
              <View
                key={c.id}
                style={[
                  styles.itemRow,
                  idx < activeCategories.length - 1 && {
                    borderBottomWidth: 2,
                    borderBottomColor: palette.border,
                  },
                ]}
              >
                <View style={styles.itemLeft}>
                  <PixelIcon
                    name={c.iconKey}
                    size={18}
                    color={resolveSwatchColor(c.colorHex, palette.mode)}
                  />
                  <Text style={[styles.itemName, { color: palette.text }]}>{c.name}</Text>
                </View>
                <View style={styles.itemActions}>
                  <Pressable
                    onPress={() => openEditCategory(c)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit kategori ${c.name}`}
                    style={styles.iconAction}
                  >
                    <PixelIcon name="edit" size={17} color={palette.gold} />
                  </Pressable>
                  <Pressable
                    onPress={() => requestArchiveCategory(c)}
                    accessibilityRole="button"
                    accessibilityLabel={`Arsipkan kategori ${c.name}`}
                    style={styles.iconAction}
                  >
                    <PixelIcon name="archive" size={17} color={palette.textMuted} />
                  </Pressable>
                </View>
              </View>
            ))}
          </PixelBox>

          {archivedCategories.length > 0 ? (
            <View style={styles.archivedWrap}>
              <Text style={[styles.archivedLabel, { color: palette.textMuted }]}>KATEGORI DIARSIPKAN</Text>
              {archivedCategories.map((c) => (
                <View
                  key={c.id}
                  style={[styles.archivedRow, { backgroundColor: palette.inset, borderColor: palette.border }]}
                >
                  <Text style={[styles.itemSub, { color: palette.textMuted, flex: 1 }]}>{c.name}</Text>
                  <PixelChip
                    palette={palette}
                    label="Aktifkan"
                    onPress={() => {
                      repo.unarchiveCategory(c.id);
                      refresh();
                      showPopup({
                        title: 'KATEGORI AKTIF KEMBALI',
                        message: `"${c.name}" kembali muncul di layar Catat.`,
                        tone: 'success',
                      });
                    }}
                  />
                </View>
              ))}
            </View>
          ) : null}

          {/* 3. TANGGAL MULAI SIKLUS */}
          <View onLayout={(e) => setCycleSectionY(e.nativeEvent.layout.y)}>
            <Text style={[styles.sectionTitle, { color: palette.gold, marginTop: 6, marginBottom: 8 }]}>
              TANGGAL MULAI SIKLUS BULANAN
            </Text>
            <PixelBox palette={palette} contentStyle={styles.prefCard}>
              <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                Atur sesuai tanggal gajianmu (1–31). Di bulan lebih pendek (misal Feb), otomatis menyesuaikan akhir bulan.
              </Text>
              <View style={styles.cycleStepper}>
                <PixelButton
                  palette={palette}
                  label="-"
                  compact
                  accessibilityLabel="Kurangi tanggal siklus"
                  onPress={() => setCycleDay(settings.cycleStartDay - 1)}
                />
                <Text style={[styles.cycleDayVal, { color: palette.gold }]}>
                  TGL {settings.cycleStartDay}
                </Text>
                <PixelButton
                  palette={palette}
                  label="+"
                  compact
                  accessibilityLabel="Tambah tanggal siklus"
                  onPress={() => setCycleDay(settings.cycleStartDay + 1)}
                />
              </View>
              <View style={styles.inlineRow}>
                {[1, 25, 28, 30, 31].map((d) => (
                  <PixelChip
                    key={d}
                    palette={palette}
                    label={`Tgl ${d}`}
                    active={settings.cycleStartDay === d}
                    onPress={() => setCycleDay(d)}
                  />
                ))}
              </View>
            </PixelBox>
          </View>

          {/* 4. TEMA & PENGALAMAN */}
          <Text style={[styles.sectionTitle, { color: palette.gold, marginTop: 6 }]}>
            TEMA &amp; PENGALAMAN
          </Text>
          <PixelBox palette={palette} contentStyle={styles.prefCard}>
            <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>TEMA PIXEL</Text>
            <View style={styles.inlineRow}>
              <PixelChip
                palette={palette}
                label="Dark RPG"
                active={settings.themeMode === 'dark_rpg'}
                onPress={() => updateSettings({ themeMode: 'dark_rpg' })}
              />
              <PixelChip
                palette={palette}
                label="Retro Cream"
                active={settings.themeMode === 'retro_cream'}
                onPress={() => updateSettings({ themeMode: 'retro_cream' })}
              />
            </View>

            <View style={[styles.toggleRow, { borderTopColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemName, { color: palette.text }]}>Gamifikasi Ringan</Text>
                <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                  Tampilkan Streak Harian &amp; HP Bar di Ringkasan
                </Text>
              </View>
              <Switch
                value={settings.gamificationEnabled}
                onValueChange={(v) => updateSettings({ gamificationEnabled: v })}
                accessibilityLabel="Aktifkan gamifikasi ringan"
                thumbColor={palette.gold}
                trackColor={{ false: palette.inset, true: palette.income }}
              />
            </View>

            <View style={[styles.toggleRow, { borderTopColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemName, { color: palette.text }]}>Suara 8-Bit (Blip)</Text>
                <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                  Efek koin retro saat menyimpan transaksi
                </Text>
              </View>
              <Switch
                value={settings.sfxEnabled}
                onValueChange={(v) => updateSettings({ sfxEnabled: v })}
                accessibilityLabel="Aktifkan suara 8-bit"
                thumbColor={palette.gold}
                trackColor={{ false: palette.inset, true: palette.income }}
              />
            </View>

            <View style={[styles.toggleRow, { borderTopColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemName, { color: palette.text }]}>Getar Haptic Numpad</Text>
                <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                  Getaran halus saat menekan tombol angka
                </Text>
              </View>
              <Switch
                value={settings.hapticsEnabled}
                onValueChange={(v) => updateSettings({ hapticsEnabled: v })}
                accessibilityLabel="Aktifkan getar haptic numpad"
                thumbColor={palette.gold}
                trackColor={{ false: palette.inset, true: palette.income }}
              />
            </View>
          </PixelBox>

          {/* 5. DATA & BACKUP OFFLINE */}
          <Text style={[styles.sectionTitle, { color: palette.gold, marginTop: 6 }]}>
            DATA &amp; BACKUP (100% OFFLINE)
          </Text>
          <PixelBox palette={palette} contentStyle={styles.prefCard}>
            <Text style={[styles.itemSub, { color: palette.textMuted }]}>
              Seluruh catatanmu tersimpan hanya di HP ini. Simpan file JSON secara berkala agar aman saat ganti HP.
            </Text>
            <PixelButton
              palette={palette}
              label={busyTransfer ? 'MEMPROSES...' : 'EXPORT BACKUP (JSON)'}
              icon="download"
              backgroundColor={palette.gold}
              borderColor={palette.borderStrong}
              textColor={palette.textOnAccent}
              disabled={busyTransfer}
              onPress={handleExportJson}
            />
            <PixelButton
              palette={palette}
              label={busyTransfer ? 'MEMPROSES...' : 'RESTORE BACKUP (JSON)'}
              icon="upload"
              disabled={busyTransfer}
              onPress={handleRestoreJson}
            />
            <PixelButton
              palette={palette}
              label={busyTransfer ? 'MEMPROSES...' : 'EXPORT CSV (EXCEL/SHEETS)'}
              icon="note"
              backgroundColor={palette.income}
              borderColor={palette.incomeBorder}
              textColor={palette.onIncome}
              disabled={busyTransfer}
              onPress={handleExportCsv}
            />
          </PixelBox>
        </ScrollView>
      </View>

        {/* In-Modal Overlay for Wallet Add/Edit (avoids nested Android <Modal> + lifts cleanly above keyboard) */}
        {walletFormOpen ? (
          <View
            accessibilityViewIsModal
            style={[
              styles.overlayBackdrop,
              {
                backgroundColor: palette.scrim,
                paddingBottom: keyboardHeight > 0 ? keyboardHeight + 12 : Math.max(16, insets.bottom + 12),
              },
            ]}
          >
            <ScrollView
              contentContainerStyle={styles.overlayScroll}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
              <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.dialogBody}>
                <Text style={[styles.sectionTitle, { color: palette.gold }]}>
                  {editingWallet ? 'EDIT DOMPET' : 'TAMBAH DOMPET'}
                </Text>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>NAMA DOMPET</Text>
                <TextInput
                  value={wName}
                  onChangeText={setWName}
                  accessibilityLabel="Nama dompet"
                  placeholder="Contoh: BCA, GoPay, Tunai"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                  ]}
                />

                <View style={styles.fieldRowBetween}>
                  <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>SALDO AWAL</Text>
                  <Text style={[styles.previewAmt, { color: palette.gold }]}>
                    = {formatRupiah(parsedInitialBalance)}
                  </Text>
                </View>
                <View style={styles.signRow}>
                  <PixelChip
                    palette={palette}
                    label={wInitialNegative ? '− Minus' : '+ Positif'}
                    active={wInitialNegative}
                    activeColor={palette.expense}
                    activeTextColor={palette.onExpense}
                    onPress={() => setWInitialNegative((prev) => !prev)}
                  />
                  <TextInput
                    value={wInitialAbsText}
                    onChangeText={setWInitialAbsText}
                    accessibilityLabel="Nominal saldo awal dompet"
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      { flex: 1, backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                    ]}
                  />
                </View>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>IKON</Text>
                <View style={styles.inlineRow}>
                  {WALLET_ICON_OPTIONS.map((ic) => (
                    <Pressable
                      key={ic}
                      onPress={() => setWIcon(ic)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: wIcon === ic }}
                      accessibilityLabel={`Pilih ikon ${ic}`}
                      style={[
                        styles.iconChoice,
                        {
                          backgroundColor: wIcon === ic ? palette.gold : palette.inset,
                          borderColor: wIcon === ic ? palette.borderStrong : palette.border,
                        },
                      ]}
                    >
                      <PixelIcon name={ic} size={18} color={wIcon === ic ? palette.textOnAccent : palette.text} />
                    </Pressable>
                  ))}
                </View>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>WARNA</Text>
                <View style={styles.inlineRow}>
                  {SWATCH_COLORS.map((hex) => (
                    <Pressable
                      key={hex}
                      onPress={() => setWColor(hex)}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityState={{ selected: wColor === hex }}
                      accessibilityLabel={`Pilih warna ${SWATCH_COLOR_LABELS[hex] ?? hex}`}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: resolveSwatchColor(hex, palette.mode),
                          borderColor: wColor === hex ? palette.borderStrong : palette.border,
                          borderWidth: wColor === hex ? 3 : 2,
                        },
                      ]}
                    />
                  ))}
                </View>

                <View style={styles.dialogActions}>
                  <PixelButton
                    palette={palette}
                    label="BATAL"
                    compact
                    onPress={() => {
                      Keyboard.dismiss();
                      setWalletFormOpen(false);
                    }}
                    style={{ flex: 1 }}
                  />
                  <PixelButton
                    palette={palette}
                    label="SIMPAN"
                    icon="check"
                    compact
                    backgroundColor={palette.income}
                    borderColor={palette.incomeBorder}
                    textColor={palette.onIncome}
                    onPress={saveWallet}
                    style={{ flex: 1 }}
                  />
                </View>
              </PixelBox>
            </ScrollView>
          </View>
        ) : null}

        {/* In-Modal Overlay for Category Add/Edit */}
        {catFormOpen ? (
          <View
            accessibilityViewIsModal
            style={[
              styles.overlayBackdrop,
              {
                backgroundColor: palette.scrim,
                paddingBottom: keyboardHeight > 0 ? keyboardHeight + 12 : Math.max(16, insets.bottom + 12),
              },
            ]}
          >
            <ScrollView
              contentContainerStyle={styles.overlayScroll}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
              <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.dialogBody}>
                <Text style={[styles.sectionTitle, { color: palette.gold }]}>
                  {editingCat ? 'EDIT KATEGORI' : 'TAMBAH KATEGORI'}
                </Text>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>NAMA KATEGORI</Text>
                <TextInput
                  value={cName}
                  onChangeText={setCName}
                  accessibilityLabel="Nama kategori"
                  placeholder="Contoh: Kopi, Bensin, Freelance"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                  ]}
                />

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>IKON</Text>
                <View style={styles.inlineRow}>
                  {CATEGORY_ICON_OPTIONS.map((ic) => (
                    <Pressable
                      key={ic}
                      onPress={() => setCIcon(ic)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: cIcon === ic }}
                      accessibilityLabel={`Pilih ikon ${ic}`}
                      style={[
                        styles.iconChoice,
                        {
                          backgroundColor: cIcon === ic ? palette.gold : palette.inset,
                          borderColor: cIcon === ic ? palette.borderStrong : palette.border,
                        },
                      ]}
                    >
                      <PixelIcon name={ic} size={18} color={cIcon === ic ? palette.textOnAccent : palette.text} />
                    </Pressable>
                  ))}
                </View>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>WARNA</Text>
                <View style={styles.inlineRow}>
                  {SWATCH_COLORS.map((hex) => (
                    <Pressable
                      key={hex}
                      onPress={() => setCColor(hex)}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityState={{ selected: cColor === hex }}
                      accessibilityLabel={`Pilih warna ${SWATCH_COLOR_LABELS[hex] ?? hex}`}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: resolveSwatchColor(hex, palette.mode),
                          borderColor: cColor === hex ? palette.borderStrong : palette.border,
                          borderWidth: cColor === hex ? 3 : 2,
                        },
                      ]}
                    />
                  ))}
                </View>

                <View style={styles.dialogActions}>
                  <PixelButton
                    palette={palette}
                    label="BATAL"
                    compact
                    onPress={() => {
                      Keyboard.dismiss();
                      setCatFormOpen(false);
                    }}
                    style={{ flex: 1 }}
                  />
                  <PixelButton
                    palette={palette}
                    label="SIMPAN"
                    icon="check"
                    compact
                    backgroundColor={palette.income}
                    borderColor={palette.incomeBorder}
                    textColor={palette.onIncome}
                    onPress={saveCategory}
                    style={{ flex: 1 }}
                  />
                </View>
              </PixelBox>
            </ScrollView>
          </View>
        ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    elevation: 10,
  },
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 2,
  },
  topTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 14,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 32,
    gap: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  sectionTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 11,
  },
  listCard: {
    paddingHorizontal: 12,
  },
  itemRow: {
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  itemName: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
  },
  itemSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
    lineHeight: 17,
  },
  itemActions: {
    flexDirection: 'row',
    gap: 10,
  },
  iconAction: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archivedWrap: {
    gap: 6,
  },
  archivedLabel: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10.5,
    letterSpacing: 0.4,
  },
  archivedRow: {
    borderWidth: 2,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prefCard: {
    padding: 12,
    gap: 10,
  },
  inlineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cycleStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cycleDayVal: {
    fontFamily: FONTS.pixelBold,
    fontSize: 16,
  },
  toggleRow: {
    borderTopWidth: 2,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  fieldRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  fieldLabel: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    letterSpacing: 0.5,
    marginTop: 4,
  },
  previewAmt: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  signRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    borderWidth: 2,
    minHeight: 48,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontFamily: FONTS.body,
    fontSize: 14,
  },
  overlayBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: 16,
    paddingTop: 20,
    zIndex: 40,
  },
  overlayScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  dialogBody: {
    padding: 14,
    gap: 8,
  },
  iconChoice: {
    width: 48,
    height: 48,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 42,
    height: 42,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
});
