import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { DateTimePickerField } from '../components/DateTimePickerField';
import { PagerSafeHorizontalScroll } from '../components/PagerSafeHorizontalScroll';
import { PixelBottomSheet } from '../components/PixelBottomSheet';
import { PixelBox } from '../components/PixelBox';
import { PixelButton } from '../components/PixelButton';
import { PixelChip } from '../components/PixelChip';
import { PixelNumpad } from '../components/PixelNumpad';
import { formatShortDate, formatTimeOnly } from '../domain/dateFormat';
import { applyNumpadKey, formatRupiah, MAX_AMOUNT_VALUE, NumpadKey } from '../domain/format';
import { TransactionType } from '../domain/types';
import { triggerKeyTap, triggerSaveFeedback } from '../services/feedback';
import { useAppStore } from '../state/AppStore';
import { PixelIcon } from '../theme/icons';
import { resolveSwatchColor } from '../theme/palettes';
import { FONTS } from '../theme/typography';

function computeAmountFontSize(formatted: string, compact: boolean, fontScale: number): number {
  const len = formatted.length;
  const base = len <= 11 ? (compact ? 42 : 48) : len <= 14 ? (compact ? 34 : 38) : len <= 17 ? 29 : 24;
  return fontScale > 1.15 ? Math.max(20, Math.round(base / Math.min(fontScale, 1.5))) : base;
}

