import React from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardSheetState } from '../hooks/useKeyboardSheetState';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { PixelIcon } from '../theme/icons';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';
import { PixelBox } from './PixelBox';

interface PixelBottomSheetProps {
  visible: boolean;
  palette: PixelPalette;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function PixelBottomSheet({
  visible,
  palette,
  title,
  onClose,
  children,
  footer,
}: PixelBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { keyboardHeight, dismissKeyboardIfActive } = useKeyboardSheetState(visible);
  const reduceMotion = useReduceMotion();

  const handleRequestClose = () => {
    if (dismissKeyboardIfActive()) return;
    onClose();
  };

  const bottomPad =
    keyboardHeight > 0 ? keyboardHeight + 10 : Math.max(14, insets.bottom + 10);
  const maxBodyHeight = Math.max(180, windowHeight - keyboardHeight - insets.top - 210);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={handleRequestClose}
    >
      <View
        style={[
          styles.backdrop,
          {
            backgroundColor: palette.scrim,
            paddingBottom: bottomPad,
            paddingTop: Math.max(24, insets.top + 12),
          },
        ]}
      >
        <Pressable
          style={styles.backdropDismiss}
          accessibilityRole="button"
          accessibilityLabel="Tutup panel"
          onPress={handleRequestClose}
        />
        <View style={styles.sheetWrap}>
          <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.sheetContent}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: palette.gold }]} numberOfLines={1}>
                {title}
              </Text>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                style={styles.closeBtn}
              >
                <PixelIcon name="close" size={18} color={palette.textMuted} />
              </Pressable>
            </View>

            <ScrollView
              style={{ maxHeight: maxBodyHeight }}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>

            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </PixelBox>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheetWrap: {
    paddingHorizontal: 14,
  },
  sheetContent: {
    padding: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sheetTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 12,
    flex: 1,
  },
  closeBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyContent: {
    gap: 8,
    paddingBottom: 4,
  },
  footer: {
    marginTop: 12,
  },
});
