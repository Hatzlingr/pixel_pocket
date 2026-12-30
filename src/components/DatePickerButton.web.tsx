import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { getLocalDayKey, parseLocalDateInput } from '../domain/dateFormat';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';

interface DatePickerButtonProps {
  palette: PixelPalette;
  label: string;
  valueMs: number;
  onChangeMs: (nextMs: number) => void;
}

export function DatePickerButton({
  palette,
  label,
  valueMs,
  onChangeMs,
}: DatePickerButtonProps) {
  const dayKey = getLocalDayKey(valueMs);
  const [draftText, setDraftText] = useState(dayKey);

  useEffect(() => {
    setDraftText(dayKey);
  }, [dayKey]);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: palette.textMuted }]}>{label}</Text>
      <TextInput
        value={draftText}
        onChangeText={(text) => {
          setDraftText(text);
          const parsed = parseLocalDateInput(text, valueMs);
          if (parsed !== null) {
            const d = new Date(parsed);
            onChangeMs(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime());
          }
        }}
        onBlur={() => setDraftText(dayKey)}
        accessibilityLabel={label}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={palette.textMuted}
        style={[
          styles.input,
          { backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    letterSpacing: 0.5,
  },
  input: {
    minHeight: 48,
    borderWidth: 2,
    paddingHorizontal: 12,
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
  },
});