export function RecordScreen() {
  const { palette, snapshot, walletBalances, repo, refresh, showPopup } = useAppStore();
  const { settings } = snapshot;
  const { height: windowHeight, fontScale } = useWindowDimensions();
  const isCompact = windowHeight < 740;

  const activeWallets = useMemo(
    () => snapshot.wallets.filter((w) => !w.isArchived),
    [snapshot.wallets],
  );
  const expenseCategories = useMemo(
    () => snapshot.categories.filter((c) => c.type === 'expense' && !c.isArchived),
    [snapshot.categories],
  );
  const incomeCategories = useMemo(
    () => snapshot.categories.filter((c) => c.type === 'income' && !c.isArchived),
    [snapshot.categories],
  );

  const [mode, setMode] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState(0);
  const [walletId, setWalletId] = useState<string>(() => {
    const preferred = activeWallets.find((w) => w.id === settings.lastWalletId);
    return preferred?.id ?? activeWallets[0]?.id ?? '';
  });
  const [toWalletId, setToWalletId] = useState<string>(() => {
    const other = activeWallets.find((w) => w.id !== walletId);
    return other?.id ?? '';
  });
  const [categoryId, setCategoryId] = useState<string>(() => {
    const preferred = expenseCategories.find((c) => c.id === settings.lastExpenseCategoryId);
    return preferred?.id ?? expenseCategories[0]?.id ?? '';
  });

  const [note, setNote] = useState('');
  const [customOccurredAt, setCustomOccurredAt] = useState<number | null>(null);
  const [adminFee, setAdminFee] = useState(0);

  const [walletPickerTarget, setWalletPickerTarget] = useState<'from' | 'to' | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [dateDraftMs, setDateDraftMs] = useState<number>(() => Date.now());
  const [dateDraftTouched, setDateDraftTouched] = useState(false);
  const [adminFeeText, setAdminFeeText] = useState('');

  useEffect(() => {
    if (!activeWallets.some((w) => w.id === walletId)) {
      const next = activeWallets.find((w) => w.id === settings.lastWalletId) ?? activeWallets[0];
      setWalletId(next?.id ?? '');
    }
  }, [activeWallets, walletId, settings.lastWalletId]);

  useEffect(() => {
    if (mode === 'transfer') {
      if (!toWalletId || toWalletId === walletId || !activeWallets.some((w) => w.id === toWalletId)) {
        const other = activeWallets.find((w) => w.id !== walletId);
        setToWalletId(other?.id ?? '');
      }
    }
  }, [mode, walletId, toWalletId, activeWallets]);

  useEffect(() => {
    if (mode === 'expense') {
      if (!expenseCategories.some((c) => c.id === categoryId)) {
        const pref = expenseCategories.find((c) => c.id === settings.lastExpenseCategoryId);
        setCategoryId(pref?.id ?? expenseCategories[0]?.id ?? '');
      }
    } else if (mode === 'income') {
      if (!incomeCategories.some((c) => c.id === categoryId)) {
        const pref = incomeCategories.find((c) => c.id === settings.lastIncomeCategoryId);
        setCategoryId(pref?.id ?? incomeCategories[0]?.id ?? '');
      }
    }
  }, [
    mode,
    categoryId,
    expenseCategories,
    incomeCategories,
    settings.lastExpenseCategoryId,
    settings.lastIncomeCategoryId,
  ]);

  const currentWallet = activeWallets.find((w) => w.id === walletId);
  const destWallet = activeWallets.find((w) => w.id === toWalletId);
  const visibleCategories = mode === 'income' ? incomeCategories : expenseCategories;
  const currentCategory = visibleCategories.find((c) => c.id === categoryId);

  const modeColor =
    mode === 'expense' ? palette.expense : mode === 'income' ? palette.income : palette.transfer;
  const modeBorder =
    mode === 'expense'
      ? palette.expenseBorder
      : mode === 'income'
        ? palette.incomeBorder
        : palette.transferBorder;
  const modeTextColor =
    mode === 'expense' ? palette.onExpense : mode === 'income' ? palette.onIncome : palette.onTransfer;

  const formattedAmount = formatRupiah(amount);
  const amountFontSize = computeAmountFontSize(formattedAmount, isCompact, fontScale);

  const canSave =
    amount > 0 &&
    Boolean(walletId) &&
    (mode === 'transfer'
      ? Boolean(toWalletId) && walletId !== toWalletId
      : Boolean(categoryId));

  const handleKey = useCallback(
    (key: NumpadKey) => {
      triggerKeyTap(settings.hapticsEnabled);
      setAmount((prev) => applyNumpadKey(prev, key));
    },
    [settings.hapticsEnabled],
  );

  const handleSwapTransferWallets = () => {
    if (!walletId || !toWalletId) return;
    triggerKeyTap(settings.hapticsEnabled);
    const oldFrom = walletId;
    setWalletId(toWalletId);
    setToWalletId(oldFrom);
  };

  const openDetailModal = () => {
    setNoteDraft(note);
    setDateDraftMs(customOccurredAt ?? Date.now());
    setDateDraftTouched(customOccurredAt !== null);
    setAdminFeeText(adminFee > 0 ? String(adminFee) : '');
    setDetailOpen(true);
  };

  const parsedAdminFeePreview = useMemo(() => {
    const cleaned = adminFeeText.replace(/[^\d]/g, '');
    return cleaned ? Number(cleaned) : 0;
  }, [adminFeeText]);

  const applyDetailModal = () => {
    const cleanedFee = adminFeeText.replace(/[^\d]/g, '');
    const parsedFee = cleanedFee ? Number(cleanedFee) : 0;
    if (!Number.isSafeInteger(parsedFee) || parsedFee < 0 || parsedFee > MAX_AMOUNT_VALUE) {
      Alert.alert('Biaya admin tidak valid', 'Masukkan angka bulat positif.');
      return;
    }

    setNote(noteDraft);
    setCustomOccurredAt(dateDraftTouched ? dateDraftMs : null);
    setAdminFee(mode === 'transfer' ? parsedFee : 0);
    setDetailOpen(false);
  };

  const handleSave = () => {
    if (!canSave) return;
    try {
      const saved = repo.createTransaction({
        type: mode,
        amount,
        adminFee: mode === 'transfer' ? adminFee : 0,
        walletId,
        toWalletId: mode === 'transfer' ? toWalletId : null,
        categoryId: mode === 'transfer' ? null : categoryId,
        note: note.trim() || null,
        occurredAt: customOccurredAt ?? Date.now(),
      });

      triggerSaveFeedback({
        sfxEnabled: settings.sfxEnabled,
        hapticsEnabled: settings.hapticsEnabled,
      });

      const prefix = mode === 'expense' ? '-' : mode === 'income' ? '+' : '⇄ ';
      const contextLabel =
        mode === 'transfer'
          ? `${currentWallet?.name ?? '?'} → ${destWallet?.name ?? '?'}`
          : `${currentCategory?.name ?? 'Transaksi'} · ${currentWallet?.name ?? '?'}`;
      const feeLine = saved.adminFee > 0 ? `\nBiaya admin: ${formatRupiah(saved.adminFee)}` : '';

      // Reset immediately so next entry is ready right after closing popup
      setAmount(0);
      setNote('');
      setAdminFee(0);
      setCustomOccurredAt(null);
      refresh();

      showPopup({
        title:
          mode === 'expense'
            ? 'PENGELUARAN DICATAT!'
            : mode === 'income'
              ? 'PEMASUKAN DICATAT!'
              : 'PINDAH SALDO BERHASIL!',
        message: `${prefix}${formatRupiah(saved.amount)}\n${contextLabel}${feeLine}`,
        tone: 'success',
        undoLabel: 'URUNGKAN',
        onUndo: () => {
          repo.deleteTransaction(saved.id);
          refresh();
          showPopup({
            title: 'DIBATALKAN',
            message: 'Transaksi terakhir berhasil dibatalkan dan saldo dikembalikan.',
            tone: 'info',
          });
        },
      });
    } catch (err) {
      Alert.alert('Gagal menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  const detailSummaryParts: string[] = [];
  if (note.trim()) detailSummaryParts.push(note.trim());
  if (customOccurredAt !== null) {
    detailSummaryParts.push(`${formatShortDate(customOccurredAt)} · ${formatTimeOnly(customOccurredAt)}`);
  } else {
    detailSummaryParts.push('Hari ini');
  }
  if (mode === 'transfer' && adminFee > 0) {
    detailSummaryParts.push(`Admin ${formatRupiah(adminFee)}`);
  }

  return (
    <ScrollView
      style={[styles.scrollRoot, { backgroundColor: palette.bg }]}
      contentContainerStyle={[styles.container, isCompact && styles.containerCompact]}
      bounces={false}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.topSection, isCompact && { gap: 8 }]}>
        {/* Mode Switch */}
        <View style={styles.modeRow}>
          {(
            [
              {
                key: 'expense',
                label: '- KELUAR',
                color: palette.expense,
                border: palette.expenseBorder,
                fg: palette.onExpense,
              },
              {
                key: 'income',
                label: '+ MASUK',
                color: palette.income,
                border: palette.incomeBorder,
                fg: palette.onIncome,
              },
              {
                key: 'transfer',
                label: '⇄ PINDAH',
                color: palette.transfer,
                border: palette.transferBorder,
                fg: palette.onTransfer,
              },
            ] as const
          ).map((item) => {
            const active = mode === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  triggerKeyTap(settings.hapticsEnabled);
                  setMode(item.key);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: active ? item.color : palette.surface,
                    borderColor: active ? item.border : palette.border,
                  },
                ]}
              >
                <Text
                  style={[styles.modeText, { color: active ? item.fg : palette.textMuted }]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Inset Pixel LCD Display */}
        <PixelBox
          palette={palette}
          backgroundColor={palette.inset}
          borderColor={amount > 0 ? modeColor : palette.gold}
          shadowOffset={3}
          contentStyle={[styles.displayBox, isCompact && { padding: 10, gap: 6 }]}
        >
          {/* Wallet selector row */}
          {mode === 'transfer' ? (
            <View style={styles.transferWalletRow}>
              <Pressable
                onPress={() => setWalletPickerTarget('from')}
                accessibilityRole="button"
                accessibilityLabel="Pilih dompet asal"
                style={[
                  styles.transferPill,
                  { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
                ]}
              >
                <View style={styles.transferPillTop}>
                  <PixelIcon name={currentWallet?.iconKey ?? 'wallet'} size={13} color={palette.gold} />
                  <Text style={[styles.walletPillText, { color: palette.text }]} numberOfLines={1}>
                    {currentWallet?.name ?? 'Asal'} ▾
                  </Text>
                </View>
                <Text style={[styles.transferBalText, { color: palette.income }]} numberOfLines={1}>
                  {formatRupiah(walletBalances.get(walletId) ?? 0, {
                    masked: settings.hideBalances,
                  })}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSwapTransferWallets}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Tukar dompet asal dan tujuan"
                style={({ pressed }) => [
                  styles.swapBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.transfer,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <PixelIcon name="transfer" size={16} color={palette.transfer} />
              </Pressable>

              <Pressable
                onPress={() => setWalletPickerTarget('to')}
                accessibilityRole="button"
                accessibilityLabel="Pilih dompet tujuan"
                style={[
                  styles.transferPill,
                  { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
                ]}
              >
                <View style={styles.transferPillTop}>
                  <PixelIcon name={destWallet?.iconKey ?? 'wallet'} size={13} color={palette.transfer} />
                  <Text style={[styles.walletPillText, { color: palette.text }]} numberOfLines={1}>
                    {destWallet?.name ?? 'Tujuan'} ▾
                  </Text>
                </View>
                <Text style={[styles.transferBalText, { color: palette.textMuted }]} numberOfLines={1}>
                  {formatRupiah(walletBalances.get(toWalletId) ?? 0, {
                    masked: settings.hideBalances,
                  })}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.walletRow}>
              <Pressable
                onPress={() => setWalletPickerTarget('from')}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel="Pilih dompet"
                style={[
                  styles.walletPill,
                  { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
                ]}
              >
                <PixelIcon name={currentWallet?.iconKey ?? 'wallet'} size={14} color={palette.gold} />
                <Text style={[styles.walletPillText, { color: palette.text }]} numberOfLines={1}>
                  {currentWallet?.name ?? 'Dompet'} ▾
                </Text>
              </Pressable>
              <Text style={[styles.walletBalanceText, { color: palette.income }]}>
                {formatRupiah(walletBalances.get(walletId) ?? 0, {
                  masked: settings.hideBalances,
                })}
              </Text>
            </View>
          )}

          {/* Giant Tabular Rupiah Readout (Dynamic Size works on Android & iOS) */}
          <View style={[styles.amountRow, isCompact && { minHeight: 44 }]}>
            <Text
              style={[
                styles.amountText,
                {
                  color: amount > 0 ? palette.gold : palette.textMuted,
                  fontSize: amountFontSize,
                  lineHeight: amountFontSize + 4,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
            >
              {formattedAmount}
            </Text>
          </View>

          {/* Compact Detail Summary + Button */}
          <Pressable
            onPress={openDetailModal}
            accessibilityRole="button"
            accessibilityLabel="Buka detail catatan, tanggal, dan jam"
            style={[styles.detailStrip, { borderTopColor: palette.border }]}
          >
            <View style={styles.detailLeft}>
              <PixelIcon name="note" size={14} color={palette.textMuted} />
              <Text style={[styles.detailPreviewText, { color: palette.textMuted }]} numberOfLines={1}>
                {detailSummaryParts.join(' · ')}
              </Text>
            </View>
            <Text style={[styles.detailActionText, { color: palette.gold }]}>+ DETAIL</Text>
          </Pressable>
        </PixelBox>

        {/* Quick Category Strip — PagerSafeHorizontalScroll prevents Android PagerView from stealing drags */}
        {mode !== 'transfer' ? (
          <PagerSafeHorizontalScroll contentContainerStyle={styles.categoryStrip}>
            {visibleCategories.map((cat) => (
              <PixelChip
                key={cat.id}
                palette={palette}
                label={cat.name}
                icon={cat.iconKey}
                active={categoryId === cat.id}
                activeColor={palette.gold}
                onPress={() => {
                  triggerKeyTap(settings.hapticsEnabled);
                  setCategoryId(cat.id);
                }}
              />
            ))}
          </PagerSafeHorizontalScroll>
        ) : activeWallets.length < 2 ? (
          <Text style={[styles.transferHint, { color: palette.expenseText }]}>
            Butuh minimal 2 dompet aktif untuk pindah saldo.
          </Text>
        ) : (
          <Text style={[styles.transferHint, { color: palette.textMuted }]}>
            Pindah saldo tidak masuk total pengeluaran (kecuali biaya admin).
          </Text>
        )}
      </View>

      {/* Bottom Numpad + Primary Save CTA */}
      <View style={[styles.bottomSection, isCompact && { gap: 8 }]}>
        <PixelNumpad palette={palette} onKey={handleKey} compact={isCompact} />
        <PixelButton
          palette={palette}
          label={
            mode === 'expense'
              ? 'SIMPAN KELUAR'
              : mode === 'income'
                ? 'SIMPAN MASUK'
                : 'SIMPAN PINDAH'
          }
          icon="check"
          backgroundColor={modeColor}
          borderColor={modeBorder}
          textColor={modeTextColor}
          disabled={!canSave}
          onPress={handleSave}
          style={styles.saveBtn}
        />
      </View>

      {/* Wallet Picker Sheet */}
      <PixelBottomSheet
        visible={walletPickerTarget !== null}
        palette={palette}
        title={walletPickerTarget === 'to' ? 'PILIH DOMPET TUJUAN' : 'PILIH DOMPET'}
        onClose={() => setWalletPickerTarget(null)}
      >
        {activeWallets.map((w) => {
          const selected = walletPickerTarget === 'to' ? w.id === toWalletId : w.id === walletId;
          const balStr = formatRupiah(walletBalances.get(w.id) ?? 0, {
            masked: settings.hideBalances,
          });
          return (
            <Pressable
              key={w.id}
              onPress={() => {
                if (walletPickerTarget === 'to') {
                  setToWalletId(w.id);
                  if (w.id === walletId) {
                    const alt = activeWallets.find((x) => x.id !== w.id);
                    if (alt) setWalletId(alt.id);
                  }
                } else {
                  setWalletId(w.id);
                  if (mode === 'transfer' && w.id === toWalletId) {
                    const alt = activeWallets.find((x) => x.id !== w.id);
                    if (alt) setToWalletId(alt.id);
                  }
                }
                setWalletPickerTarget(null);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${w.name}, saldo ${balStr}`}
              style={[
                styles.walletOption,
                {
                  backgroundColor: selected ? palette.surfaceAlt : palette.inset,
                  borderColor: selected ? palette.gold : palette.border,
                },
              ]}
            >
              <View style={styles.walletOptionLeft}>
                <PixelIcon
                  name={w.iconKey}
                  size={18}
                  color={resolveSwatchColor(w.colorHex, palette.mode)}
                />
                <Text style={[styles.walletOptionName, { color: palette.text }]}>{w.name}</Text>
              </View>
              <Text style={[styles.walletOptionBal, { color: palette.gold }]}>{balStr}</Text>
            </Pressable>
          );
        })}
      </PixelBottomSheet>

      {/* + Detail Sheet — Keyboard-aware & scrollable with native Date + Time pickers */}
      <PixelBottomSheet
        visible={detailOpen}
        palette={palette}
        title="DETAIL TRANSAKSI"
        onClose={() => setDetailOpen(false)}
        footer={
          <PixelButton
            palette={palette}
            label="TERAPKAN DETAIL"
            icon="check"
            backgroundColor={palette.gold}
            borderColor={palette.borderStrong}
            textColor={palette.textOnAccent}
            onPress={applyDetailModal}
          />
        }
      >
        <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>CATATAN (OPSIONAL)</Text>
        <TextInput
          value={noteDraft}
          onChangeText={setNoteDraft}
          accessibilityLabel="Catatan transaksi"
          placeholder="Contoh: Kopi susu es, parkir..."
          placeholderTextColor={palette.textMuted}
          returnKeyType="done"
          style={[
            styles.input,
            { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
          ]}
        />

        <DateTimePickerField
          palette={palette}
          valueMs={dateDraftMs}
          onChangeMs={(nextMs) => {
            setDateDraftMs(nextMs);
            setDateDraftTouched(true);
          }}
        />

        {mode === 'transfer' ? (
          <>
            <View style={styles.fieldRowBetween}>
              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                BIAYA ADMIN (OPSIONAL)
              </Text>
              {parsedAdminFeePreview > 0 ? (
                <Text style={[styles.previewAmt, { color: palette.gold }]}>
                  = {formatRupiah(parsedAdminFeePreview)}
                </Text>
              ) : null}
            </View>
            <TextInput
              value={adminFeeText}
              onChangeText={setAdminFeeText}
              accessibilityLabel="Biaya admin pindah saldo"
              placeholder="0 (contoh: 1000 atau 2500)"
              placeholderTextColor={palette.textMuted}
              keyboardType="number-pad"
              returnKeyType="done"
              style={[
                styles.input,
                { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
              ]}
            />
          </>
        ) : null}
      </PixelBottomSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollRoot: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    justifyContent: 'space-between',
    gap: 10,
  },
  containerCompact: {
    paddingTop: 6,
    paddingBottom: 8,
    gap: 6,
  },
  topSection: {
    gap: 10,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  modeText: {
    fontFamily: FONTS.pixelBold,
    fontSize: 10.5,
  },
  displayBox: {
    padding: 12,
    gap: 8,
  },
  walletRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  transferWalletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  transferPill: {
    flex: 1,
    minHeight: 48,
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: 'center',
    gap: 2,
  },
  transferPillTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  transferBalText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  swapBtn: {
    width: 44,
    height: 44,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 2,
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: '58%',
  },
  walletPillText: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
    flexShrink: 1,
  },
  walletBalanceText: {
    fontFamily: FONTS.pixel,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  amountRow: {
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  amountText: {
    fontFamily: FONTS.display,
    fontVariant: ['tabular-nums'],
  },
  detailStrip: {
    borderTopWidth: 2,
    paddingTop: 8,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  detailPreviewText: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    flex: 1,
  },
  detailActionText: {
    fontFamily: FONTS.pixelBold,
    fontSize: 10.5,
  },
  categoryStrip: {
    gap: 8,
    paddingVertical: 2,
    paddingRight: 12,
  },
  transferHint: {
    fontFamily: FONTS.body,
    fontSize: 12,
    paddingVertical: 6,
  },
  bottomSection: {
    gap: 10,
  },
  saveBtn: {
    width: '100%',
  },
  walletOption: {
    borderWidth: 2,
    padding: 12,
    minHeight: 50,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  walletOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  walletOptionName: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  walletOptionBal: {
    fontFamily: FONTS.pixel,
    fontSize: 11,
  },
  fieldRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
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
  input: {
    borderWidth: 2,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.body,
    fontSize: 14,
  },
});
