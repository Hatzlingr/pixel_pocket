import React, { useMemo, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PixelBox } from '../PixelBox';
import { PixelButton } from '../PixelButton';
import { PixelChip } from '../PixelChip';
import { formatRupiah, MAX_AMOUNT_VALUE } from '../../domain/format';
import { Wallet } from '../../domain/types';
import { PixelIcon, WALLET_ICON_OPTIONS } from '../../theme/icons';
import {
  PixelPalette,
  resolveSwatchColor,
  SWATCH_COLOR_LABELS,
  SWATCH_COLORS,
} from '../../theme/palettes';
import { FONTS } from '../../theme/typography';

export interface WalletFormValues {
  name: string;
  initialBalance: number;
  iconKey: string;
  colorHex: string;
}

interface WalletFormOverlayProps {
  visible: boolean;
  editingWallet: Wallet | null;
  palette: PixelPalette;
  paddingBottom: number;
  onCancel: () => void;
  onSave: (values: WalletFormValues) => void;
}

export function WalletFormOverlay({
  visible,
  editingWallet,
  palette,
  paddingBottom,
  onCancel,
  onSave,
}: WalletFormOverlayProps) {
  const [name, setName] = useState('');
  const [initialAbsText, setInitialAbsText] = useState('0');
  const [initialNegative, setInitialNegative] = useState(false);
  const [iconKey, setIconKey] = useState('wallet');
  const [colorHex, setColorHex] = useState<string>(SWATCH_COLORS[0]);
  const [prevSessionKey, setPrevSessionKey] = useState<string | null>(null);

  const sessionKey = visible ? (editingWallet?.id ?? '__new__') : null;
  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    if (visible) {
      if (editingWallet) {
        setName(editingWallet.name);
        setInitialAbsText(String(Math.abs(editingWallet.initialBalance)));
        setInitialNegative(editingWallet.initialBalance < 0);
        setIconKey(editingWallet.iconKey);
        setColorHex(editingWallet.colorHex);
      } else {
        setName('');
        setInitialAbsText('0');
        setInitialNegative(false);
        setIconKey('wallet');
        setColorHex(SWATCH_COLORS[0]);
      }
    }
  }

  const parsedInitialBalance = useMemo(() => {
    const clean = initialAbsText.replace(/[^\d]/g, '');
    const mag = clean ? Math.trunc(Number(clean)) : 0;
    return initialNegative && mag > 0 ? -mag : mag;
  }, [initialAbsText, initialNegative]);

  if (!visible) return null;

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Nama wajib diisi', 'Masukkan nama dompet (contoh: BCA, GoPay, Tunai).');
      return;
    }
    if (!Number.isSafeInteger(parsedInitialBalance) || Math.abs(parsedInitialBalance) > MAX_AMOUNT_VALUE) {
      Alert.alert('Saldo awal tidak valid', 'Masukkan angka bulat maksimal 12 digit.');
      return;
    }
    Keyboard.dismiss();
    onSave({
      name: trimmed,
      initialBalance: parsedInitialBalance,
      iconKey,
      colorHex,
    });
  };

  return (
    <View
      accessibilityViewIsModal
      style={[styles.overlayBackdrop, { backgroundColor: palette.scrim, paddingBottom }]}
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
            value={name}
            onChangeText={setName}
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
              label={initialNegative ? '− Minus' : '+ Positif'}
              active={initialNegative}
              activeColor={palette.expense}
              activeTextColor={palette.onExpense}
              onPress={() => setInitialNegative((prev) => !prev)}
            />
            <TextInput
              value={initialAbsText}
              onChangeText={setInitialAbsText}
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
                onPress={() => setIconKey(ic)}
                accessibilityRole="button"
                accessibilityState={{ selected: iconKey === ic }}
                accessibilityLabel={`Pilih ikon ${ic}`}
                style={[
                  styles.iconChoice,
                  {
                    backgroundColor: iconKey === ic ? palette.gold : palette.inset,
                    borderColor: iconKey === ic ? palette.borderStrong : palette.border,
                  },
                ]}
              >
                <PixelIcon name={ic} size={18} color={iconKey === ic ? palette.textOnAccent : palette.text} />
              </Pressable>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>WARNA</Text>
          <View style={styles.inlineRow}>
            {SWATCH_COLORS.map((hex) => (
              <Pressable
                key={hex}
                onPress={() => setColorHex(hex)}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityState={{ selected: colorHex === hex }}
                accessibilityLabel={`Pilih warna ${SWATCH_COLOR_LABELS[hex] ?? hex}`}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: resolveSwatchColor(hex, palette.mode),
                    borderColor: colorHex === hex ? palette.borderStrong : palette.border,
                    borderWidth: colorHex === hex ? 3 : 2,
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
                onCancel();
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
              onPress={handleSubmit}
              style={{ flex: 1 }}
            />
          </View>
        </PixelBox>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
  sectionTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 11,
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
  inlineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
