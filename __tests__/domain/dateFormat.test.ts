import {
  formatCycleLabel,
  formatDayHeader,
  parseLocalDateInput,
} from '../../src/domain/dateFormat';

describe('domain/dateFormat', () => {
  it('formats day headers for today, yesterday, and older dates in Indonesian', () => {
    const now = new Date(2026, 11, 30, 15, 0, 0, 0); // Wed, 30 Dec 2026
    expect(formatDayHeader(new Date(2026, 11, 30, 9, 0, 0, 0).getTime(), now)).toBe('HARI INI');
    expect(formatDayHeader(new Date(2026, 11, 29, 22, 0, 0, 0).getTime(), now)).toBe('KEMARIN');
    expect(formatDayHeader(new Date(2026, 11, 28, 10, 0, 0, 0).getTime(), now)).toBe('SEN, 28 DES 2026');
  });

  it('parses valid YYYY-MM-DD preserving time and rejects impossible dates like Feb 31', () => {
    const base = new Date(2026, 11, 30, 14, 25, 0, 0).getTime();
    const parsed = parseLocalDateInput('2026-12-25', base);
    expect(parsed).not.toBeNull();
    const d = new Date(parsed!);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(25);
    expect(d.getHours()).toBe(14);
    expect(d.getMinutes()).toBe(25);

    expect(parseLocalDateInput('2026-02-31', base)).toBeNull();
    expect(parseLocalDateInput('30-12-2026', base)).toBeNull();
  });

  it('formats cycle label across months cleanly', () => {
    expect(
      formatCycleLabel(new Date(2026, 10, 25), new Date(2026, 11, 24)),
    ).toBe('25 NOV – 24 DES 2026');
    expect(
      formatCycleLabel(new Date(2026, 11, 25), new Date(2027, 0, 24)),
    ).toBe('25 DES 2026 – 24 JAN 2027');
  });
});
