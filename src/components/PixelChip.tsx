import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { PixelIcon } from '../theme/icons';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';

interface PixelChipProps {
  palette: PixelPalette;
  label: string;
  active?: boolean;
  icon?: string;
  activeColor?: string;
  activeTextColor?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function PixelChip({
  palette,
  label,
  active = false,
  icon,
  activeColor,
  activeTextColor,
  onPress,
  style,
  accessibilityLabel,
}: PixelChipProps) {
  const bg = active ? (activeColor ?? palette.gold) : palette.surfaceAlt;
  const border = active ? palette.borderStrong : palette.border;
  const fg = active ? (activeTextColor ?? palette.textOnAccent) : palette.text;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: bg,
          borderColor: border,
          opacity: pressed ? 0.82 : 1,
        },
        style,
      ]}
    >
      {icon ? <PixelIcon name={icon} size={14} color={fg} /> : null}
      <Text style={[styles.text, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderWidth: 2,
    borderRadius: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  text: {
    fontFamily: FONTS.pixel,
    fontSize: 10.5,
  },
});
