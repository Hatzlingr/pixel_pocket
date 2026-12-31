import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerField } from '../DateTimePickerField';
import { PixelBottomSheet } from '../PixelBottomSheet';
import { PixelButton } from '../PixelButton';
import { PixelChip } from '../PixelChip';
import { SaveTransactionInput } from '../../db/repository';
import { formatRupiah, MAX_AMOUNT_VALUE } from '../../domain/format';
import { Category, Transaction, TransactionType, Wallet } from '../../domain/types';
import { PixelPalette } from '../../theme/palettes';
import { FONTS } from '../../theme/typography';

interface EditTransactionSheetProps {
  transaction: Transaction | null;
  palette: PixelPalette;
  wallets: readonly Wallet[];
  categories: readonly Category[];
  onClose: () => void;
  onSave: (id: string, input: SaveTransactionInput) => void;
  onDelete: (tx: Transaction) => void;
}

export function EditTransactionSheet({
  transaction,
  palette,
  wallets,
  categories,
  onClose,
  onSave,
  onDelete,
}: EditTransactionSheetProps) {
  const [editType, setEditType] = useState<TransactionType>('expense');
  const [editAmountText, setEditAmountText] = useState('');
  const [editAdminFeeText, setEditAdminFeeText] = useState('');
  const [editWalletId, setEditWalletId] = useState('');
  const [editToWalletId, setEditToWalletId] = useState<string | null>(null);
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [editOccurredAt, setEditOccurredAt] = useState<number>(() => Date.now());
  const [prevTx, setPrevTx] = useState<Transaction | null>(null);

  if (transaction !== prevTx) {
    setPrevTx(transaction);
    if (transaction) {
      setEditType(transaction.type);
      setEditAmountText(String(transaction.amount));
      setEditAdminFeeText(transaction.adminFee > 0 ? String(transaction.adminFee) : '');
      setEditWalletId(transaction.walletId);
      setEditToWalletId(transaction.toWalletId);
      setEditCategoryId(transaction.categoryId);
      setEditNote(transaction.note ?? '');
      setEditOccurredAt(transaction.occurredAt);
    }
  }

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const editableWallets = useMemo(() => {
    const list = wallets.filter((w) => !w.isArchived);
    if (transaction) {
      const fromW = walletMap.get(transaction.walletId);
      if (fromW && fromW.isArchived && !list.some((w) => w.id === fromW.id)) list.push(fromW);
      if (transaction.toWalletId) {
        const toW = walletMap.get(transaction.toWalletId);
        if (toW && toW.isArchived && !list.some((w) => w.id === toW.id)) list.push(toW);
      }
    }
    return list;
  }, [wallets, transaction, walletMap]);

  const editableCategories = useMemo(() => {
    if (editType === 'transfer') return [];
    const list = categories.filter((c) => c.type === editType && !c.isArchived);
    if (transaction?.categoryId) {
      const existing = categoryMap.get(transaction.categoryId);
      if (
        existing &&
        existing.type === editType &&
        existing.isArchived &&
        !list.some((c) => c.id === existing.id)
      ) {
        list.push(existing);
      }
    }
    return list;
  }, [categories, editType, transaction, categoryMap]);

  const parsedEditAmount = useMemo(() => {
    const c = editAmountText.replace(/[^\d]/g, '');
    return c ? Number(c) : 0;
  }, [editAmountText]);

  const parsedEditFee = useMemo(() => {
    const c = editAdminFeeText.replace(/[^\d]/g, '');
    return c ? Number(c) : 0;
  }, [editAdminFeeText]);

  const handleSave = () => {
    if (!transaction) return;
    if (
      !Number.isSafeInteger(parsedEditAmount) ||
      parsedEditAmount <= 0 ||
      parsedEditAmount > MAX_AMOUNT_VALUE
    ) {
      Alert.alert('Nominal tidak valid', 'Masukkan angka bulat lebih dari 0.');
      return;
    }
    if (!Number.isSafeInteger(parsedEditFee) || parsedEditFee < 0 || parsedEditFee > MAX_AMOUNT_VALUE) {
      Alert.alert('Biaya admin tidak valid', 'Masukkan angka bulat positif.');
      return;
    }

    onSave(transaction.id, {
      type: editType,
      amount: parsedEditAmount,
      adminFee: editType === 'transfer' ? parsedEditFee : 0,
      walletId: editWalletId,
      toWalletId: editType === 'transfer' ? editToWalletId : null,
      categoryId: editType === 'transfer' ? null : editCategoryId,
      note: editNote.trim() || null,
      occurredAt: editOccurredAt,
    });
  };

  return (
    <PixelBottomSheet
      visible={transaction !== null}
      palette={palette}
      title="EDIT TRANSAKSI"
      onClose={onClose}
      footer={
        <View style={styles.actions}>
          <PixelButton
            palette={palette}
            label="HAPUS"
            icon="trash"
            backgroundColor={palette.expense}
            borderColor={palette.expenseBorder}
            textColor={palette.onExpense}
            onPress={() => {
              if (transaction) onDelete(transaction);
            }}
            style={{ flex: 1 }}
          />
          <PixelButton
            palette={palette}
            label="SIMPAN"
            icon="check"
            backgroundColor={palette.income}
            borderColor={palette.incomeBorder}
            textColor={palette.onIncome}
            onPress={handleSave}
            style={{ flex: 1.5 }}
          />
        </View>
      }
    >
      <View style={styles.typeRow}>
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

      <View style={styles.fieldRowBetween}>
        <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>NOMINAL (RUPIAH)</Text>
        {parsedEditAmount > 0 ? (
          <Text style={[styles.previewAmt, { color: palette.gold }]}>
            = {formatRupiah(parsedEditAmount)}
          </Text>
        ) : null}
      </View>
      <TextInput
        value={editAmountText}
        onChangeText={setEditAmountText}
        accessibilityLabel="Nominal transaksi dalam rupiah"
        keyboardType="number-pad"
        style={[
          styles.input,
          { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
        ]}
      />

      <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
        {editType === 'transfer' ? 'DOMPET ASAL' : 'DOMPET'}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chipList}
      >
        {editableWallets.map((w) => (
          <PixelChip
            key={w.id}
            palette={palette}
            label={w.isArchived ? `${w.name} (Arsip)` : w.name}
            icon={w.iconKey}
            active={editWalletId === w.id}
            onPress={() => {
              setEditWalletId(w.id);
              if (editType === 'transfer' && w.id === editToWalletId) {
                const alt = editableWallets.find((x) => x.id !== w.id);
                setEditToWalletId(alt?.id ?? null);
              }
            }}
          />
        ))}
      </ScrollView>

      {editType === 'transfer' ? (
        <>
          <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>DOMPET TUJUAN</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.chipList}
          >
            {editableWallets.map((w) => (
              <PixelChip
                key={w.id}
                palette={palette}
                label={w.isArchived ? `${w.name} (Arsip)` : w.name}
                icon={w.iconKey}
                active={editToWalletId === w.id}
                onPress={() => {
                  setEditToWalletId(w.id);
                  if (w.id === editWalletId) {
                    const alt = editableWallets.find((x) => x.id !== w.id);
                    if (alt) setEditWalletId(alt.id);
                  }
                }}
              />
            ))}
          </ScrollView>

          <View style={styles.fieldRowBetween}>
            <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>BIAYA ADMIN</Text>
            {parsedEditFee > 0 ? (
              <Text style={[styles.previewAmt, { color: palette.gold }]}>
                = {formatRupiah(parsedEditFee)}
              </Text>
            ) : null}
          </View>
          <TextInput
            value={editAdminFeeText}
            onChangeText={setEditAdminFeeText}
            accessibilityLabel="Biaya admin pindah saldo"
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
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.chipList}
          >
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
        accessibilityLabel="Catatan transaksi"
        placeholder="Catatan opsional"
        placeholderTextColor={palette.textMuted}
        style={[
          styles.input,
          { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
        ]}
      />

      <DateTimePickerField
        palette={palette}
        valueMs={editOccurredAt}
        onChangeMs={setEditOccurredAt}
      />
    </PixelBottomSheet>
  );
}

const styles = StyleSheet.create({
  typeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipList: {
    gap: 6,
    paddingVertical: 2,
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
  input: {
    borderWidth: 2,
    minHeight: 48,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontFamily: FONTS.body,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
});
