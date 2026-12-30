import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { formatTimeOnly, getLocalDayKey, parseLocalDateInput } from '../domain/dateFormat';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';
import { PixelChip } from './PixelChip';

interface DateTimePickerFieldProps {
  palette: PixelPalette;
  valueMs: number;
  onChangeMs: (nextMs: number) => void;
}

export function DateTimePickerField({
  palette,
  valueMs,
  onChangeMs,
}: DateTimePickerFieldProps) {
  const now = new Date();
  const currentDayKey = getLocalDayKey(valueMs);
  const todayKey = getLocalDayKey(now.getTime());
  const yesterdayKey = getLocalDayKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime(),
  );
  const twoDaysAgoKey = getLocalDayKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2).getTime(),
  );

  const applyDayOffset = (daysAgo: number) => {
    const base = new Date(valueMs);
    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - daysAgo,
      base.getHours(),
      base.getMinutes(),
      0,
      0,
    );
    onChangeMs(target.getTime());
  };

  const handleDateChange = (text: string) => {
    const parsed = parseLocalDateInput(text, valueMs);
    if (parsed !== null) onChangeMs(parsed);
  };

  const handleTimeChange = (text: string) => {
    const m = /^(\d{2}):(\d{2})$/.exec(text.trim());
    if (!m) return;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return;
    const merged = new Date(valueMs);
    merged.setHours(hh, mm, 0, 0);
    onChangeMs(merged.getTime());
  };

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: palette.textMuted }]}>TANGGAL &amp; JAM (OPSIONAL)</Text>

      <View style={styles.presetRow}>
        <PixelChip
          palette={palette}
          label="Hari ini"
          active={currentDayKey === todayKey}
          onPress={() => applyDayOffset(0)}
        />
        <PixelChip
          palette={palette}
          label="Kemarin"
          active={currentDayKey === yesterdayKey}
          onPress={() => applyDayOffset(1)}
        />
        <PixelChip
          palette={palette}
          label="2 Hari Lalu"
          active={currentDayKey === twoDaysAgoKey}
          onPress={() => applyDayOffset(2)}
        />
      </View>

      <View style={styles.pickerRow}>
        <TextInput
          defaultValue={currentDayKey}
          key={currentDayKey}
          onChangeText={handleDateChange}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={palette.textMuted}
          style={[
            styles.input,
            { flex: 1.35, backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
          ]}
        />
        <TextInput
          defaultValue={formatTimeOnly(valueMs)}
          key={formatTimeOnly(valueMs)}
          onChangeText={handleTimeChange}
          placeholder="HH:MM"
          placeholderTextColor={palette.textMuted}
          style={[
            styles.input,
            { flex: 0.9, backgroundColor: palette.inset, borderColor: palette.border, color: palette.text },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    marginTop: 4,
  },
  label: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    letterSpacing: 0.5,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    minHeight: 48,
    borderWidth: 2,
    paddingHorizontal: 11,
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
  },
});
