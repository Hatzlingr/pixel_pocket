import { ICON_PATHS, resolvePixelIconPath } from '../../src/theme/iconPaths';
import { resolveSwatchColor, SWATCH_COLORS } from '../../src/theme/palettes';

describe('theme guards', () => {
  it('resolves valid icons and safely falls back for prototype keys', () => {
    expect(resolvePixelIconPath('coin')).toBe(ICON_PATHS.coin);
    expect(resolvePixelIconPath('unknown_icon')).toBe(ICON_PATHS.box);

    for (const protoKey of ['toString', 'constructor', 'valueOf', 'hasOwnProperty', '__proto__']) {
      const resolved = resolvePixelIconPath(protoKey);
      expect(typeof resolved).toBe('string');
      expect(resolved).toBe(ICON_PATHS.box);
    }
  });

  it('adapts bright dark-mode swatches to high-contrast retro_cream colors', () => {
    for (const hex of SWATCH_COLORS) {
      expect(resolveSwatchColor(hex, 'dark_rpg')).toBe(hex);
      const lightVariant = resolveSwatchColor(hex, 'retro_cream');
      expect(lightVariant).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(lightVariant).not.toBe(hex);
    }
    expect(resolveSwatchColor('#ffd166', 'retro_cream')).toBe('#7A4B00');
    expect(resolveSwatchColor('#123456', 'retro_cream')).toBe('#123456');
  });
});
