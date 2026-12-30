export const MAX_AMOUNT_DIGITS = 12;
export const MAX_AMOUNT_VALUE = 999_999_999_999;

export type NumpadKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '000'
  | 'backspace'
  | 'clear';

export interface FormatRupiahOptions {
  masked?: boolean;
  signed?: boolean;
}

export function formatRupiah(amount: number, options: FormatRupiahOptions = {}): string {
  if (options.masked) {
    return 'Rp ••••••';
  }

  const rounded = Math.trunc(amount);
  const absStr = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  if (rounded < 0) {
    return `-Rp ${absStr}`;
  }
  if (rounded > 0 && options.signed) {
    return `+Rp ${absStr}`;
  }
  return `Rp ${absStr}`;
}

export function applyNumpadKey(currentAmount: number, key: NumpadKey): number {
  const safeCurrent = Math.max(0, Math.trunc(currentAmount));

  if (key === 'clear') {
    return 0;
  }
  if (key === 'backspace') {
    return Math.floor(safeCurrent / 10);
  }
  if (safeCurrent === 0 && (key === '0' || key === '000')) {
    return 0;
  }

  const nextStr = safeCurrent === 0 ? key : `${safeCurrent}${key}`;
  if (nextStr.length > MAX_AMOUNT_DIGITS) {
    return safeCurrent;
  }

  const nextVal = Number(nextStr);
  return nextVal <= MAX_AMOUNT_VALUE ? nextVal : safeCurrent;
}
