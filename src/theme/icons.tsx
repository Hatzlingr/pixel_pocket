import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { PixelIconName, resolvePixelIconPath } from './iconPaths';

export { PixelIconName, resolvePixelIconPath };

export const WALLET_ICON_OPTIONS: PixelIconName[] = ['coin', 'bank', 'wallet', 'box'];
export const CATEGORY_ICON_OPTIONS: PixelIconName[] = [
  'coffee',
  'car',
  'cart',
  'gift',
  'zap',
  'box',
  'coin',
  'trophy',
  'wallet',
  'flame',
];

interface PixelIconProps {
  name: string;
  size?: number;
  color: string;
}

export function PixelIcon({ name, size = 18, color }: PixelIconProps) {
  const pathData = resolvePixelIconPath(name);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={pathData} fill={color} />
    </Svg>
  );
}
