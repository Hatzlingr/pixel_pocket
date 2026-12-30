import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { exportTextFile, pickTextFile } from '../services/fileTransfer';
import { useAppStore } from '../state/AppStore';
import {
  CATEGORY_ICON_OPTIONS,
  PixelIcon,
  WALLET_ICON_OPTIONS,
} from '../theme/icons';
import { FONTS } from '../theme/typography';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

const SWATCH_COLORS = ['#FFD166', '#4CC97A', '#63B3ED', '#E6485A', '#F472B6', '#FB923C', '#9C8EBA'];

export function SettingsModal({ visible, onClose }: SettingsModalProps) {
  const { palette, snapshot, walletBalances, repo, refresh, setDrilldown } = useAppStore();
  const { settings, wallets, categories, transactions } = snapshot;

  const [catTab, setCatTab] = useState<CategoryType>('expense');
  const [busyTransfer, setBusyTransfer] = useState(false);

  // Wallet editor modal state
  const [walletFormOpen, setWalletFormOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [wName, setWName] = useState('');
  const [wInitialText, setWInitialText] = useState('0');
  const [wIcon, setWIcon] = useState('wallet');
  const [wColor, setWColor] = useState(SWATCH_COLORS[0]);

  // Category editor modal state
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cName, setCName] = useState('');
  const [cIcon, setCIcon] = useState('coffee');
  const [cColor, setCColor] = useState(SWATCH_COLORS[3]);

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

  // --- Wallet Handlers ---
  const openNewWallet = () => {
    setEditingWallet(null);
    setWName('');
    setWInitialText('0');
    setWIcon('wallet');
    setWColor(SWATCH_COLORS[0]);
    setWalletFormOpen(true);
  };

  const openEditWallet = (w: Wallet) => {
    setEditingWallet(w);
    setWName(w.name);
    setWInitialText(String(w.initialBalance));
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
    const cleanNum = wInitialText.replace(/[^\d-]/g, '');
    const initialBalance = cleanNum && cleanNum !== '-' ? Math.trunc(Number(cleanNum)) : 0;
    if (!Number.isSafeInteger(initialBalance) || Math.abs(initialBalance) > MAX_AMOUNT_VALUE) {
      Alert.alert('Saldo awal tidak valid', 'Masukkan angka bulat maksimal 12 digit.');
      return;
    }

    try {
      if (editingWallet) {
        repo.updateWallet(editingWallet.id, {
          name: trimmed,
          initialBalance,
          iconKey: wIcon,
          colorHex: wColor,
        });
      } else {
        repo.createWallet({
          name: trimmed,
          initialBalance,
          iconKey: wIcon,
          colorHex: wColor,
        });
      }
      setWalletFormOpen(false);
      refresh();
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
      setCatFormOpen(false);
      refresh();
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
    const clamped = Math.min(28, Math.max(1, nextDay));
    repo.updateSettings({ cycleStartDay: clamped });
    refresh();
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
                Alert.alert('Berhasil!', 'Data berhasil dipulihkan 100% dari backup.');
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

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top', 'bottom']}>
        <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
          <Text style={[styles.topTitle, { color: palette.gold }]}>PENGATURAN</Text>
          <PixelButton palette={palette} label="TUTUP" icon="close" compact onPress={onClose} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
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
                  idx < activeWallets.length - 1 && { borderBottomWidth: 2, borderBottomColor: palette.border },
                ]}
              >
                <View style={styles.itemLeft}>
                  <PixelIcon name={w.iconKey} size={18} color={w.colorHex} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemName, { color: palette.text }]}>{w.name}</Text>
                    <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                      Saldo: {formatRupiah(walletBalances.get(w.id) ?? 0)} (Awal: {formatRupiah(w.initialBalance)})
                    </Text>
                  </View>
                </View>
                <View style={styles.itemActions}>
                  <Pressable onPress={() => openEditWallet(w)} style={styles.iconAction}>
                    <PixelIcon name="edit" size={16} color={palette.gold} />
                  </Pressable>
                  <Pressable onPress={() => requestArchiveWallet(w)} style={styles.iconAction}>
                    <PixelIcon name="trash" size={16} color={palette.expense} />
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
                    {w.name} ({formatRupiah(walletBalances.get(w.id) ?? 0)})
                  </Text>
                  <PixelChip
                    palette={palette}
                    label="Aktifkan"
                    onPress={() => {
                      repo.unarchiveWallet(w.id);
                      refresh();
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
              onPress={() => setCatTab('expense')}
            />
            <PixelChip
              palette={palette}
              label="Pemasukan"
              active={catTab === 'income'}
              activeColor={palette.income}
              onPress={() => setCatTab('income')}
            />
          </View>

          <PixelBox palette={palette} contentStyle={styles.listCard}>
            {activeCategories.map((c, idx) => (
              <View
                key={c.id}
                style={[
                  styles.itemRow,
                  idx < activeCategories.length - 1 && { borderBottomWidth: 2, borderBottomColor: palette.border },
                ]}
              >
                <View style={styles.itemLeft}>
                  <PixelIcon name={c.iconKey} size={18} color={c.colorHex} />
                  <Text style={[styles.itemName, { color: palette.text }]}>{c.name}</Text>
                </View>
                <View style={styles.itemActions}>
                  <Pressable onPress={() => openEditCategory(c)} style={styles.iconAction}>
                    <PixelIcon name="edit" size={16} color={palette.gold} />
                  </Pressable>
                  <Pressable onPress={() => requestArchiveCategory(c)} style={styles.iconAction}>
                    <PixelIcon name="trash" size={16} color={palette.expense} />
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
                    }}
                  />
                </View>
              ))}
            </View>
          ) : null}

          {/* 3. TANGGAL MULAI SIKLUS */}
          <Text style={[styles.sectionTitle, { color: palette.gold, marginTop: 6 }]}>
            TANGGAL MULAI SIKLUS BULANAN
          </Text>
          <PixelBox palette={palette} contentStyle={styles.prefCard}>
            <Text style={[styles.itemSub, { color: palette.textMuted }]}>
              Atur sesuai tanggal gajianmu (1–28). Ringkasan bulanan akan mengikuti periode ini.
            </Text>
            <View style={styles.cycleStepper}>
              <PixelButton
                palette={palette}
                label="-"
                compact
                onPress={() => setCycleDay(settings.cycleStartDay - 1)}
              />
              <Text style={[styles.cycleDayVal, { color: palette.gold }]}>
                TGL {settings.cycleStartDay}
              </Text>
              <PixelButton
                palette={palette}
                label="+"
                compact
                onPress={() => setCycleDay(settings.cycleStartDay + 1)}
              />
            </View>
            <View style={styles.inlineRow}>
              {[1, 25, 28].map((d) => (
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

          {/* 4. TEMA & PENGALAMAN */}
          <Text style={[styles.sectionTitle, { color: palette.gold, marginTop: 6 }]}>
            TEMA & PENGALAMAN
          </Text>
          <PixelBox palette={palette} contentStyle={styles.prefCard}>
            <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>TEMA PIXEL</Text>
            <View style={styles.inlineRow}>
              <PixelChip
                palette={palette}
                label="Dark RPG"
                active={settings.themeMode === 'dark_rpg'}
                onPress={() => {
                  repo.updateSettings({ themeMode: 'dark_rpg' });
                  refresh();
                }}
              />
              <PixelChip
                palette={palette}
                label="Retro Cream"
                active={settings.themeMode === 'retro_cream'}
                onPress={() => {
                  repo.updateSettings({ themeMode: 'retro_cream' });
                  refresh();
                }}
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
                onValueChange={(v) => {
                  repo.updateSettings({ gamificationEnabled: v });
                  refresh();
                }}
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
                  repo.updateSettings({ sfxEnabled: v });
                  refresh();
                }}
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
                onValueChange={(v) => {
                  repo.updateSettings({ hapticsEnabled: v });
                  refresh();
                }}
                thumbColor={palette.gold}
                trackColor={{ false: palette.inset, true: palette.income }}
              />
            </View>
          </PixelBox>

          {/* 5. DATA & BACKUP OFFLINE */}
          <Text style={[styles.sectionTitle, { color: palette.gold, marginTop: 6 }]}>
            DATA & BACKUP (100% OFFLINE)
          </Text>
          <PixelBox palette={palette} contentStyle={styles.prefCard}>
            <Text style={[styles.itemSub, { color: palette.textMuted }]}>
              Seluruh catatanmu tersimpan hanya di HP ini. Simpan file JSON secara berkala agar aman saat ganti HP.
            </Text>
            <PixelButton
              palette={palette}
              label="EXPORT BACKUP (JSON)"
              icon="download"
              backgroundColor={palette.gold}
              borderColor={palette.borderStrong}
              textColor={palette.textOnAccent}
              disabled={busyTransfer}
              onPress={handleExportJson}
            />
            <PixelButton
              palette={palette}
              label="RESTORE BACKUP (JSON)"
              icon="upload"
              disabled={busyTransfer}
              onPress={handleRestoreJson}
            />
            <PixelButton
              palette={palette}
              label="EXPORT CSV (EXCEL/SHEETS)"
              icon="note"
              backgroundColor={palette.income}
              borderColor={palette.incomeBorder}
              textColor="#FFFFFF"
              disabled={busyTransfer}
              onPress={handleExportCsv}
            />
          </PixelBox>
        </ScrollView>

        {/* Wallet Add/Edit Sub-Modal */}
        <Modal
          visible={walletFormOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setWalletFormOpen(false)}
        >
          <Pressable style={styles.backdrop} onPress={() => setWalletFormOpen(false)}>
            <Pressable style={styles.dialogWrap} onPress={(e) => e.stopPropagation()}>
              <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.dialogBody}>
                <Text style={[styles.sectionTitle, { color: palette.gold }]}>
                  {editingWallet ? 'EDIT DOMPET' : 'TAMBAH DOMPET'}
                </Text>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>NAMA DOMPET</Text>
                <TextInput
                  value={wName}
                  onChangeText={setWName}
                  placeholder="Contoh: BCA, GoPay, Tunai"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                  ]}
                />

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>SALDO AWAL (RUPIAH)</Text>
                <TextInput
                  value={wInitialText}
                  onChangeText={setWInitialText}
                  keyboardType="numeric"
                  style={[
                    styles.input,
                    { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                  ]}
                />

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>IKON</Text>
                <View style={styles.inlineRow}>
                  {WALLET_ICON_OPTIONS.map((ic) => (
                    <Pressable
                      key={ic}
                      onPress={() => setWIcon(ic)}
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
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: hex,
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
                    onPress={() => setWalletFormOpen(false)}
                    style={{ flex: 1 }}
                  />
                  <PixelButton
                    palette={palette}
                    label="SIMPAN"
                    icon="check"
                    compact
                    backgroundColor={palette.income}
                    borderColor={palette.incomeBorder}
                    textColor="#FFFFFF"
                    onPress={saveWallet}
                    style={{ flex: 1 }}
                  />
                </View>
              </PixelBox>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Category Add/Edit Sub-Modal */}
        <Modal
          visible={catFormOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setCatFormOpen(false)}
        >
          <Pressable style={styles.backdrop} onPress={() => setCatFormOpen(false)}>
            <Pressable style={styles.dialogWrap} onPress={(e) => e.stopPropagation()}>
              <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.dialogBody}>
                <Text style={[styles.sectionTitle, { color: palette.gold }]}>
                  {editingCat ? 'EDIT KATEGORI' : 'TAMBAH KATEGORI'}
                </Text>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>NAMA KATEGORI</Text>
                <TextInput
                  value={cName}
                  onChangeText={setCName}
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
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: hex,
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
                    onPress={() => setCatFormOpen(false)}
                    style={{ flex: 1 }}
                  />
                  <PixelButton
                    palette={palette}
                    label="SIMPAN"
                    icon="check"
                    compact
                    backgroundColor={palette.income}
                    borderColor={palette.incomeBorder}
                    textColor="#FFFFFF"
                    onPress={saveCategory}
                    style={{ flex: 1 }}
                  />
                </View>
              </PixelBox>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 11.5,
    lineHeight: 16,
  },
  itemActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconAction: {
    padding: 8,
  },
  archivedWrap: {
    gap: 6,
  },
  archivedLabel: {
    fontFamily: FONTS.pixel,
    fontSize: 9,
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
    fontFamily: FONTS.pixel,
    fontSize: 9.5,
    marginTop: 4,
  },
  input: {
    borderWidth: 2,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontFamily: FONTS.body,
    fontSize: 14,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 6, 16, 0.72)',
    justifyContent: 'center',
    padding: 16,
  },
  dialogWrap: {
    width: '100%',
  },
  dialogBody: {
    padding: 14,
    gap: 8,
  },
  iconChoice: {
    width: 38,
    height: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 28,
    height: 28,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
});
