import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PixelBox } from '../components/PixelBox';
import { PixelButton } from '../components/PixelButton';
import { PixelChip } from '../components/PixelChip';
import { calculateDailyNetCashflow } from '../domain/accounting';
import { ADMIN_FEE_CATEGORY_ID } from '../domain/cycle';
import {
  formatDayHeader,
  formatTimeOnly,
  getLocalDayKey,
  parseLocalDateInput,
} from '../domain/dateFormat';
import { formatRupiah, MAX_AMOUNT_VALUE } from '../domain/format';
import { Transaction, TransactionType } from '../domain/types';
import { useAppStore } from '../state/AppStore';
import { PixelIcon } from '../theme/icons';
import { FONTS } from '../theme/typography';

interface HistoryScreenProps {
  onOpenSettings: () => void;
}

type TypeFilter = 'all' | TransactionType;

interface DaySection {
  dayKey: string;
  title: string;
  dailyNet: number;
  data: Transaction[];
}

export function HistoryScreen({ onOpenSettings }: HistoryScreenProps) {
  const {
    palette,
    snapshot,
    walletBalances,
    activeTotalBalance,
    repo,
    refresh,
    drilldown,
    setDrilldown,
  } = useAppStore();
  const { settings, wallets, categories, transactions } = snapshot;

  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Edit transaction modal state
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<TransactionType>('expense');
  const [editAmountText, setEditAmountText] = useState('');
  const [editAdminFeeText, setEditAdminFeeText] = useState('');
  const [editWalletId, setEditWalletId] = useState('');
  const [editToWalletId, setEditToWalletId] = useState<string | null>(null);
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [editDateText, setEditDateText] = useState('');

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const activeWallets = useMemo(() => wallets.filter((w) => !w.isArchived), [wallets]);

  useEffect(() => {
    if (selectedWalletId && !activeWallets.some((w) => w.id === selectedWalletId)) {
      setSelectedWalletId(null);
    }
  }, [activeWallets, selectedWalletId]);

  useEffect(() => {
    if (drilldown) {
      setSelectedWalletId(null);
      setTypeFilter('all');
      setSearchQuery('');
    }
  }, [drilldown]);

  const showInitialBalanceBanner =
    !settings.initialBalanceBannerDismissed &&
    transactions.length === 0 &&
    activeWallets.every((w) => w.initialBalance === 0);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return transactions.filter((tx) => {
      if (selectedWalletId && tx.walletId !== selectedWalletId && tx.toWalletId !== selectedWalletId) {
        return false;
      }
      if (typeFilter !== 'all' && tx.type !== typeFilter) {
        return false;
      }
      if (drilldown) {
        if (drilldown.startMs !== null && tx.occurredAt < drilldown.startMs) return false;
        if (drilldown.endMs !== null && tx.occurredAt >= drilldown.endMs) return false;
        if (drilldown.categoryId === ADMIN_FEE_CATEGORY_ID) {
          if (tx.type !== 'transfer' || tx.adminFee <= 0) return false;
        } else if (drilldown.categoryId !== null && tx.categoryId !== drilldown.categoryId) {
          return false;
        }
      }
      if (q) {
        const wName = walletMap.get(tx.walletId)?.name.toLowerCase() ?? '';
        const toWName = tx.toWalletId ? (walletMap.get(tx.toWalletId)?.name.toLowerCase() ?? '') : '';
        const cName = tx.categoryId ? (categoryMap.get(tx.categoryId)?.name.toLowerCase() ?? '') : '';
        const noteText = (tx.note ?? '').toLowerCase();
        if (!wName.includes(q) && !toWName.includes(q) && !cName.includes(q) && !noteText.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [transactions, selectedWalletId, typeFilter, drilldown, searchQuery, walletMap, categoryMap]);

  const sections = useMemo<DaySection[]>(() => {
    const now = new Date();
    const groups = new Map<string, Transaction[]>();

    for (const tx of filteredTransactions) {
      const key = getLocalDayKey(tx.occurredAt);
      const list = groups.get(key);
      if (list) {
        list.push(tx);
      } else {
        groups.set(key, [tx]);
      }
    }

    const result: DaySection[] = [];
    for (const [dayKey, items] of groups.entries()) {
      result.push({
        dayKey,
        title: formatDayHeader(items[0].occurredAt, now),
        dailyNet: calculateDailyNetCashflow(items),
        data: items,
      });
    }
    return result;
  }, [filteredTransactions]);

  const toggleHideBalances = () => {
    repo.updateSettings({ hideBalances: !settings.hideBalances });
    refresh();
  };

  const dismissBanner = () => {
    repo.updateSettings({ initialBalanceBannerDismissed: true });
    refresh();
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setEditType(tx.type);
    setEditAmountText(String(tx.amount));
    setEditAdminFeeText(tx.adminFee > 0 ? String(tx.adminFee) : '');
    setEditWalletId(tx.walletId);
    setEditToWalletId(tx.toWalletId);
    setEditCategoryId(tx.categoryId);
    setEditNote(tx.note ?? '');
    setEditDateText(getLocalDayKey(tx.occurredAt));
  };

  const handleSaveEdit = () => {
    if (!editingTx) return;
    const cleanedAmount = editAmountText.replace(/[^\d]/g, '');
    const parsedAmount = cleanedAmount ? Number(cleanedAmount) : 0;
    const cleanedFee = editAdminFeeText.replace(/[^\d]/g, '');
    const parsedFee = cleanedFee ? Number(cleanedFee) : 0;
    const parsedDate = parseLocalDateInput(editDateText, editingTx.occurredAt);

    if (!Number.isInteger(parsedAmount) || parsedAmount <= 0 || parsedAmount > MAX_AMOUNT_VALUE) {
      Alert.alert('Nominal tidak valid', 'Masukkan angka bulat lebih dari 0.');
      return;
    }
    if (parsedDate === null) {
      Alert.alert('Tanggal tidak valid', 'Gunakan format YYYY-MM-DD.');
      return;
    }

    try {
      repo.updateTransaction(editingTx.id, {
        type: editType,
        amount: parsedAmount,
        adminFee: editType === 'transfer' ? parsedFee : 0,
        walletId: editWalletId,
        toWalletId: editType === 'transfer' ? editToWalletId : null,
        categoryId: editType === 'transfer' ? null : editCategoryId,
        note: editNote.trim() || null,
        occurredAt: parsedDate,
      });
      setEditingTx(null);
      refresh();
    } catch (err) {
      Alert.alert('Gagal menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  const handleDeleteEdit = () => {
    if (!editingTx) return;
    Alert.alert('Hapus Transaksi?', 'Transaksi ini akan dihapus permanen dan saldo akan dihitung ulang.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          repo.deleteTransaction(editingTx.id);
          setEditingTx(null);
          refresh();
        },
      },
    ]);
  };

  // Preserve archived wallet/category inside edit choices if the transaction already uses it
  const editableWallets = useMemo(() => {
    const list = [...activeWallets];
    if (editingTx) {
      const fromW = walletMap.get(editingTx.walletId);
      if (fromW && fromW.isArchived && !list.some((w) => w.id === fromW.id)) list.push(fromW);
      if (editingTx.toWalletId) {
        const toW = walletMap.get(editingTx.toWalletId);
        if (toW && toW.isArchived && !list.some((w) => w.id === toW.id)) list.push(toW);
      }
    }
    return list;
  }, [activeWallets, editingTx, walletMap]);

  const editableCategories = useMemo(() => {
    if (editType === 'transfer') return [];
    const list = categories.filter((c) => c.type === editType && !c.isArchived);
    if (editingTx?.categoryId) {
      const existing = categoryMap.get(editingTx.categoryId);
      if (existing && existing.type === editType && existing.isArchived && !list.some((c) => c.id === existing.id)) {
        list.push(existing);
      }
    }
    return list;
  }, [categories, editType, editingTx, categoryMap]);

  const listHeader = (
    <View style={styles.headerWrap}>
      {/* Active Total Balance Card */}
      <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.balanceCard}>
        <View style={styles.balanceTopRow}>
          <Text style={[styles.balanceLabel, { color: palette.textMuted }]}>TOTAL SALDO AKTIF</Text>
          <Pressable
            onPress={toggleHideBalances}
            accessibilityRole="button"
            accessibilityLabel={settings.hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
            style={[styles.eyeBtn, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
          >
            <PixelIcon
              name={settings.hideBalances ? 'eye-off' : 'eye'}
              size={15}
              color={palette.gold}
            />
            <Text style={[styles.eyeText, { color: palette.gold }]}>
              {settings.hideBalances ? 'TAMPILKAN' : 'SEMBUNYI'}
            </Text>
          </Pressable>
        </View>
        <Text style={[styles.totalBalanceNum, { color: palette.gold }]}>
          {formatRupiah(activeTotalBalance, { masked: settings.hideBalances })}
        </Text>
      </PixelBox>

      {/* First-Run Initial Balance Hint */}
      {showInitialBalanceBanner ? (
        <View
          style={[
            styles.banner,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.gold },
          ]}
        >
          <Text style={[styles.bannerText, { color: palette.text }]}>
            Atur saldo awal dompetmu kapan saja lewat Pengaturan.
          </Text>
          <View style={styles.bannerActions}>
            <Pressable onPress={onOpenSettings} style={[styles.bannerBtn, { backgroundColor: palette.gold }]}>
              <Text style={[styles.bannerBtnText, { color: palette.textOnAccent }]}>ATUR</Text>
            </Pressable>
            <Pressable onPress={dismissBanner} style={styles.bannerClose}>
              <PixelIcon name="close" size={14} color={palette.textMuted} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Horizontal Wallet Cards */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.walletStrip}
      >
        {activeWallets.map((w) => {
          const active = selectedWalletId === w.id;
          return (
            <Pressable
              key={w.id}
              onPress={() => setSelectedWalletId((prev) => (prev === w.id ? null : w.id))}
              style={[
                styles.walletCard,
                {
                  backgroundColor: active ? palette.surfaceAlt : palette.surface,
                  borderColor: active ? palette.gold : palette.border,
                },
              ]}
            >
              <View style={styles.walletCardTop}>
                <PixelIcon name={w.iconKey} size={15} color={w.colorHex} />
                <Text style={[styles.walletCardName, { color: palette.text }]} numberOfLines={1}>
                  {w.name}
                </Text>
              </View>
              <Text style={[styles.walletCardBal, { color: palette.gold }]} numberOfLines={1}>
                {formatRupiah(walletBalances.get(w.id) ?? 0, {
                  masked: settings.hideBalances,
                })}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          onPress={onOpenSettings}
          style={[
            styles.walletCard,
            styles.addWalletCard,
            { backgroundColor: palette.inset, borderColor: palette.border },
          ]}
        >
          <PixelIcon name="plus" size={16} color={palette.gold} />
          <Text style={[styles.addWalletText, { color: palette.gold }]}>DOMPET</Text>
        </Pressable>
      </ScrollView>

      {/* Active Drilldown from Summary */}
      {drilldown ? (
        <View style={[styles.drilldownBar, { backgroundColor: palette.goldSoft, borderColor: palette.gold }]}>
          <Text style={[styles.drilldownText, { color: palette.gold }]} numberOfLines={1}>
            Filter: {drilldown.label ?? 'Kategori'}
          </Text>
          <Pressable onPress={() => setDrilldown(null)} style={styles.drilldownClear}>
            <PixelIcon name="close" size={14} color={palette.gold} />
          </Pressable>
        </View>
      ) : null}

      {/* Search + Type Filter */}
      <View style={[styles.searchBox, { backgroundColor: palette.inset, borderColor: palette.border }]}>
        <PixelIcon name="search" size={16} color={palette.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Cari catatan, kategori, dompet..."
          placeholderTextColor={palette.textMuted}
          style={[styles.searchInput, { color: palette.text }]}
        />
        {searchQuery ? (
          <Pressable onPress={() => setSearchQuery('')}>
            <PixelIcon name="close" size={15} color={palette.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {(
          [
            { key: 'all', label: 'Semua' },
            { key: 'expense', label: 'Keluar' },
            { key: 'income', label: 'Masuk' },
            { key: 'transfer', label: 'Pindah' },
          ] as const
        ).map((item) => (
          <PixelChip
            key={item.key}
            palette={palette}
            label={item.label}
            active={typeFilter === item.key}
            onPress={() => setTypeFilter(item.key)}
          />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.dayHeader}>
            <Text style={[styles.dayHeaderTitle, { color: palette.textMuted }]}>{section.title}</Text>
            <Text
              style={[
                styles.dayHeaderNet,
                {
                  color:
                    section.dailyNet > 0
                      ? palette.income
                      : section.dailyNet < 0
                        ? palette.expense
                        : palette.textMuted,
                },
              ]}
            >
              {formatRupiah(section.dailyNet, { signed: true })}
            </Text>
          </View>
        )}
        renderItem={({ item }) => {
          const fromWallet = walletMap.get(item.walletId);
          const toWallet = item.toWalletId ? walletMap.get(item.toWalletId) : undefined;
          const category = item.categoryId ? categoryMap.get(item.categoryId) : undefined;

          const isTransfer = item.type === 'transfer';
          const iconKey = isTransfer ? 'transfer' : (category?.iconKey ?? 'box');
          const iconColor = isTransfer
            ? palette.transfer
            : item.type === 'income'
              ? palette.income
              : (category?.colorHex ?? palette.expense);

          const title = item.note
            ? item.note
            : isTransfer
              ? `${fromWallet?.name ?? '?'} → ${toWallet?.name ?? '?'}`
              : (category?.name ?? 'Transaksi');

          const metaParts: string[] = [];
          if (isTransfer) {
            metaParts.push(`${fromWallet?.name ?? '?'} → ${toWallet?.name ?? '?'}`);
            if (item.adminFee > 0) metaParts.push(`Admin ${formatRupiah(item.adminFee)}`);
          } else {
            metaParts.push(category?.name ?? 'Lainnya');
            metaParts.push(fromWallet?.name ?? '?');
          }
          if (fromWallet?.isArchived || toWallet?.isArchived || category?.isArchived) {
            metaParts.push('Arsip');
          }
          metaParts.push(formatTimeOnly(item.occurredAt));

          const amountColor =
            item.type === 'expense'
              ? palette.expense
              : item.type === 'income'
                ? palette.income
                : palette.transfer;

          const amountStr =
            item.type === 'expense'
              ? `-${formatRupiah(item.amount)}`
              : item.type === 'income'
                ? `+${formatRupiah(item.amount)}`
                : `⇄ ${formatRupiah(item.amount)}`;

          return (
            <Pressable
              onPress={() => openEditModal(item)}
              style={({ pressed }) => [
                styles.txRow,
                {
                  backgroundColor: pressed ? palette.surfaceAlt : palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <View style={[styles.txIconBox, { backgroundColor: palette.inset, borderColor: palette.border }]}>
                <PixelIcon name={iconKey} size={18} color={iconColor} />
              </View>
              <View style={styles.txInfo}>
                <Text style={[styles.txTitle, { color: palette.text }]} numberOfLines={1}>
                  {title}
                </Text>
                <Text style={[styles.txMeta, { color: palette.textMuted }]} numberOfLines={1}>
                  {metaParts.join(' · ')}
                </Text>
              </View>
              <Text style={[styles.txAmount, { color: amountColor }]} numberOfLines={1}>
                {amountStr}
              </Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <PixelBox palette={palette} contentStyle={styles.emptyBox}>
            <PixelIcon name="coin" size={28} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {transactions.length === 0 ? 'BELUM ADA CATATAN' : 'TIDAK DITEMUKAN'}
            </Text>
            <Text style={[styles.emptyDesc, { color: palette.textMuted }]}>
              {transactions.length === 0
                ? 'Geser ke tab CATAT untuk mulai mencatat pengeluaran atau pemasukan pertamamu.'
                : 'Coba ubah kata kunci pencarian atau matikan filter aktif.'}
            </Text>
          </PixelBox>
        }
      />

      {/* Edit / Delete Transaction Modal */}
      <Modal
        visible={editingTx !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingTx(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}
        >
          <Pressable style={styles.backdropTouch} onPress={() => setEditingTx(null)} />
          <View style={styles.sheetWrap}>
            <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.sheetContent}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: palette.gold }]}>EDIT TRANSAKSI</Text>
                <Pressable onPress={() => setEditingTx(null)} style={styles.sheetClose}>
                  <PixelIcon name="close" size={18} color={palette.textMuted} />
                </Pressable>
              </View>

              <ScrollView style={styles.editScroll} contentContainerStyle={{ gap: 8 }}>
                {/* Type Selector */}
                <View style={styles.editTypeRow}>
                  {(['expense', 'income', 'transfer'] as const).map((t) => (
                    <PixelChip
                      key={t}
                      palette={palette}
                      label={t === 'expense' ? 'Keluar' : t === 'income' ? 'Masuk' : 'Pindah'}
                      active={editType === t}
                      onPress={() => {
                        if (t === editType) return;
                        setEditType(t);
                        if (t === 'transfer') {
                          setEditCategoryId(null);
                          if (!editToWalletId || editToWalletId === editWalletId) {
                            const alt = editableWallets.find((w) => w.id !== editWalletId);
                            setEditToWalletId(alt?.id ?? null);
                          }
                        } else {
                          const firstCat = categories.find((c) => c.type === t && !c.isArchived);
                          setEditCategoryId(firstCat?.id ?? null);
                        }
                      }}
                    />
                  ))}
                </View>

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>NOMINAL (RUPIAH)</Text>
                <TextInput
                  value={editAmountText}
                  onChangeText={setEditAmountText}
                  keyboardType="number-pad"
                  style={[
                    styles.input,
                    { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                  ]}
                />

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {editType === 'transfer' ? 'DOMPET ASAL' : 'DOMPET'}
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipList}>
                  {editableWallets.map((w) => (
                    <PixelChip
                      key={w.id}
                      palette={palette}
                      label={w.isArchived ? `${w.name} (Arsip)` : w.name}
                      icon={w.iconKey}
                      active={editWalletId === w.id}
                      onPress={() => setEditWalletId(w.id)}
                    />
                  ))}
                </ScrollView>

                {editType === 'transfer' ? (
                  <>
                    <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>DOMPET TUJUAN</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipList}>
                      {editableWallets.map((w) => (
                        <PixelChip
                          key={w.id}
                          palette={palette}
                          label={w.isArchived ? `${w.name} (Arsip)` : w.name}
                          icon={w.iconKey}
                          active={editToWalletId === w.id}
                          onPress={() => setEditToWalletId(w.id)}
                        />
                      ))}
                    </ScrollView>

                    <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>BIAYA ADMIN (RUPIAH)</Text>
                    <TextInput
                      value={editAdminFeeText}
                      onChangeText={setEditAdminFeeText}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={palette.textMuted}
                      style={[
                        styles.input,
                        { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                      ]}
                    />
                  </>
                ) : (
                  <>
                    <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>KATEGORI</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipList}>
                      {editableCategories.map((c) => (
                        <PixelChip
                          key={c.id}
                          palette={palette}
                          label={c.isArchived ? `${c.name} (Arsip)` : c.name}
                          icon={c.iconKey}
                          active={editCategoryId === c.id}
                          onPress={() => setEditCategoryId(c.id)}
                        />
                      ))}
                    </ScrollView>
                  </>
                )}

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>CATATAN</Text>
                <TextInput
                  value={editNote}
                  onChangeText={setEditNote}
                  placeholder="Catatan opsional"
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                  ]}
                />

                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>TANGGAL (YYYY-MM-DD)</Text>
                <TextInput
                  value={editDateText}
                  onChangeText={setEditDateText}
                  keyboardType="numbers-and-punctuation"
                  style={[
                    styles.input,
                    { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                  ]}
                />
              </ScrollView>

              <View style={styles.editActions}>
                <PixelButton
                  palette={palette}
                  label="HAPUS"
                  icon="trash"
                  backgroundColor={palette.expense}
                  borderColor={palette.expenseBorder}
                  textColor="#FFFFFF"
                  onPress={handleDeleteEdit}
                  style={{ flex: 1 }}
                />
                <PixelButton
                  palette={palette}
                  label="SIMPAN"
                  icon="check"
                  backgroundColor={palette.income}
                  borderColor={palette.incomeBorder}
                  textColor="#FFFFFF"
                  onPress={handleSaveEdit}
                  style={{ flex: 1.5 }}
                />
              </View>
            </PixelBox>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 28,
  },
  headerWrap: {
    gap: 10,
    marginBottom: 8,
  },
  balanceCard: {
    padding: 14,
    gap: 4,
  },
  balanceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceLabel: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
  },
  eyeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  eyeText: {
    fontFamily: FONTS.pixel,
    fontSize: 9,
  },
  totalBalanceNum: {
    fontFamily: FONTS.display,
    fontSize: 42,
    lineHeight: 46,
    fontVariant: ['tabular-nums'],
  },
  banner: {
    borderWidth: 2,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bannerText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  bannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  bannerBtnText: {
    fontFamily: FONTS.pixelBold,
    fontSize: 9.5,
  },
  bannerClose: {
    padding: 4,
  },
  walletStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  walletCard: {
    borderWidth: 2,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minWidth: 118,
    gap: 4,
  },
  walletCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  walletCardName: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    maxWidth: 96,
  },
  walletCardBal: {
    fontFamily: FONTS.pixel,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  addWalletCard: {
    minWidth: 88,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  addWalletText: {
    fontFamily: FONTS.pixelBold,
    fontSize: 10,
  },
  drilldownBar: {
    borderWidth: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  drilldownText: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
    flex: 1,
  },
  drilldownClear: {
    padding: 4,
  },
  searchBox: {
    borderWidth: 2,
    paddingHorizontal: 10,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13.5,
    paddingVertical: 8,
  },
  filterRow: {
    gap: 7,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 6,
  },
  dayHeaderTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 10,
  },
  dayHeaderNet: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  txRow: {
    borderWidth: 2,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginBottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  txIconBox: {
    width: 36,
    height: 36,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txInfo: {
    flex: 1,
    gap: 2,
  },
  txTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
  },
  txMeta: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
  },
  txAmount: {
    fontFamily: FONTS.pixelBold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  emptyBox: {
    padding: 24,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 12,
  },
  emptyDesc: {
    fontFamily: FONTS.body,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 6, 16, 0.72)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  sheetWrap: {
    padding: 14,
  },
  sheetContent: {
    padding: 14,
    gap: 8,
    maxHeight: '88%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 12,
  },
  sheetClose: {
    padding: 6,
  },
  editScroll: {
    maxHeight: 380,
  },
  editTypeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  chipList: {
    gap: 6,
    paddingVertical: 2,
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
  editActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
});
