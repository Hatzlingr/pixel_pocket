import React from 'react';
import Svg, { Path } from 'react-native-svg';

// Crisp 24x24 pixel-grid SVG icon paths inspired by halfmage/pixelarticons (MIT 24x24 grid style)
const ICON_PATHS = {
  coin: 'M8 3h8v2h3v3h2v8h-2v3h-3v2H8v-2H5v-3H3V8h2V5h3V3zm0 2v2H5v10h2v2h10v-2h2V7h-2V5H8zm3 2h2v2h2v2h-4v2h4v2h-2v2h-2v-2H9v-2h4v-2H9V9h2V7z',
  bank: 'M11 3h2v2h3v2h3v2H5V7h3V5h3V3zM3 10h18v2H3v-2zm2 3h2v5H5v-5zm4 0h2v5H9v-5zm4 0h2v5h-2v-5zm4 0h2v5h-2v-5zM3 19h18v2H3v-2z',
  wallet: 'M3 5h16v2h2v10h-2v2H3V5zm2 2v10h14v-2h-5V9h5V7H5zm11 4v2h3v-2h-3z',
  coffee: 'M4 5h13v2h3v5h-3v3h-2v2H6v-2H4V5zm2 2v8h9V7H6zm11 0v3h1V7h-1zM4 19h13v2H4v-2z',
  car: 'M6 6h12v2h2v3h1v6h-2v2h-2v-2H7v2H5v-2H3v-6h1V8h2V6zm0 4v2h12v-2H6zm1 4h2v2H7v-2zm8 0h2v2h-2v-2z',
  cart: 'M2 4h4v2h14v2h-1v4h-1v2H7v2h12v2H5V6H2V4zm5 4v4h10V8H7zm0 11h2v2H7v-2zm9 0h2v2h-2v-2z',
  gift: 'M6 3h4v2h4V3h4v4h3v4h-2v10H5V11H3V7h3V3zm2 2v2h2V5H8zm6 0v2h2V5h-2zM5 9v2h6V9H5zm8 0v2h6V9h-6zm-6 4v6h4v-6H7zm6 0v6h4v-6h-4z',
  zap: 'M13 2h2v7h5v2h-2v2h-2v2h-2v3h-2v4h-2v-7H5v-2h2v-2h2V9h2V5h2V2z',
  box: 'M3 4h18v4h-1v12H4V8H3V4zm2 2v1h14V6H5zm1 4v8h12v-8H6zm3 2h6v2H9v-2z',
  trophy: 'M6 4h12v2h3v5h-2v2h-3v2h-3v3h4v2H7v-2h4v-3H8v-2H5v-2H3V6h3V4zm2 2v6h8V6H8zM5 8v2h1V8H5zm13 0v2h1V8h-1z',
  transfer: 'M15 4h2v2h2v2h2v2h-2v2h-2v2h-2v-3H4V9h11V4zM9 20H7v-2H5v-2H3v-2h2v-2h2v-2h2v3h11v2H9v5z',
  settings: 'M10 2h4v3h2l2-2 3 3-2 2v2h3v4h-3v2l2 2-3 3-2-2h-2v3h-4v-3H8l-2 2-3-3 2-2v-2H2v-4h3V8L3 6l3-3 2 2h2V2zm0 7v6h4V9h-4z',
  eye: 'M8 5h8v2h3v2h2v2h1v2h-1v2h-2v2h-3v2H8v-2H5v-2H3v-2H2v-2h1V9h2V7h3V5zm0 2v2H5v6h3v2h8v-2h3V9h-3V7H8zm2 3h4v4h-4v-4z',
  'eye-off': 'M3 3h2v2h2v2h2v2h2v2h2v2h2v2h2v2h2v2h2v2h-2v-2h-2v-2h-2v-2h-2v-2h-2v-2H9V9H7V7H5V5H3V3zm5 2h8v2h3v2h2v4h-2v2h-2v-2h2V9h-3V7H8V5zM3 9h2v6h3v2h5v2H8v-2H5v-2H3V9z',
  search: 'M6 4h8v2h2v8h-2v2h2v2h2v2h2v2h-2v-2h-2v-2h-2v-2h-2v-2H6v-2H4V6h2V4zm0 2v8h8V6H6z',
  plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4z',
  check: 'M19 6h2v2h-2v2h-2v2h-2v2h-2v2h-2v2H9v-2H7v-2H5v-2H3v-2h2v2h2v2h2v2h2v-2h2v-2h2v-2h2V8h2V6z',
  close: 'M5 5h2v2h2v2h2v2h2V9h2V7h2V5h2v2h-2v2h-2v2h-2v2h2v2h2v2h2v2h-2v-2h-2v-2h-2v-2h-2v2H9v2H7v2H5v-2h2v-2h2v-2h2v-2H9V9H7V7H5V5z',
  backspace: 'M8 5h13v14H8v-2H6v-2H4v-2H2v-2h2V9h2V7h2V5zm0 2v2H6v2H4v2h2v2h2v2h11V7H8zm3 2h2v2h2V9h2v2h-2v2h2v2h-2v-2h-2v2h-2v-2h2v-2h-2V9z',
  flame: 'M11 2h2v3h2v3h2v3h2v5h-2v3h-3v2h-4v-2H7v-3H5v-5h2V8h2V5h2V2zm0 8v3H9v4h2v2h2v-2h2v-4h-2v-3h-2z',
  'chevron-left': 'M15 5h-2v2h-2v2H9v2H7v2h2v2h2v2h2v2h2v-2h-2v-2h-2v-2H9v-2h2V9h2V7h2V5z',
  'chevron-right': 'M9 5h2v2h2v2h2v2h2v2h-2v2h-2v2h-2v2H9v-2h2v-2h2v-2h2v-2h-2V9h-2V7H9V5z',
  edit: 'M15 3h4v2h2v4h-2v2h-2v2h-2v2h-2v2h-2v2H9v2H3v-6h2v-2h2v-2h2V9h2V7h2V5h2V3zm0 2v2h-2v2h-2v2H9v2H7v2H5v4h4v-2h2v-2h2v-2h2v-2h2V9h2V5h-4z',
  trash: 'M8 3h8v2h5v2H3V5h5V3zm-3 6h14v12H5V9zm2 2v8h10v-8H7zm2 2h2v4H9v-4zm4 0h2v4h-2v-4z',
  download: 'M11 3h2v10h3v-2h2v2h-2v2h-2v2h-4v-2H8v-2H6v-2h2v2h3V3zM4 19h16v2H4v-2z',
  upload: 'M11 7h2v10h-2V7zm-5 4h2V9h2V7h4v2h2v2h2v2h-2v-2h-2V9h-4v2H8v2H6v-2zM4 19h16v2H4v-2z',
  calendar: 'M5 3h2v2h10V3h2v2h2v16H3V5h2V3zm0 4v2h14V7H5zm0 4v8h14v-8H5zm2 2h3v3H7v-3z',
  clock: 'M8 3h8v2h3v3h2v8h-2v3h-3v2H8v-2H5v-3H3V8h2V5h3V3zm0 2v2H5v10h2v2h10v-2h2V7h-2V5H8zm3 2h2v5h4v2h-6V7z',
  archive: 'M3 4h18v5h-1v11H4V9H3V4zm2 2v1h14V6H5zm1 3v9h12V9H6zm3 3h6v2H9v-2z',
  note: 'M4 3h16v18H4V3zm2 2v14h12V5H6zm2 3h8v2H8V8zm0 4h8v2H8v-2zm0 4h5v2H8v-2z',
  undo: 'M9 5h2v4h6v2h2v2h2v4h-2v2H9v-2h10v-4h-2v-2h-6v4H9v-2H7v-2H5v-2h2V9h2V7h0V5z',
} as const;

export type PixelIconName = keyof typeof ICON_PATHS;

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
  const pathData =
    ICON_PATHS[(name in ICON_PATHS ? name : 'box') as PixelIconName];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={pathData} fill={color} />
    </Svg>
  );
}
