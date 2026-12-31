import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { PixelIcon } from '../theme/icons';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';

interface PixelButtonProps {
  palette: PixelPalette;
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  icon?: string;
  backgroundColor?: string;
  borderColor?: string;
  textColor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  accessibilityLabel?: string;
}

export function PixelButton({
  palette,
  label,
  onPress,
  onLongPress,
  icon,
  backgroundColor,
  borderColor,
  textColor,
  disabled = false,
  style,
  compact = false,
  accessibilityLabel,
}: PixelButtonProps) {
  const bg = backgroundColor ?? palette.surfaceAlt;
  const border = borderColor ?? palette.border;
  const fg = textColor ?? palette.text;
  const offset = compact ? 2 : 3;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.outer,
        { paddingRight: offset, paddingBottom: offset, opacity: disabled ? 0.45 : 1 },
        style,
      ]}
    >
      {({ pressed }) => (
        <>
          <View
            pointerEvents="none"
            style={[
              styles.shadow,
              {
                top: offset,
                left: offset,
                backgroundColor: palette.shadow,
              },
            ]}
          />
          <View
            style={[
              styles.face,
              {
                minHeight: compact ? 46 : 48,
                backgroundColor: bg,
                borderColor: border,
                transform: [
                  { translateX: pressed && !disabled ? offset - 1 : 0 },
                  { translateY: pressed && !disabled ? offset - 1 : 0 },
                ],
              },
            ]}
          >
            {icon ? <PixelIcon name={icon} size={compact ? 15 : 17} color={fg} /> : null}
            <Text style={[styles.label, { color: fg, fontSize: compact ? 11 : 13 }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'relative',
  },
  shadow: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
  face: {
    borderWidth: 2,
    borderRadius: 0,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontFamily: FONTS.pixelBold,
    letterSpacing: 0.5,
  },
});
