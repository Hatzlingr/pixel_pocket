import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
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
  if (!popup) return null;

  const accent =
    popup.tone === 'warning'
      ? palette.expense
      : popup.tone === 'info'
        ? palette.transfer
        : palette.income;

  const iconName = popup.tone === 'warning' ? 'trash' : popup.tone === 'info' ? 'undo' : 'check';

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <Pressable
          style={styles.cardWrap}
          accessibilityLiveRegion="polite"
          onPress={(e) => e.stopPropagation()}
        >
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
                  onPress={() => {
                    popup.onUndo?.();
                    onDismiss();
                  }}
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
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 6, 16, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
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
