import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  SectionList,
  SectionListRenderItemInfo,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { DateFilterSheet } from '../components/history/DateFilterSheet';
import { EditTransactionSheet } from '../components/history/EditTransactionSheet';
import { PagerSafeHorizontalScroll } from '../components/PagerSafeHorizontalScroll';
import { PixelBox } from '../components/PixelBox';
import { PixelButton } from '../components/PixelButton';
import { PixelChip } from '../components/PixelChip';
import { SaveTransactionInput } from '../db/repository';
import { calculateDailyNetCashflow } from '../domain/accounting';
import { ADMIN_FEE_CATEGORY_ID, getCycleRange } from '../domain/cycle';
import {
  formatDayHeader,
  formatShortDate,
  formatTimeOnly,
  getLocalDayKey,
} from '../domain/dateFormat';
import { formatRupiah } from '../domain/format';
import { Category, Transaction, TransactionType, Wallet } from '../domain/types';
import { useTodayKey } from '../hooks/useTodayKey';
import { useAppStore } from '../state/AppStore';
import { PixelIcon } from '../theme/icons';
import { PixelPalette, resolveSwatchColor } from '../theme/palettes';
import { FONTS } from '../theme/typography';

interface HistoryScreenProps {
  onOpenSettings: () => void;
}

type TypeFilter = 'all' | TransactionType;
type DatePresetFilter = 'all' | 'today' | '7d' | 'cycle' | 'custom';

function startOfLocalDayMs(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
}

interface DaySection {
  dayKey: string;
  title: string;
  dailyNet: number;
  data: Transaction[];
}

const keyExtractor = (item: Transaction) => item.id;

const DaySectionHeader = React.memo(function DaySectionHeader({
  palette,
  title,
  dailyNet,
}: {
  palette: PixelPalette;
  title: string;
  dailyNet: number;
}) {
  return (
    <View style={styles.dayHeader}>
      <Text style={[styles.dayHeaderTitle, { color: palette.textMuted }]}>{title}</Text>
      <Text
        style={[
          styles.dayHeaderNet,
          {
            color:
              dailyNet > 0
                ? palette.income
                : dailyNet < 0
                  ? palette.expenseText
                  : palette.textMuted,
          },
        ]}
      >
        {formatRupiah(dailyNet, { signed: true })}
      </Text>
    </View>
  );
});

