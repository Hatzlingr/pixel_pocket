import { ThemeMode } from '../domain/types';

export interface PixelPalette {
  mode: ThemeMode;
  statusBarStyle: 'light' | 'dark';
  bg: string;
  surface: string;
  surfaceAlt: string;
  inset: string;
  border: string;
  borderStrong: string;
  shadow: string;
  text: string;
  textMuted: string;
  textOnAccent: string;
  gold: string;
  goldSoft: string;
  expense: string;
  expenseBorder: string;
  income: string;
  incomeBorder: string;
  transfer: string;
  transferBorder: string;
  danger: string;
  keyBg: string;
  keyAltBg: string;
}

export const DARK_RPG_PALETTE: PixelPalette = {
  mode: 'dark_rpg',
  statusBarStyle: 'light',
  bg: '#141020',
  surface: '#221C35',
  surfaceAlt: '#2D2547',
  inset: '#151024',
  border: '#4A3E6B',
  borderStrong: '#F8F3D4',
  shadow: '#0B0814',
  text: '#F8F3D4',
  textMuted: '#9C8EBA',
  textOnAccent: '#141020',
  gold: '#FFD166',
  goldSoft: '#3A3054',
  expense: '#E6485A',
  expenseBorder: '#FF8A98',
  income: '#4CC97A',
  incomeBorder: '#A4F5C0',
  transfer: '#63B3ED',
  transferBorder: '#B3DCFA',
  danger: '#FF5C72',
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
  border: '#6E6180',
  borderStrong: '#1E182B',
  shadow: '#2B2438',
  text: '#1E182B',
  textMuted: '#5C5170',
  textOnAccent: '#FAF4DF',
  gold: '#B87914',
  goldSoft: '#EAD9A4',
  expense: '#C83E4D',
  expenseBorder: '#7D1E29',
  income: '#2A8C55',
  incomeBorder: '#165432',
  transfer: '#2E6DA4',
  transferBorder: '#184066',
  danger: '#B82838',
  keyBg: '#FAF4DF',
  keyAltBg: '#E4D8B4',
};

export function getPalette(mode: ThemeMode): PixelPalette {
  return mode === 'retro_cream' ? RETRO_CREAM_PALETTE : DARK_RPG_PALETTE;
}
