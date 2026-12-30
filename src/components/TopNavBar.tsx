import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PixelIcon } from '../theme/icons';
import { PixelPalette } from '../theme/palettes';
import { FONTS } from '../theme/typography';

export const NAV_TABS = ['CATAT', 'RIWAYAT', 'RINGKASAN'] as const;

interface TopNavBarProps {
  palette: PixelPalette;
  activeIndex: number;
  onSelectTab: (index: number) => void;
  onOpenSettings: () => void;
}

export function TopNavBar({
  palette,
  activeIndex,
  onSelectTab,
  onOpenSettings,
}: TopNavBarProps) {
  return (
    <View style={[styles.bar, { borderBottomColor: palette.border, backgroundColor: palette.bg }]}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {NAV_TABS.map((label, idx) => {
          const active = idx === activeIndex;
          return (
            <Pressable
              key={label}
              onPress={() => onSelectTab(idx)}
              accessibilityRole="tab"
              accessibilityLabel={`${label}, tab ${idx + 1} dari ${NAV_TABS.length}`}
              accessibilityState={{ selected: active }}
              style={styles.tabBtn}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color: active ? palette.gold : palette.textMuted,
                    fontFamily: active ? FONTS.pixelBold : FONTS.pixel,
                  },
                ]}
              >
                {label}
              </Text>
              <View
                style={[
                  styles.underline,
                  { backgroundColor: active ? palette.gold : 'transparent' },
                ]}
              />
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={onOpenSettings}
        accessibilityRole="button"
        accessibilityLabel="Pengaturan"
        style={({ pressed }) => [
          styles.settingsBtn,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <PixelIcon name="settings" size={18} color={palette.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderBottomWidth: 2,
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flex: 1,
    marginRight: 6,
  },
  tabBtn: {
    minHeight: 48,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabText: {
    fontSize: 10.5,
    letterSpacing: 0.2,
  },
  underline: {
    marginTop: 4,
    height: 3,
    width: '100%',
  },
  settingsBtn: {
    width: 48,
    height: 48,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