const TransactionRow = React.memo(function TransactionRow({
  item,
  palette,
  fromWallet,
  toWallet,
  category,
  onPress,
}: {
  item: Transaction;
  palette: PixelPalette;
  fromWallet: Wallet | undefined;
  toWallet: Wallet | undefined;
  category: Category | undefined;
  onPress: (tx: Transaction) => void;
}) {
  const isTransfer = item.type === 'transfer';
  const iconKey = isTransfer ? 'transfer' : (category?.iconKey ?? 'box');
  const iconColor = isTransfer
    ? palette.transfer
    : item.type === 'income'
      ? palette.income
      : resolveSwatchColor(category?.colorHex ?? palette.expense, palette.mode);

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
      ? palette.expenseText
      : item.type === 'income'
        ? palette.income
        : palette.transfer;

  const amountStr =
    item.type === 'expense'
      ? `-${formatRupiah(item.amount)}`
      : item.type === 'income'
        ? `+${formatRupiah(item.amount)}`
        : `⇄ ${formatRupiah(item.amount)}`;

  const typeLabel =
    item.type === 'expense' ? 'Pengeluaran' : item.type === 'income' ? 'Pemasukan' : 'Pindah saldo';

  return (
    <Pressable
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={`${typeLabel} ${title}, ${formatRupiah(item.amount)}, ${metaParts.join(', ')}`}
      accessibilityHint="Tekan untuk mengubah atau menghapus transaksi"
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
});

export function HistoryScreen({ onOpenSettings }: HistoryScreenProps) {
  const {
    palette,
    snapshot,
    walletBalances,
    activeTotalBalance,
    repo,
    refresh,
    updateSettings,
    drilldown,
    setDrilldown,
    showPopup,
  } = useAppStore();
  const { settings, wallets, categories, transactions } = snapshot;

  const todayKey = useTodayKey();
  const now = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }, [todayKey]);

  const [rawSelectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [dateFilter, setDateFilter] = useState<DatePresetFilter>('all');
  const [customRangeMode, setCustomRangeMode] = useState<'single' | 'range'>('single');
  const [customStartMs, setCustomStartMs] = useState<number>(() => startOfLocalDayMs(new Date()));
  const [customEndMs, setCustomEndMs] = useState<number>(() => startOfLocalDayMs(new Date()));
  const [dateSheetOpen, setDateSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const activeWallets = useMemo(() => wallets.filter((w) => !w.isArchived), [wallets]);

  // Derive valid active wallet filter during render (avoids extra useEffect)
  const selectedWalletId =
    rawSelectedWalletId && activeWallets.some((w) => w.id === rawSelectedWalletId)
      ? rawSelectedWalletId
      : null;

  // Reset local filters immediately when entering from Summary category drilldown
  const [prevDrilldown, setPrevDrilldown] = useState(drilldown);
  if (drilldown !== prevDrilldown) {
    setPrevDrilldown(drilldown);
    if (drilldown) {
      setSelectedWalletId(null);
      setTypeFilter('all');
      setDateFilter('all');
      setSearchQuery('');
    }
  }

  const showInitialBalanceBanner =
    !settings.initialBalanceBannerDismissed &&
    transactions.length === 0 &&
    activeWallets.every((w) => w.initialBalance === 0);

  const hasAnyFilter =
    Boolean(selectedWalletId) ||
    typeFilter !== 'all' ||
    dateFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    Boolean(drilldown);

  const resetAllFilters = () => {
    setSelectedWalletId(null);
    setTypeFilter('all');
    setDateFilter('all');
    setSearchQuery('');
    setDrilldown(null);
  };

  const openCustomDateSheet = () => {
    Keyboard.dismiss();
    setDateSheetOpen(true);
  };

  const activeDateBounds = useMemo<{ startMs: number; endMs: number } | null>(() => {
    if (dateFilter === 'all') return null;
    const todayStart = startOfLocalDayMs(now);
    const tomorrowStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
      0,
    ).getTime();

    if (dateFilter === 'today') {
      return { startMs: todayStart, endMs: tomorrowStart };
    }
    if (dateFilter === '7d') {
      const sevenStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 6,
        0,
        0,
        0,
        0,
      ).getTime();
      return { startMs: sevenStart, endMs: tomorrowStart };
    }
    if (dateFilter === 'cycle') {
      const r = getCycleRange(now, settings.cycleStartDay, 0);
      return { startMs: r.startMs, endMs: r.endMs };
    }
    const endDay = new Date(customEndMs);
    const endExclusive = new Date(
      endDay.getFullYear(),
      endDay.getMonth(),
      endDay.getDate() + 1,
      0,
      0,
      0,
      0,
    ).getTime();
    return { startMs: customStartMs, endMs: endExclusive };
  }, [dateFilter, now, settings.cycleStartDay, customStartMs, customEndMs]);

  const customDateChipLabel = useMemo(() => {
    if (dateFilter !== 'custom') return 'Pilih Tanggal';
    if (customRangeMode === 'single' || getLocalDayKey(customStartMs) === getLocalDayKey(customEndMs)) {
      return formatShortDate(customStartMs, now);
    }
    return `${formatShortDate(customStartMs, now)} – ${formatShortDate(customEndMs, now)}`;
  }, [dateFilter, customRangeMode, customStartMs, customEndMs, now]);

  const filteredTransactions = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();

    return transactions.filter((tx) => {
      if (selectedWalletId && tx.walletId !== selectedWalletId && tx.toWalletId !== selectedWalletId) {
        return false;
      }
      if (typeFilter !== 'all' && tx.type !== typeFilter) {
        return false;
      }
      if (activeDateBounds) {
        if (tx.occurredAt < activeDateBounds.startMs || tx.occurredAt >= activeDateBounds.endMs) {
          return false;
        }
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
  }, [
    transactions,
    selectedWalletId,
    typeFilter,
    activeDateBounds,
    drilldown,
    deferredSearchQuery,
    walletMap,
    categoryMap,
  ]);

  const sections = useMemo<DaySection[]>(() => {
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
  }, [filteredTransactions, now]);

  const toggleHideBalances = () => {
    updateSettings({ hideBalances: !settings.hideBalances });
  };

  const dismissBanner = () => {
    updateSettings({ initialBalanceBannerDismissed: true });
  };

  const openEditModal = useCallback((tx: Transaction) => {
    Keyboard.dismiss();
    setEditingTx(tx);
  }, []);

  const handleSaveEdit = useCallback(
    (id: string, input: SaveTransactionInput) => {
      try {
        repo.updateTransaction(id, input);
        setEditingTx(null);
        refresh();
        showPopup({
          title: 'TRANSAKSI DIPERBARUI!',
          message: `Nominal: ${formatRupiah(input.amount)}`,
          tone: 'success',
        });
      } catch (err) {
        Alert.alert('Gagal menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
      }
    },
    [repo, refresh, showPopup],
  );

  const handleDeleteEdit = useCallback(
    (tx: Transaction) => {
      Alert.alert('Hapus Transaksi?', 'Transaksi ini akan dihapus permanen dan saldo akan dihitung ulang.', [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            repo.deleteTransaction(tx.id);
            setEditingTx(null);
            refresh();
            showPopup({
              title: 'TRANSAKSI DIHAPUS',
              message: `Catatan sebesar ${formatRupiah(tx.amount)} telah dihapus dan saldo disesuaikan.`,
              tone: 'warning',
            });
          },
        },
      ]);
    },
    [repo, refresh, showPopup],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: DaySection }) => (
      <DaySectionHeader palette={palette} title={section.title} dailyNet={section.dailyNet} />
    ),
    [palette],
  );

  const renderItem = useCallback(
    ({ item }: SectionListRenderItemInfo<Transaction, DaySection>) => (
      <TransactionRow
        item={item}
        palette={palette}
        fromWallet={walletMap.get(item.walletId)}
        toWallet={item.toWalletId ? walletMap.get(item.toWalletId) : undefined}
        category={item.categoryId ? categoryMap.get(item.categoryId) : undefined}
        onPress={openEditModal}
      />
    ),
    [palette, walletMap, categoryMap, openEditModal],
  );

  const todayStartMs = startOfLocalDayMs(now);

  const listHeader = (
    <View style={styles.headerWrap}>
      {/* Active Total Balance Card */}
      <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.balanceCard}>
        <View style={styles.balanceTopRow}>
          <Text style={[styles.balanceLabel, { color: palette.textMuted }]}>TOTAL SALDO AKTIF</Text>
          <Pressable
            onPress={toggleHideBalances}
            hitSlop={6}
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
        <Text
          style={[styles.totalBalanceNum, { color: palette.gold }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
        >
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
            <Pressable
              onPress={onOpenSettings}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Atur saldo awal di pengaturan"
              style={[styles.bannerBtn, { backgroundColor: palette.gold }]}
            >
              <Text style={[styles.bannerBtnText, { color: palette.textOnAccent }]}>ATUR</Text>
            </Pressable>
            <Pressable
              onPress={dismissBanner}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Tutup pesan saldo awal"
              style={styles.bannerClose}
            >
              <PixelIcon name="close" size={16} color={palette.textMuted} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Horizontal Wallet Cards */}
      <PagerSafeHorizontalScroll contentContainerStyle={styles.walletStrip}>
        {activeWallets.map((w) => {
          const active = selectedWalletId === w.id;
          const balStr = formatRupiah(walletBalances.get(w.id) ?? 0, {
            masked: settings.hideBalances,
          });
          return (
            <Pressable
              key={w.id}
              onPress={() => setSelectedWalletId((prev) => (prev === w.id ? null : w.id))}
              accessibilityRole="button"
              accessibilityLabel={`Filter dompet ${w.name}, saldo ${balStr}`}
              accessibilityState={{ selected: active }}
              style={[
                styles.walletCard,
                {
                  backgroundColor: active ? palette.surfaceAlt : palette.surface,
                  borderColor: active ? palette.gold : palette.border,
                },
              ]}
            >
              <View style={styles.walletCardTop}>
                <PixelIcon
                  name={w.iconKey}
                  size={15}
                  color={resolveSwatchColor(w.colorHex, palette.mode)}
                />
                <Text style={[styles.walletCardName, { color: palette.text }]} numberOfLines={1}>
                  {w.name}
                </Text>
              </View>
              <Text style={[styles.walletCardBal, { color: palette.gold }]} numberOfLines={1}>
                {balStr}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel="Tambah atau kelola dompet"
          style={[
            styles.walletCard,
            styles.addWalletCard,
            { backgroundColor: palette.inset, borderColor: palette.border },
          ]}
        >
          <PixelIcon name="plus" size={16} color={palette.gold} />
          <Text style={[styles.addWalletText, { color: palette.gold }]}>DOMPET</Text>
        </Pressable>
      </PagerSafeHorizontalScroll>

      {/* Active Drilldown from Summary */}
      {drilldown ? (
        <View style={[styles.drilldownBar, { backgroundColor: palette.goldSoft, borderColor: palette.gold }]}>
          <Text style={[styles.drilldownText, { color: palette.gold }]} numberOfLines={1}>
            Filter: {drilldown.label ?? 'Kategori'}
          </Text>
          <Pressable
            onPress={() => setDrilldown(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Hapus filter kategori"
            style={styles.drilldownClear}
          >
            <PixelIcon name="close" size={16} color={palette.gold} />
          </Pressable>
        </View>
      ) : null}

      {/* Search + Type Filter */}
      <View style={[styles.searchBox, { backgroundColor: palette.inset, borderColor: palette.border }]}>
        <PixelIcon name="search" size={16} color={palette.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          accessibilityLabel="Cari transaksi berdasarkan catatan, kategori, atau dompet"
          placeholder="Cari catatan, kategori, dompet..."
          placeholderTextColor={palette.textMuted}
          returnKeyType="search"
          style={[styles.searchInput, { color: palette.text }]}
        />
        {searchQuery ? (
          <Pressable
            onPress={() => setSearchQuery('')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Hapus teks pencarian"
            style={styles.searchClearBtn}
          >
            <PixelIcon name="close" size={16} color={palette.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <PagerSafeHorizontalScroll contentContainerStyle={styles.filterRow}>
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
      </PagerSafeHorizontalScroll>

      {/* Date Filter Strip */}
      <PagerSafeHorizontalScroll contentContainerStyle={styles.filterRow}>
        {(
          [
            { key: 'all', label: 'Semua Waktu' },
            { key: 'today', label: 'Hari Ini' },
            { key: '7d', label: '7 Hari' },
            { key: 'cycle', label: 'Siklus Ini' },
          ] as const
        ).map((item) => (
          <PixelChip
            key={item.key}
            palette={palette}
            label={item.label}
            active={dateFilter === item.key}
            activeColor={palette.transfer}
            activeTextColor={palette.onTransfer}
            onPress={() => setDateFilter(item.key)}
          />
        ))}
        <PixelChip
          palette={palette}
          label={customDateChipLabel}
          icon="calendar"
          active={dateFilter === 'custom'}
          activeColor={palette.transfer}
          activeTextColor={palette.onTransfer}
          onPress={openCustomDateSheet}
        />
      </PagerSafeHorizontalScroll>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <SectionList
        sections={sections}
        keyExtractor={keyExtractor}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderSectionHeader={renderSectionHeader}
        renderItem={renderItem}
        ListEmptyComponent={
          <PixelBox palette={palette} contentStyle={styles.emptyBox}>
            <PixelIcon name="coin" size={28} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {transactions.length === 0 ? 'BELUM ADA CATATAN' : 'TIDAK DITEMUKAN'}
            </Text>
            <Text style={[styles.emptyDesc, { color: palette.textMuted }]}>
              {transactions.length === 0
                ? 'Geser ke tab CATAT untuk mulai mencatat pengeluaran atau pemasukan pertamamu.'
                : 'Tidak ada transaksi yang cocok dengan filter atau pencarian aktif.'}
            </Text>
            {transactions.length > 0 && hasAnyFilter ? (
              <PixelButton
                palette={palette}
                label="RESET FILTER"
                icon="close"
                compact
                backgroundColor={palette.gold}
                borderColor={palette.borderStrong}
                textColor={palette.textOnAccent}
                onPress={resetAllFilters}
                style={{ marginTop: 6 }}
              />
            ) : null}
          </PixelBox>
        }
      />

      <EditTransactionSheet
        transaction={editingTx}
        palette={palette}
        wallets={wallets}
        categories={categories}
        onClose={() => setEditingTx(null)}
        onSave={handleSaveEdit}
        onDelete={handleDeleteEdit}
      />

      <DateFilterSheet
        visible={dateSheetOpen}
        palette={palette}
        initialMode={dateFilter === 'custom' ? customRangeMode : 'single'}
        initialStartMs={dateFilter === 'custom' ? customStartMs : todayStartMs}
        initialEndMs={dateFilter === 'custom' ? customEndMs : todayStartMs}
        onClose={() => setDateSheetOpen(false)}
        onReset={() => {
          setDateFilter('all');
          setDateSheetOpen(false);
        }}
        onApply={(mode, startMs, endMs) => {
          setCustomRangeMode(mode);
          setCustomStartMs(startMs);
          setCustomEndMs(endMs);
          setDateFilter('custom');
          setDateSheetOpen(false);
        }}
      />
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
    gap: 6,
    borderWidth: 2,
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  eyeText: {
    fontFamily: FONTS.pixel,
    fontSize: 9.5,
  },
  totalBalanceNum: {
    fontFamily: FONTS.display,
    fontSize: 40,
    lineHeight: 44,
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
    fontSize: 12.5,
  },
  bannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerBtn: {
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  bannerBtnText: {
    fontFamily: FONTS.pixelBold,
    fontSize: 10,
  },
  bannerClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletStrip: {
    gap: 8,
    paddingVertical: 2,
    paddingRight: 12,
  },
  walletCard: {
    borderWidth: 2,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minWidth: 118,
    minHeight: 54,
    gap: 4,
  },
  walletCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  walletCardName: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12.5,
    flexShrink: 1,
    maxWidth: 132,
  },
  walletCardBal: {
    fontFamily: FONTS.pixel,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  addWalletCard: {
    minWidth: 92,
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
    paddingVertical: 6,
    minHeight: 42,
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
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    borderWidth: 2,
    paddingLeft: 10,
    paddingRight: 4,
    minHeight: 48,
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
  searchClearBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    gap: 8,
    paddingRight: 12,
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
    minHeight: 58,
    marginBottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  txIconBox: {
    width: 38,
    height: 38,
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
});
