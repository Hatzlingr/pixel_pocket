import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { PixelIcon } from '../theme/icons';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';
import { PixelBox } from './PixelBox';
import { PixelButton } from './PixelButton';

export interface PopupData {
  title: string;
  message: string;
  tone?: 'success' | 'info' | 'warning';
  undoLabel?: string;
  onUndo?: () => void;
}

interface PixelPopupProps {
  palette: PixelPalette;
  popup: PopupData | null;
  onDismiss: () => void;
}

export function PixelPopup({ palette, popup, onDismiss }: PixelPopupProps) {
  useEffect(() => {
    if (!popup) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onDismiss();
      return true;
    });
    return () => sub.remove();
  }, [popup, onDismiss]);

  if (!popup) return null;

  const accent =
    popup.tone === 'warning'
      ? palette.expenseText
      : popup.tone === 'info'
        ? palette.transfer
        : palette.income;

  const iconName = popup.tone === 'warning' ? 'trash' : popup.tone === 'info' ? 'undo' : 'check';

  const handleUndo = () => {
    const undo = popup.onUndo;
    onDismiss();
    undo?.();
  };

  return (
    <View
      style={[styles.overlay, { backgroundColor: palette.scrim }]}
      accessibilityViewIsModal
      accessibilityLiveRegion="polite"
    >
      <Pressable
        style={styles.backdropTap}
        accessibilityRole="button"
        accessibilityLabel="Tutup notifikasi"
        onPress={onDismiss}
      />

      <View style={styles.cardWrap}>
        <PixelBox palette={palette} borderColor={accent} shadowOffset={4} contentStyle={styles.card}>
          <View style={[styles.badge, { backgroundColor: palette.inset, borderColor: accent }]}>
            <PixelIcon name={iconName} size={24} color={accent} />
          </View>
          <Text style={[styles.title, { color: palette.gold }]}>{popup.title}</Text>
          <Text style={[styles.message, { color: palette.text }]}>{popup.message}</Text>

          <View style={styles.actions}>
            {popup.onUndo ? (
              <PixelButton
                palette={palette}
                label={popup.undoLabel ?? 'URUNGKAN'}
                icon="undo"
                compact
                onPress={handleUndo}
                style={{ flex: 1 }}
              />
            ) : null}
            <PixelButton
              palette={palette}
              label="OKE"
              icon="check"
              compact
              backgroundColor={palette.gold}
              borderColor={palette.borderStrong}
              textColor={palette.textOnAccent}
              onPress={onDismiss}
              style={{ flex: 1 }}
            />
          </View>
        </PixelBox>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    elevation: 20,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  backdropTap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  cardWrap: {
    width: '100%',
    maxWidth: 340,
  },
  card: {
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  badge: {
    width: 48,
    height: 48,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.pixelBold,
    fontSize: 13,
    textAlign: 'center',
  },
  message: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 6,
  },
});
