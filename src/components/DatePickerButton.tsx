import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatShortDate } from '../domain/dateFormat';
import { PixelIcon } from '../theme/icons';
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
  const [iosOpen, setIosOpen] = useState(false);

  const openDatePicker = () => {
    Keyboard.dismiss();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: new Date(valueMs),
        mode: 'date',
        onChange: (event, selected) => {
          if (event.type !== 'set' || !selected) return;
          const normalized = new Date(
            selected.getFullYear(),
            selected.getMonth(),
            selected.getDate(),
            0,
            0,
            0,
            0,
          );
          onChangeMs(normalized.getTime());
        },
      });
      return;
    }
    setIosOpen((prev) => !prev);
  };

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: palette.textMuted }]}>{label}</Text>
      <Pressable
        onPress={openDatePicker}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          styles.pill,
          {
            backgroundColor: palette.inset,
            borderColor: palette.border,
            opacity: pressed ? 0.78 : 1,
          },
        ]}
      >
        <PixelIcon name="calendar" size={16} color={palette.gold} />
        <Text style={[styles.valueText, { color: palette.text }]}>
          {formatShortDate(valueMs)}
        </Text>
      </Pressable>

      {Platform.OS === 'ios' && iosOpen ? (
        <DateTimePicker
          value={new Date(valueMs)}
          mode="date"
          display="spinner"
          themeVariant={palette.mode === 'dark_rpg' ? 'dark' : 'light'}
          onChange={(_event, selected) => {
            if (!selected) return;
            const normalized = new Date(
              selected.getFullYear(),
              selected.getMonth(),
              selected.getDate(),
              0,
              0,
              0,
              0,
            );
            onChangeMs(normalized.getTime());
          }}
        />
      ) : null}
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
  pill: {
    minHeight: 48,
    borderWidth: 2,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  valueText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
  },
});
