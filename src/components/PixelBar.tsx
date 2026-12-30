import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PixelPalette } from '../theme/palettes';

interface PixelBarProps {
  palette: PixelPalette;
  ratio: number; // 0..1
  fillColor: string;
  segments?: number;
  height?: number;
}

export function PixelBar({
  palette,
  ratio,
  fillColor,
  segments = 12,
  height = 14,
}: PixelBarProps) {
  const clamped = Math.min(1, Math.max(0, ratio));
  const filledCount = clamped > 0 ? Math.max(1, Math.round(clamped * segments)) : 0;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[
        styles.track,
        {
          height,
          backgroundColor: palette.inset,
          borderColor: palette.border,
        },
      ]}
    >
      {Array.from({ length: segments }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.segment,
            {
              backgroundColor: idx < filledCount ? fillColor : 'transparent',
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderWidth: 2,
    padding: 2,
    flexDirection: 'row',
    gap: 2,
  },
  segment: {
    flex: 1,
    height: '100%',
  },
});
