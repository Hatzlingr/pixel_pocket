import React, { useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PixelBox } from '../PixelBox';
import { PixelButton } from '../PixelButton';
import { Category, CategoryType } from '../../domain/types';
import { CATEGORY_ICON_OPTIONS, PixelIcon } from '../../theme/icons';
import {
  PixelPalette,
  resolveSwatchColor,
  SWATCH_COLOR_LABELS,
  SWATCH_COLORS,
} from '../../theme/palettes';
import { FONTS } from '../../theme/typography';

export interface CategoryFormValues {
  name: string;
  iconKey: string;
  colorHex: string;
}

interface CategoryFormOverlayProps {
  visible: boolean;
  editingCategory: Category | null;
  categoryType: CategoryType;
  palette: PixelPalette;
  paddingBottom: number;
  onCancel: () => void;
  onSave: (values: CategoryFormValues) => void;
}

export function CategoryFormOverlay({
  visible,
  editingCategory,
  categoryType,
  palette,
  paddingBottom,
  onCancel,
  onSave,
}: CategoryFormOverlayProps) {
  const [name, setName] = useState('');
  const [iconKey, setIconKey] = useState('coffee');
  const [colorHex, setColorHex] = useState<string>(SWATCH_COLORS[3]);
  const [prevSessionKey, setPrevSessionKey] = useState<string | null>(null);

  const sessionKey = visible ? (editingCategory?.id ?? `__new_${categoryType}__`) : null;
  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    if (visible) {
      if (editingCategory) {
        setName(editingCategory.name);
        setIconKey(editingCategory.iconKey);
        setColorHex(editingCategory.colorHex);
      } else {
        setName('');
        setIconKey(categoryType === 'expense' ? 'coffee' : 'coin');
        setColorHex(categoryType === 'expense' ? '#E6485A' : '#4CC97A');
      }
    }
  }

  if (!visible) return null;

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Nama wajib diisi', 'Masukkan nama kategori.');
      return;
    }
    Keyboard.dismiss();
    onSave({ name: trimmed, iconKey, colorHex });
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
            {editingCategory ? 'EDIT KATEGORI' : 'TAMBAH KATEGORI'}
          </Text>

          <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>NAMA KATEGORI</Text>
          <TextInput
            value={name}
            onChangeText={setName}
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
  fieldLabel: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    letterSpacing: 0.5,
    marginTop: 4,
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
