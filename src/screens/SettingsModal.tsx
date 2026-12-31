import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelBox } from '../components/PixelBox';
import { PixelButton } from '../components/PixelButton';
import { PixelChip } from '../components/PixelChip';
import {
  CategoryFormOverlay,
  CategoryFormValues,
} from '../components/settings/CategoryFormOverlay';
import {
  WalletFormOverlay,
  WalletFormValues,
} from '../components/settings/WalletFormOverlay';
import {
  generateTransactionsCsv,
  parseAndValidateBackupJson,
  serializeBackupJson,
} from '../domain/backup';
import { getLocalDayKey } from '../domain/dateFormat';
import { formatRupiah } from '../domain/format';
import { Category, CategoryType, Wallet } from '../domain/types';
import { useKeyboardSheetState } from '../hooks/useKeyboardSheetState';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { releaseSaveSound } from '../services/feedback';
import { exportTextFile, pickTextFile } from '../services/fileTransfer';
import { useAppStore } from '../state/AppStore';
import { PixelIcon } from '../theme/icons';
import { resolveSwatchColor } from '../theme/palettes';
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

  const [walletFormOpen, setWalletFormOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [prevVisible, setPrevVisible] = useState(visible);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (!visible) {
      setWalletFormOpen(false);
      setCatFormOpen(false);
    }
  }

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

  const openNewWallet = () => {
    setEditingWallet(null);
    setWalletFormOpen(true);
  };

  const openEditWallet = (w: Wallet) => {
    setEditingWallet(w);
    setWalletFormOpen(true);
  };

  const handleSaveWallet = (values: WalletFormValues) => {
    try {
      if (editingWallet) {
        repo.updateWallet(editingWallet.id, values);
      } else {
        repo.createWallet(values);
      }
      setWalletFormOpen(false);
      refresh();
      showPopup({
        title: editingWallet ? 'DOMPET DIPERBARUI!' : 'DOMPET DITAMBAHKAN!',
        message: `${values.name} (Saldo awal: ${formatRupiah(values.initialBalance)})`,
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

  const openNewCategory = () => {
    setEditingCat(null);
    setCatFormOpen(true);
  };

  const openEditCategory = (c: Category) => {
    setEditingCat(c);
    setCatFormOpen(true);
  };

  const handleSaveCategory = (values: CategoryFormValues) => {
    try {
      if (editingCat) {
        repo.updateCategory(editingCat.id, values);
      } else {
        repo.createCategory({ ...values, type: catTab });
      }
      setCatFormOpen(false);
      refresh();
      showPopup({
        title: editingCat ? 'KATEGORI DIPERBARUI!' : 'KATEGORI DITAMBAHKAN!',
        message: `Kategori "${values.name}" siap dipakai.`,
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

  const setCycleDay = (nextDay: number) => {
    const clamped = Math.min(31, Math.max(1, nextDay));
    updateSettings({ cycleStartDay: clamped });
  };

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
  const overlayBottomPad =
    keyboardHeight > 0 ? keyboardHeight + 12 : Math.max(16, insets.bottom + 12);

  return (
    <View style={[styles.modalRoot, { backgroundColor: palette.bg }]} accessibilityViewIsModal>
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
                onValueChange={(v) => {
                  updateSettings({ sfxEnabled: v });
                  if (!v) releaseSaveSound();
                }}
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

      <WalletFormOverlay
        visible={walletFormOpen}
        editingWallet={editingWallet}
        palette={palette}
        paddingBottom={overlayBottomPad}
        onCancel={() => setWalletFormOpen(false)}
        onSave={handleSaveWallet}
      />

      <CategoryFormOverlay
        visible={catFormOpen}
        editingCategory={editingCat}
        categoryType={catTab}
        palette={palette}
        paddingBottom={overlayBottomPad}
        onCancel={() => setCatFormOpen(false)}
        onSave={handleSaveCategory}
      />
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
  fieldLabel: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    letterSpacing: 0.5,
    marginTop: 4,
  },
});
