import { applyNumpadKey, formatRupiah, MAX_AMOUNT_DIGITS } from '../../src/domain/format';

describe('domain/format', () => {
  describe('formatRupiah', () => {
    it('formats positive, zero, and negative integer amounts with Indonesian dots', () => {
      expect(formatRupiah(0)).toBe('Rp 0');
      expect(formatRupiah(25000)).toBe('Rp 25.000');
      expect(formatRupiah(4250000)).toBe('Rp 4.250.000');
      expect(formatRupiah(-150000)).toBe('-Rp 150.000');
    });

    it('masks balances when privacy mode is enabled', () => {
      expect(formatRupiah(4250000, { masked: true })).toBe('Rp ••••••');
      expect(formatRupiah(0, { masked: true })).toBe('Rp ••••••');
    });

    it('supports signed prefix when requested', () => {
      expect(formatRupiah(50000, { signed: true })).toBe('+Rp 50.000');
      expect(formatRupiah(-25000, { signed: true })).toBe('-Rp 25.000');
      expect(formatRupiah(0, { signed: true })).toBe('Rp 0');
    });
  });

  describe('applyNumpadKey', () => {
    it('builds integer digits without leading zeros and supports 000 shortcut', () => {
      let amount = 0;
      amount = applyNumpadKey(amount, '0');
      expect(amount).toBe(0);

      amount = applyNumpadKey(amount, '000');
      expect(amount).toBe(0);

      amount = applyNumpadKey(amount, '2');
      amount = applyNumpadKey(amount, '5');
      amount = applyNumpadKey(amount, '000');
      expect(amount).toBe(25000);
    });

    it('supports backspace and clear', () => {
      expect(applyNumpadKey(25000, 'backspace')).toBe(2500);
      expect(applyNumpadKey(7, 'backspace')).toBe(0);
      expect(applyNumpadKey(0, 'backspace')).toBe(0);
      expect(applyNumpadKey(987654, 'clear')).toBe(0);
    });

    it('caps input at 12 digits (999.999.999.999) without overflowing', () => {
      expect(MAX_AMOUNT_DIGITS).toBe(12);
      const tenDigits = 1_234_567_890;
      // Appending 000 would exceed 12 digits -> should reject the key press cleanly
      expect(applyNumpadKey(tenDigits, '000')).toBe(tenDigits);
      // Appending a single digit brings it to 11, then 12, then stops
      const eleven = applyNumpadKey(tenDigits, '1');
      const twelve = applyNumpadKey(eleven, '2');
      expect(twelve).toBe(123_456_789_012);
      expect(applyNumpadKey(twelve, '9')).toBe(twelve);
    });
  });
});
