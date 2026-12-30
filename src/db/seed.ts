import { AppSettings } from '../domain/types';
import { SqlExecutor } from './executor';

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'dark_rpg',
  cycleStartDay: 1,
  hideBalances: false,
  gamificationEnabled: true,
  sfxEnabled: true,
  hapticsEnabled: true,
  lastWalletId: 'wallet_tunai',
  lastExpenseCategoryId: 'cat_exp_makan',
  lastIncomeCategoryId: 'cat_inc_gaji',
  initialBalanceBannerDismissed: false,
};

export const DEFAULT_WALLETS = [
  { id: 'wallet_tunai', name: 'Tunai', iconKey: 'coin', colorHex: '#FFD166', sortOrder: 0 },
  { id: 'wallet_bank', name: 'Bank', iconKey: 'bank', colorHex: '#63B3ED', sortOrder: 1 },
  { id: 'wallet_ewallet', name: 'E-Wallet', iconKey: 'wallet', colorHex: '#4CC97A', sortOrder: 2 },
] as const;

export const DEFAULT_CATEGORIES = [
  // Expense
  { id: 'cat_exp_makan', name: 'Makan', type: 'expense', iconKey: 'coffee', colorHex: '#E6485A', sortOrder: 0 },
  { id: 'cat_exp_transport', name: 'Transport', type: 'expense', iconKey: 'car', colorHex: '#63B3ED', sortOrder: 1 },
  { id: 'cat_exp_belanja', name: 'Belanja', type: 'expense', iconKey: 'cart', colorHex: '#FFD166', sortOrder: 2 },
  { id: 'cat_exp_jajan', name: 'Jajan', type: 'expense', iconKey: 'gift', colorHex: '#F472B6', sortOrder: 3 },
  { id: 'cat_exp_tagihan', name: 'Tagihan', type: 'expense', iconKey: 'zap', colorHex: '#FB923C', sortOrder: 4 },
  { id: 'cat_exp_lainnya', name: 'Lainnya', type: 'expense', iconKey: 'box', colorHex: '#9C8EBA', sortOrder: 5 },
  // Income
  { id: 'cat_inc_gaji', name: 'Gaji', type: 'income', iconKey: 'coin', colorHex: '#4CC97A', sortOrder: 0 },
  { id: 'cat_inc_bonus', name: 'Bonus', type: 'income', iconKey: 'trophy', colorHex: '#FFD166', sortOrder: 1 },
  { id: 'cat_inc_lainnya', name: 'Lainnya', type: 'income', iconKey: 'box', colorHex: '#63B3ED', sortOrder: 2 },
] as const;

export function serializeSettingsEntries(settings: AppSettings): [string, string][] {
  return [
    ['themeMode', settings.themeMode],
    ['cycleStartDay', String(settings.cycleStartDay)],
    ['hideBalances', settings.hideBalances ? '1' : '0'],
    ['gamificationEnabled', settings.gamificationEnabled ? '1' : '0'],
    ['sfxEnabled', settings.sfxEnabled ? '1' : '0'],
    ['hapticsEnabled', settings.hapticsEnabled ? '1' : '0'],
    ['lastWalletId', settings.lastWalletId ?? ''],
    ['lastExpenseCategoryId', settings.lastExpenseCategoryId ?? ''],
    ['lastIncomeCategoryId', settings.lastIncomeCategoryId ?? ''],
    ['initialBalanceBannerDismissed', settings.initialBalanceBannerDismissed ? '1' : '0'],
  ];
}

export function seedInitialData(db: SqlExecutor, now: number = Date.now()): void {
  const countRow = db.getFirstSync<{ count: number }>('SELECT COUNT(*) AS count FROM wallets;');
  const isFirstRun = (countRow?.count ?? 0) === 0;

  db.withTransactionSync(() => {
    if (isFirstRun) {
      for (const w of DEFAULT_WALLETS) {
        db.runSync(
          `INSERT INTO wallets (id, name, initial_balance, icon_key, color_hex, is_archived, sort_order, created_at)
           VALUES (?, ?, 0, ?, ?, 0, ?, ?);`,
          [w.id, w.name, w.iconKey, w.colorHex, w.sortOrder, now],
        );
      }
      for (const c of DEFAULT_CATEGORIES) {
        db.runSync(
          `INSERT INTO categories (id, name, type, icon_key, color_hex, is_archived, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?);`,
          [c.id, c.name, c.type, c.iconKey, c.colorHex, c.sortOrder, now],
        );
      }
    }

    for (const [key, value] of serializeSettingsEntries(DEFAULT_SETTINGS)) {
      db.runSync('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?);', [key, value]);
    }
  });
}
