import { ThemeMode } from '../domain/types';

export interface PixelPalette {
  mode: ThemeMode;
  statusBarStyle: 'light' | 'dark';
  bg: string;
  surface: string;
  surfaceAlt: string;
  inset: string;
  scrim: string;
  border: string;
  borderStrong: string;
  shadow: string;
  text: string;
  textMuted: string;
  textOnAccent: string;
  gold: string;
  goldSoft: string;
  expense: string;
  expenseText: string;
  expenseBorder: string;
  onExpense: string;
  income: string;
  incomeBorder: string;
  onIncome: string;
  transfer: string;
  transferBorder: string;
  onTransfer: string;
  keyBg: string;
  keyAltBg: string;
}

export const SWATCH_COLORS = [
  '#FFD166',
  '#4CC97A',
  '#63B3ED',
  '#E6485A',
  '#F472B6',
  '#FB923C',
  '#9C8EBA',
] as const;

export const SWATCH_COLOR_LABELS: Record<string, string> = {
  '#FFD166': 'Kuning Emas',
  '#4CC97A': 'Hijau',
  '#63B3ED': 'Biru',
  '#E6485A': 'Merah',
  '#F472B6': 'Merah Muda',
  '#FB923C': 'Oranye',
  '#9C8EBA': 'Ungu',
};

const RETRO_CREAM_SWATCH_MAP: Record<string, string> = {
  '#FFD166': '#7A4B00',
  '#4CC97A': '#145E30',
  '#63B3ED': '#1B49A8',
  '#E6485A': '#A61B2B',
  '#F472B6': '#9D174D',
  '#FB923C': '#9A3412',
  '#9C8EBA': '#524766',
};

export function resolveSwatchColor(hex: string, mode: ThemeMode): string {
  if (mode !== 'retro_cream') return hex;
  const normalized = hex.toUpperCase();
  return RETRO_CREAM_SWATCH_MAP[normalized] ?? hex;
}

export const DARK_RPG_PALETTE: PixelPalette = {
  mode: 'dark_rpg',
  statusBarStyle: 'light',
  bg: '#141020',
  surface: '#221C35',
  surfaceAlt: '#2D2547',
  inset: '#151024',
  scrim: 'rgba(8, 6, 16, 0.74)',
  border: '#4A3E6B',
  borderStrong: '#F8F3D4',
  shadow: '#0B0814',
  text: '#F8F3D4',
  textMuted: '#9C8EBA',
  textOnAccent: '#141020',
  gold: '#FFD166',
  goldSoft: '#3A3054',
  expense: '#C92A3E',
  expenseText: '#FF7585',
  expenseBorder: '#FF8A98',
  onExpense: '#FFFFFF',
  income: '#4CC97A',
  incomeBorder: '#A4F5C0',
  onIncome: '#141020',
  transfer: '#63B3ED',
  transferBorder: '#B3DCFA',
  onTransfer: '#141020',
  keyBg: '#332A4F',
  keyAltBg: '#261F3D',
};

export const RETRO_CREAM_PALETTE: PixelPalette = {
  mode: 'retro_cream',
  statusBarStyle: 'dark',
  bg: '#EFE6C8',
  surface: '#FAF4DF',
  surfaceAlt: '#E6DAB4',
  inset: '#DFD2A8',
  scrim: 'rgba(20, 16, 32, 0.68)',
  border: '#6E6180',
  borderStrong: '#1E182B',
  shadow: '#2B2438',
  text: '#1E182B',
  textMuted: '#524766',
  textOnAccent: '#FAF4DF',
  gold: '#7A4B00',
  goldSoft: '#EAD9A4',
  expense: '#A61B2B',
  expenseText: '#A61B2B',
  expenseBorder: '#6B121D',
  onExpense: '#FAF4DF',
  income: '#145E30',
  incomeBorder: '#0D3D1F',
  onIncome: '#FAF4DF',
  transfer: '#1B49A8',
  transferBorder: '#102D6B',
  onTransfer: '#FAF4DF',
  keyBg: '#FAF4DF',
  keyAltBg: '#E4D8B4',
};

export function getPalette(mode: ThemeMode): PixelPalette {
  return mode === 'retro_cream' ? RETRO_CREAM_PALETTE : DARK_RPG_PALETTE;
}
