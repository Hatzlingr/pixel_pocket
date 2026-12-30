import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const keyboardOpenRef = useRef(false);
  const lastKeyboardHideAtRef = useRef(0);

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      keyboardOpenRef.current = false;
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      keyboardOpenRef.current = true;
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      if (keyboardOpenRef.current) {
        lastKeyboardHideAtRef.current = Date.now();
      }
      keyboardOpenRef.current = false;
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const handleRequestClose = () => {
    // On Android, pressing Back while keyboard is open should close ONLY the keyboard, not the sheet
    const keyboardWasActive =
      keyboardOpenRef.current ||
      Keyboard.isVisible() ||
      Date.now() - lastKeyboardHideAtRef.current < 350;
    if (keyboardWasActive) {
      Keyboard.dismiss();
      return;
    }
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
      animationType="slide"
      onRequestClose={handleRequestClose}
    >
      <View style={[styles.backdrop, { paddingBottom: bottomPad, paddingTop: Math.max(24, insets.top + 12) }]}>
        <Pressable
          style={styles.backdropDismiss}
          accessibilityRole="button"
          accessibilityLabel="Tutup panel"
          onPress={() => {
            if (keyboardOpenRef.current || Keyboard.isVisible()) {
              Keyboard.dismiss();
              return;
            }
            onClose();
          }}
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
                hitSlop={8}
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
    backgroundColor: 'rgba(8, 6, 16, 0.74)',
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
    width: 40,
    height: 40,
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
