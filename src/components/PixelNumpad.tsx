import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NumpadKey } from '../domain/format';
import { PixelIcon } from '../theme/icons';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';

interface PixelNumpadProps {
  palette: PixelPalette;
  onKey: (key: NumpadKey) => void;
  compact?: boolean;
}

const ROWS: NumpadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['000', '0', 'backspace'],
];

export function PixelNumpad({ palette, onKey, compact = false }: PixelNumpadProps) {
  const gap = compact ? 6 : 8;
  const keyHeight = compact ? 46 : 50;

  return (
    <View style={[styles.grid, { gap }]}>
      {ROWS.map((row, rowIndex) => (
        <View key={rowIndex} style={[styles.row, { gap }]}>
          {row.map((key) => {
            const isAlt = key === '000' || key === 'backspace';
            return (
              <Pressable
                key={key}
                onPress={() => onKey(key)}
                onLongPress={key === 'backspace' ? () => onKey('clear') : undefined}
                accessibilityRole="button"
                accessibilityLabel={
                  key === 'backspace' ? 'Hapus satu angka, tekan tahan untuk hapus semua' : key
                }
                style={styles.keyOuter}
              >
                {({ pressed }) => (
                  <>
                    <View
                      pointerEvents="none"
                      style={[styles.keyShadow, { backgroundColor: palette.shadow }]}
                    />
                    <View
                      style={[
                        styles.keyFace,
                        {
                          minHeight: keyHeight,
                          backgroundColor: isAlt ? palette.keyAltBg : palette.keyBg,
                          borderColor: palette.border,
                          transform: pressed ? [{ translateX: 2 }, { translateY: 2 }] : undefined,
                        },
                      ]}
                    >
                      {key === 'backspace' ? (
                        <View style={styles.bsWrap}>
                          <PixelIcon name="backspace" size={19} color={palette.gold} />
                          <Text style={[styles.bsHint, { color: palette.textMuted }]}>TAHAN=C</Text>
                        </View>
                      ) : (
                        <Text
                          style={[
                            styles.keyText,
                            {
                              color: isAlt ? palette.gold : palette.text,
                              fontSize: key === '000' ? 14 : 18,
                            },
                          ]}
                        >
                          {key}
                        </Text>
                      )}
                    </View>
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  keyOuter: {
    flex: 1,
    position: 'relative',
    paddingRight: 3,
    paddingBottom: 3,
  },
  keyShadow: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: 0,
    bottom: 0,
  },
  keyFace: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  bsHint: {
    fontFamily: FONTS.pixel,
    fontSize: 7,
  },
  keyText: {
    fontFamily: FONTS.pixelBold,
    fontVariant: ['tabular-nums'],
  },
});
