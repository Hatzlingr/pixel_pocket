import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PixelBox } from '../components/PixelBox';
import { PixelButton } from '../components/PixelButton';
import { PixelChip } from '../components/PixelChip';
import { PixelNumpad } from '../components/PixelNumpad';
import { formatShortDate, getLocalDayKey, parseLocalDateInput } from '../domain/dateFormat';
import { applyNumpadKey, formatRupiah, MAX_AMOUNT_VALUE, NumpadKey } from '../domain/format';
import { Transaction, TransactionType } from '../domain/types';
import { triggerKeyTap, triggerSaveFeedback } from '../services/feedback';
import { useAppStore } from '../state/AppStore';
import { PixelIcon } from '../theme/icons';
import { FONTS } from '../theme/typography';

interface RecordScreenProps {
  onSaved: (tx: Transaction, summaryText: string) => void;
}

export function RecordScreen({ onSaved }: RecordScreenProps) {
  const { palette, snapshot, walletBalances, repo, refresh } = useAppStore();
  const { settings } = snapshot;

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
  const [dateInputText, setDateInputText] = useState('');
  const [adminFeeText, setAdminFeeText] = useState('');

  // Keep selected wallet valid if wallets are archived/restored in Settings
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

  // Keep selected category aligned with current mode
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

  const modeColor =
    mode === 'expense' ? palette.expense : mode === 'income' ? palette.income : palette.transfer;
  const modeBorder =
    mode === 'expense'
      ? palette.expenseBorder
      : mode === 'income'
        ? palette.incomeBorder
        : palette.transferBorder;

  const canSave =
    amount > 0 &&
    Boolean(walletId) &&
    (mode === 'transfer'
      ? Boolean(toWalletId) && walletId !== toWalletId
      : Boolean(categoryId));

  const handleKey = (key: NumpadKey) => {
    triggerKeyTap(settings.hapticsEnabled);
    setAmount((prev) => applyNumpadKey(prev, key));
  };

  const openDetailModal = () => {
    const baseMs = customOccurredAt ?? Date.now();
    setNoteDraft(note);
    setDateInputText(getLocalDayKey(baseMs));
    setAdminFeeText(adminFee > 0 ? String(adminFee) : '');
    setDetailOpen(true);
  };

  const applyDetailModal = () => {
    const nowMs = Date.now();
    const baseMs = customOccurredAt ?? nowMs;
    const parsedDate = parseLocalDateInput(dateInputText, baseMs);
    if (parsedDate === null) {
      Alert.alert('Tanggal tidak valid', 'Gunakan format YYYY-MM-DD (contoh: 2026-12-30).');
      return;
    }

    const cleanedFee = adminFeeText.replace(/[^\d]/g, '');
    const parsedFee = cleanedFee ? Number(cleanedFee) : 0;
    if (!Number.isInteger(parsedFee) || parsedFee < 0 || parsedFee > MAX_AMOUNT_VALUE) {
      Alert.alert('Biaya admin tidak valid', 'Masukkan angka bulat positif.');
      return;
    }

    setNote(noteDraft);
    setCustomOccurredAt(getLocalDayKey(parsedDate) === getLocalDayKey(nowMs) ? null : parsedDate);
    setAdminFee(mode === 'transfer' ? parsedFee : 0);
    setDetailOpen(false);
  };

  const setPresetDayOffset = (daysAgo: number) => {
    const now = new Date();
    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - daysAgo,
      now.getHours(),
      now.getMinutes(),
      0,
      0,
    );
    setDateInputText(getLocalDayKey(target.getTime()));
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
      const summary = `Tersimpan! ${prefix}${formatRupiah(saved.amount)}`;

      // Reset immediately so the next entry is ready in 0 taps
      setAmount(0);
      setNote('');
      setAdminFee(0);
      setCustomOccurredAt(null);
      refresh();
      onSaved(saved, summary);
    } catch (err) {
      Alert.alert('Gagal menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  const detailSummaryParts: string[] = [];
  if (note.trim()) detailSummaryParts.push(note.trim());
  detailSummaryParts.push(customOccurredAt ? formatShortDate(customOccurredAt) : 'Hari ini');
  if (mode === 'transfer' && adminFee > 0) {
    detailSummaryParts.push(`Admin ${formatRupiah(adminFee)}`);
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <View style={styles.topSection}>
        {/* Mode Switch */}
        <View style={styles.modeRow}>
          {(
            [
              { key: 'expense', label: '- KELUAR', color: palette.expense, border: palette.expenseBorder },
              { key: 'income', label: '+ MASUK', color: palette.income, border: palette.incomeBorder },
              { key: 'transfer', label: '⇄ PINDAH', color: palette.transfer, border: palette.transferBorder },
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
                  style={[
                    styles.modeText,
                    { color: active ? '#FFFFFF' : palette.textMuted },
                  ]}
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
          contentStyle={styles.displayBox}
        >
          {/* Wallet selector row */}
          {mode === 'transfer' ? (
            <View style={styles.transferWalletRow}>
              <Pressable
                onPress={() => setWalletPickerTarget('from')}
                style={[styles.walletPill, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
              >
                <PixelIcon name={currentWallet?.iconKey ?? 'wallet'} size={13} color={palette.gold} />
                <Text style={[styles.walletPillText, { color: palette.text }]} numberOfLines={1}>
                  {currentWallet?.name ?? 'Pilih'} ▾
                </Text>
              </Pressable>
              <PixelIcon name="transfer" size={16} color={palette.transfer} />
              <Pressable
                onPress={() => setWalletPickerTarget('to')}
                style={[styles.walletPill, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
              >
                <PixelIcon name={destWallet?.iconKey ?? 'wallet'} size={13} color={palette.transfer} />
                <Text style={[styles.walletPillText, { color: palette.text }]} numberOfLines={1}>
                  {destWallet?.name ?? 'Tujuan'} ▾
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.walletRow}>
              <Pressable
                onPress={() => setWalletPickerTarget('from')}
                style={[styles.walletPill, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
              >
                <PixelIcon name={currentWallet?.iconKey ?? 'wallet'} size={13} color={palette.gold} />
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

          {/* Giant Tabular Rupiah Readout */}
          <View style={styles.amountRow}>
            <Text
              style={[
                styles.amountText,
                { color: amount > 0 ? palette.gold : palette.textMuted },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatRupiah(amount)}
            </Text>
          </View>

          {/* Compact Detail Summary + Button */}
          <Pressable
            onPress={openDetailModal}
            accessibilityRole="button"
            style={[styles.detailStrip, { borderTopColor: palette.border }]}
          >
            <View style={styles.detailLeft}>
              <PixelIcon name="note" size={13} color={palette.textMuted} />
              <Text style={[styles.detailPreviewText, { color: palette.textMuted }]} numberOfLines={1}>
                {detailSummaryParts.join(' · ')}
              </Text>
            </View>
            <Text style={[styles.detailActionText, { color: palette.gold }]}>+ DETAIL</Text>
          </Pressable>
        </PixelBox>

        {/* Quick Category Strip */}
        {mode !== 'transfer' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryStrip}
          >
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
          </ScrollView>
        ) : activeWallets.length < 2 ? (
          <Text style={[styles.transferHint, { color: palette.expense }]}>
            Butuh minimal 2 dompet aktif untuk pindah saldo.
          </Text>
        ) : (
          <Text style={[styles.transferHint, { color: palette.textMuted }]}>
            Pindah saldo tidak masuk total pengeluaran (kecuali biaya admin).
          </Text>
        )}
      </View>

      {/* Bottom Numpad + Primary Save CTA */}
      <View style={styles.bottomSection}>
        <PixelNumpad palette={palette} onKey={handleKey} />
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
          textColor="#FFFFFF"
          disabled={!canSave}
          onPress={handleSave}
          style={styles.saveBtn}
        />
      </View>

      {/* Wallet Picker Modal */}
      <Modal
        visible={walletPickerTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setWalletPickerTarget(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setWalletPickerTarget(null)}>
          <Pressable style={styles.sheetWrap} onPress={(e) => e.stopPropagation()}>
            <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.sheetContent}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: palette.gold }]}>
                  {walletPickerTarget === 'to' ? 'PILIH DOMPET TUJUAN' : 'PILIH DOMPET'}
                </Text>
                <Pressable onPress={() => setWalletPickerTarget(null)} style={styles.sheetClose}>
                  <PixelIcon name="close" size={18} color={palette.textMuted} />
                </Pressable>
              </View>
              <ScrollView style={styles.sheetList}>
                {activeWallets.map((w) => {
                  const selected =
                    walletPickerTarget === 'to' ? w.id === toWalletId : w.id === walletId;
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
                      style={[
                        styles.walletOption,
                        {
                          backgroundColor: selected ? palette.surfaceAlt : palette.inset,
                          borderColor: selected ? palette.gold : palette.border,
                        },
                      ]}
                    >
                      <View style={styles.walletOptionLeft}>
                        <PixelIcon name={w.iconKey} size={18} color={w.colorHex} />
                        <Text style={[styles.walletOptionName, { color: palette.text }]}>{w.name}</Text>
                      </View>
                      <Text style={[styles.walletOptionBal, { color: palette.gold }]}>
                        {formatRupiah(walletBalances.get(w.id) ?? 0, {
                          masked: settings.hideBalances,
                        })}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </PixelBox>
          </Pressable>
        </Pressable>
      </Modal>

      {/* + Detail Bottom Sheet Modal */}
      <Modal
        visible={detailOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}
        >
          <Pressable style={styles.backdropTouch} onPress={() => setDetailOpen(false)} />
          <View style={styles.sheetWrap}>
            <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.sheetContent}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: palette.gold }]}>DETAIL TRANSAKSI</Text>
                <Pressable onPress={() => setDetailOpen(false)} style={styles.sheetClose}>
                  <PixelIcon name="close" size={18} color={palette.textMuted} />
                </Pressable>
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>CATATAN (OPSIONAL)</Text>
              <TextInput
                value={noteDraft}
                onChangeText={setNoteDraft}
                placeholder="Contoh: Kopi susu es, parkir..."
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                ]}
              />

              <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>TANGGAL (YYYY-MM-DD)</Text>
              <View style={styles.presetRow}>
                <PixelChip palette={palette} label="Hari ini" onPress={() => setPresetDayOffset(0)} />
                <PixelChip palette={palette} label="Kemarin" onPress={() => setPresetDayOffset(1)} />
                <PixelChip palette={palette} label="2 Hari Lalu" onPress={() => setPresetDayOffset(2)} />
              </View>
              <TextInput
                value={dateInputText}
                onChangeText={setDateInputText}
                placeholder="2026-12-30"
                placeholderTextColor={palette.textMuted}
                keyboardType="numbers-and-punctuation"
                style={[
                  styles.input,
                  { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                ]}
              />

              {mode === 'transfer' ? (
                <>
                  <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                    BIAYA ADMIN (OPSIONAL, RUPIAH)
                  </Text>
                  <TextInput
                    value={adminFeeText}
                    onChangeText={setAdminFeeText}
                    placeholder="0 (contoh: 1000 atau 2500)"
                    placeholderTextColor={palette.textMuted}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
                    ]}
                  />
                </>
              ) : null}

              <PixelButton
                palette={palette}
                label="TERAPKAN DETAIL"
                icon="check"
                backgroundColor={palette.gold}
                borderColor={palette.borderStrong}
                textColor={palette.textOnAccent}
                onPress={applyDetailModal}
                style={{ marginTop: 12 }}
              />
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
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    justifyContent: 'space-between',
  },
  topSection: {
    gap: 10,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modeBtn: {
    flex: 1,
    minHeight: 42,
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
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 2,
    paddingHorizontal: 9,
    paddingVertical: 5,
    maxWidth: '58%',
  },
  walletPillText: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
  },
  walletBalanceText: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  amountRow: {
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  amountText: {
    fontFamily: FONTS.display,
    fontSize: 48,
    lineHeight: 52,
    fontVariant: ['tabular-nums'],
  },
  detailStrip: {
    borderTopWidth: 2,
    paddingTop: 8,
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
    fontSize: 12,
    flex: 1,
  },
  detailActionText: {
    fontFamily: FONTS.pixelBold,
    fontSize: 10,
  },
  categoryStrip: {
    gap: 7,
    paddingVertical: 2,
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
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sheetTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 12,
  },
  sheetClose: {
    padding: 6,
  },
  sheetList: {
    maxHeight: 280,
  },
  walletOption: {
    borderWidth: 2,
    padding: 12,
    marginBottom: 8,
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
  fieldLabel: {
    fontFamily: FONTS.pixel,
    fontSize: 9.5,
    marginTop: 6,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  input: {
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.body,
    fontSize: 14,
  },
});
