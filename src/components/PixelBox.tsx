import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { PixelPalette } from '../theme/palettes';

interface PixelBoxProps {
  palette: PixelPalette;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  backgroundColor?: string;
  borderColor?: string;
  shadowOffset?: number;
}

export function PixelBox({
  palette,
  children,
  style,
  contentStyle,
  backgroundColor,
  borderColor,
  shadowOffset = 3,
}: PixelBoxProps) {
  return (
    <View style={[styles.wrapper, shadowOffset > 0 && { paddingRight: shadowOffset, paddingBottom: shadowOffset }, style]}>
      {shadowOffset > 0 && (
        <View
          pointerEvents="none"
          style={[
            styles.shadow,
            {
              top: shadowOffset,
              left: shadowOffset,
              backgroundColor: palette.shadow,
            },
          ]}
        />
      )}
      <View
        style={[
          styles.inner,
          {
            backgroundColor: backgroundColor ?? palette.surface,
            borderColor: borderColor ?? palette.border,
          },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  shadow: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
  inner: {
    borderWidth: 2,
    borderRadius: 0,
  },
});
