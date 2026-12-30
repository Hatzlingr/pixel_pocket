import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatShortDate, formatTimeOnly, getLocalDayKey } from '../domain/dateFormat';
import { PixelIcon } from '../theme/icons';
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
  const [iosMode, setIosMode] = useState<'date' | 'time' | null>(null);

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
    Keyboard.dismiss();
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

  const openPicker = (mode: 'date' | 'time') => {
    Keyboard.dismiss();
    const current = new Date(valueMs);

    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode,
        is24Hour: true,
        onChange: (event, selectedDate) => {
          if (event.type !== 'set' || !selectedDate) return;
          const merged = new Date(valueMs);
          if (mode === 'date') {
            merged.setFullYear(
              selectedDate.getFullYear(),
              selectedDate.getMonth(),
              selectedDate.getDate(),
            );
          } else {
            merged.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
          }
          onChangeMs(merged.getTime());
        },
      });
      return;
    }

    setIosMode((prev) => (prev === mode ? null : mode));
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
        <Pressable
          onPress={() => openPicker('date')}
          accessibilityRole="button"
          accessibilityLabel="Pilih tanggal transaksi"
          style={({ pressed }) => [
            styles.pickerPill,
            {
              flex: 1.35,
              backgroundColor: palette.inset,
              borderColor: palette.border,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <PixelIcon name="calendar" size={16} color={palette.gold} />
          <Text style={[styles.pickerText, { color: palette.text }]} numberOfLines={1}>
            {formatShortDate(valueMs, now)}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => openPicker('time')}
          accessibilityRole="button"
          accessibilityLabel="Pilih jam transaksi"
          style={({ pressed }) => [
            styles.pickerPill,
            {
              flex: 0.9,
              backgroundColor: palette.inset,
              borderColor: palette.border,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <PixelIcon name="clock" size={16} color={palette.gold} />
          <Text style={[styles.pickerText, { color: palette.text }]} numberOfLines={1}>
            {formatTimeOnly(valueMs)}
          </Text>
        </Pressable>
      </View>

      {Platform.OS === 'ios' && iosMode ? (
        <DateTimePicker
          value={new Date(valueMs)}
          mode={iosMode}
          display="spinner"
          themeVariant={palette.mode === 'dark_rpg' ? 'dark' : 'light'}
          is24Hour
          onChange={(_event, selectedDate) => {
            if (!selectedDate) return;
            const merged = new Date(valueMs);
            if (iosMode === 'date') {
              merged.setFullYear(
                selectedDate.getFullYear(),
                selectedDate.getMonth(),
                selectedDate.getDate(),
              );
            } else {
              merged.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
            }
            onChangeMs(merged.getTime());
          }}
        />
      ) : null}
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
  pickerPill: {
    minHeight: 48,
    borderWidth: 2,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
});
