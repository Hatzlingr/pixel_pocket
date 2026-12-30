import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PixelIcon } from '../theme/icons';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';

interface UndoToastProps {
  palette: PixelPalette;
  message: string;
  onUndo?: () => void;
  onDismiss: () => void;
}

export function UndoToast({ palette, message, onUndo, onDismiss }: UndoToastProps) {
  return (
    <View style={styles.container} pointerEvents="box-none">
      <View
        style={[
          styles.toast,
          {
            backgroundColor: palette.surfaceAlt,
            borderColor: palette.gold,
          },
        ]}
      >
        <Text style={[styles.message, { color: palette.text }]} numberOfLines={2}>
          {message}
        </Text>
        <View style={styles.actions}>
          {onUndo ? (
            <Pressable
              onPress={onUndo}
              accessibilityRole="button"
              style={[styles.undoBtn, { backgroundColor: palette.gold }]}
            >
              <PixelIcon name="undo" size={14} color={palette.textOnAccent} />
              <Text style={[styles.undoText, { color: palette.textOnAccent }]}>URUNGKAN</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Tutup notifikasi"
            style={styles.closeBtn}
          >
            <PixelIcon name="close" size={15} color={palette.textMuted} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 16,
    zIndex: 50,
  },
  toast: {
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  message: {
    flex: 1,
    fontFamily: FONTS.bodyBold,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  undoText: {
    fontFamily: FONTS.pixelBold,
    fontSize: 10,
  },
  closeBtn: {
    padding: 4,
  },
});
