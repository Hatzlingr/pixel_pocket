import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { PixelBar } from '../components/PixelBar';
import { PixelBox } from '../components/PixelBox';
import { PixelChip } from '../components/PixelChip';
import { getCycleRange, summarizeCycle } from '../domain/cycle';
import { formatCycleLabel } from '../domain/dateFormat';
import { formatRupiah } from '../domain/format';
import { calculateCycleHealthBar, calculateLoggingStreak } from '../domain/streak';
import { useTodayKey } from '../hooks/useTodayKey';
import { useAppStore } from '../state/AppStore';
import { PixelIcon } from '../theme/icons';
import { resolveSwatchColor } from '../theme/palettes';
import { FONTS } from '../theme/typography';

interface SummaryScreenProps {
  onJumpToHistory: () => void;
  onOpenCycleSettings: () => void;
}

function computeStatFontSize(formatted: string): number {
  const len = formatted.length;
  if (len <= 11) return 28;
  if (len <= 14) return 22;
  return 18;
}

export function SummaryScreen({ onJumpToHistory, onOpenCycleSettings }: SummaryScreenProps) {
  const { palette, snapshot, setDrilldown } = useAppStore();
  const { settings, transactions, categories } = snapshot;
  const { fontScale, width: windowWidth } = useWindowDimensions();

  const [monthOffset, setMonthOffset] = useState(0);
  const [breakdownTab, setBreakdownTab] = useState<'expense' | 'income'>('expense');
  const todayKey = useTodayKey(snapshot);

  const now = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }, [todayKey]);

  const range = useMemo(
    () => getCycleRange(now, settings.cycleStartDay, monthOffset),
    [now, settings.cycleStartDay, monthOffset],
  );
  const cycleLabel = useMemo(
    () => formatCycleLabel(range.startDate, range.inclusiveEndDate),
    [range],
  );

  const summary = useMemo(
    () => summarizeCycle(transactions, categories, range),
    [transactions, categories, range],
  );

  const streak = useMemo(() => calculateLoggingStreak(transactions, now), [transactions, now]);

  const healthBar = useMemo(
    () => calculateCycleHealthBar(summary.totalIncome, summary.totalExpense),
    [summary.totalIncome, summary.totalExpense],
  );

  const healthColor =
    healthBar.status === 'healthy'
      ? palette.income
      : healthBar.status === 'caution'
        ? palette.gold
        : healthBar.status === 'low'
          ? palette.expenseText
          : palette.textMuted;

  const hpStatusText =
    healthBar.status === 'neutral'
      ? 'BELUM ADA PEMASUKAN'
      : summary.netCashflow < 0
        ? 'DEFISIT'
        : `${healthBar.percent}% TERSISA`;

  const incomeStr = `+${formatRupiah(summary.totalIncome)}`;
  const expenseStr = `-${formatRupiah(summary.totalExpense)}`;
  const stackStats = fontScale > 1.15;
  const stackCategoryAmounts = fontScale > 1.15 || windowWidth < 360;

  const activeList =
    breakdownTab === 'expense' ? summary.expenseBreakdown : summary.incomeBreakdown;

  const handleCategoryPress = (categoryId: string, name: string) => {
    setDrilldown({
      categoryId,
      startMs: range.startMs,
      endMs: range.endMs,
      label: `${name} (${cycleLabel})`,
    });
    onJumpToHistory();
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={styles.content}
    >
      {/* Cycle Picker */}
      <PixelBox palette={palette} contentStyle={styles.cycleBar}>
        <Pressable
          onPress={() => setMonthOffset((prev) => prev - 1)}
          accessibilityRole="button"
          accessibilityLabel="Siklus sebelumnya"
          style={[
            styles.cycleNavBtn,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
          ]}
        >
          <PixelIcon name="chevron-left" size={18} color={palette.text} />
        </Pressable>

        <Pressable
          onPress={monthOffset !== 0 ? () => setMonthOffset(0) : onOpenCycleSettings}
          accessibilityRole="button"
          accessibilityLabel={
            monthOffset !== 0
              ? `Siklus ${cycleLabel}, tekan untuk kembali ke siklus saat ini`
              : `Siklus ${cycleLabel}, tekan untuk ubah tanggal mulai siklus`
          }
          style={styles.cycleCenter}
        >
          <Text style={[styles.cycleLabel, { color: palette.gold }]} numberOfLines={1}>
            {cycleLabel}
          </Text>
          <Text style={[styles.cycleHint, { color: palette.textMuted }]}>
            {monthOffset !== 0
              ? monthOffset > 0
                ? 'Siklus mendatang · Tap kembali'
                : 'Tap untuk kembali ke siklus saat ini'
              : `Siklus mulai tgl ${settings.cycleStartDay} · Tap ubah`}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setMonthOffset((prev) => prev + 1)}
          accessibilityRole="button"
          accessibilityLabel="Siklus berikutnya"
          style={[
            styles.cycleNavBtn,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
          ]}
        >
          <PixelIcon name="chevron-right" size={18} color={palette.text} />
        </Pressable>
      </PixelBox>

      {/* Core Cashflow Summary */}
      <View style={[styles.pairRow, stackStats && styles.pairColumn]}>
        <PixelBox
          palette={palette}
          borderColor={palette.income}
          style={stackStats ? undefined : { flex: 1 }}
          contentStyle={styles.statCard}
        >
          <Text style={[styles.statLabel, { color: palette.textMuted }]}>PEMASUKAN</Text>
          <Text
            style={[
              styles.statValue,
              {
                color: palette.income,
                fontSize: computeStatFontSize(incomeStr),
                lineHeight: computeStatFontSize(incomeStr) + 4,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {incomeStr}
          </Text>
        </PixelBox>

        <PixelBox
          palette={palette}
          borderColor={palette.expense}
          style={stackStats ? undefined : { flex: 1 }}
          contentStyle={styles.statCard}
        >
          <Text style={[styles.statLabel, { color: palette.textMuted }]}>PENGELUARAN</Text>
          <Text
            style={[
              styles.statValue,
              {
                color: palette.expenseText,
                fontSize: computeStatFontSize(expenseStr),
                lineHeight: computeStatFontSize(expenseStr) + 4,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {expenseStr}
          </Text>
        </PixelBox>
      </View>

      <PixelBox palette={palette} contentStyle={styles.netRow}>
        <Text style={[styles.netLabel, { color: palette.textMuted }]}>SELISIH BERSIH</Text>
        <Text
          style={[
            styles.netValue,
            {
              color:
                summary.netCashflow > 0
                  ? palette.income
                  : summary.netCashflow < 0
                    ? palette.expenseText
                    : palette.text,
            },
          ]}
        >
          {formatRupiah(summary.netCashflow, { signed: true })}
        </Text>
      </PixelBox>

      {/* Optional Light RPG Gamification Panel */}
      {settings.gamificationEnabled ? (
        <PixelBox palette={palette} borderColor={palette.gold} contentStyle={styles.rpgCard}>
          <View style={styles.streakHeader}>
            <View style={styles.streakLeft}>
              <View style={[styles.flameBadge, { backgroundColor: palette.inset, borderColor: palette.gold }]}>
                <PixelIcon name="flame" size={18} color={palette.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.streakTitle, { color: palette.gold }]}>
                  STREAK {streak.currentStreak} HARI
                </Text>
                <Text style={[styles.streakSub, { color: palette.textMuted }]}>
                  {streak.currentStreak > 0
                    ? 'Konsisten! Catat 1 transaksi/hari.'
                    : 'Catat hari ini untuk mulai streak baru.'}
                </Text>
              </View>
            </View>
            <View style={[styles.bestBadge, { backgroundColor: palette.inset, borderColor: palette.border }]}>
              <Text style={[styles.bestText, { color: palette.text }]}>BEST {streak.bestStreak}</Text>
            </View>
          </View>

          <View style={[styles.hpSection, { borderTopColor: palette.border }]}>
            <View style={styles.hpTop}>
              <Text style={[styles.hpLabel, { color: palette.text }]}>HP KAS SIKLUS</Text>
              <Text style={[styles.hpStatus, { color: healthColor }]}>{hpStatusText}</Text>
            </View>
            <PixelBar
              palette={palette}
              ratio={healthBar.ratio}
              fillColor={healthColor}
              segments={12}
              height={16}
            />
          </View>
        </PixelBox>
      ) : null}

      {/* Category Breakdown */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>PER KATEGORI</Text>
        <View style={styles.tabPair}>
          <PixelChip
            palette={palette}
            label="Keluar"
            active={breakdownTab === 'expense'}
            activeColor={palette.expense}
            activeTextColor={palette.onExpense}
            onPress={() => setBreakdownTab('expense')}
          />
          <PixelChip
            palette={palette}
            label="Masuk"
            active={breakdownTab === 'income'}
            activeColor={palette.income}
            activeTextColor={palette.onIncome}
            onPress={() => setBreakdownTab('income')}
          />
        </View>
      </View>

      {activeList.length === 0 ? (
        <PixelBox palette={palette} contentStyle={styles.emptyCard}>
          <Text style={[styles.emptyText, { color: palette.textMuted }]}>
            Belum ada data {breakdownTab === 'expense' ? 'pengeluaran' : 'pemasukan'} pada siklus ini.
          </Text>
        </PixelBox>
      ) : (
        <PixelBox palette={palette} contentStyle={styles.catListCard}>
          {activeList.map((item, idx) => {
            const swatchColor = resolveSwatchColor(item.colorHex, palette.mode);
            return (
              <Pressable
                key={item.categoryId}
                onPress={() => handleCategoryPress(item.categoryId, item.name)}
                accessibilityRole="button"
                accessibilityLabel={`Lihat riwayat ${item.name}, ${formatRupiah(item.total)}, ${item.percentage} persen`}
                style={({ pressed }) => [
                  styles.catRow,
                  pressed && { backgroundColor: palette.surfaceAlt },
                  idx < activeList.length - 1 && {
                    borderBottomWidth: 2,
                    borderBottomColor: palette.border,
                  },
                ]}
              >
                <View style={[styles.catRowTop, stackCategoryAmounts && styles.catRowTopStacked]}>
                  <View style={styles.catNameWrap}>
                    <PixelIcon name={item.iconKey} size={16} color={swatchColor} />
                    <Text style={[styles.catName, { color: palette.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </View>
                  <View style={[styles.catAmountWrap, stackCategoryAmounts && styles.catAmountWrapStacked]}>
                    <Text style={[styles.catAmount, { color: palette.text }]}>
                      {formatRupiah(item.total)}
                    </Text>
                    <Text style={[styles.catPct, { color: palette.textMuted }]}>
                      {item.percentage}%
                    </Text>
                    <PixelIcon name="chevron-right" size={14} color={palette.textMuted} />
                  </View>
                </View>
                <PixelBar
                  palette={palette}
                  ratio={item.percentage / 100}
                  fillColor={swatchColor}
                  segments={10}
                  height={10}
                />
              </Pressable>
            );
          })}
        </PixelBox>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 12,
  },
  cycleBar: {
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cycleNavBtn: {
    width: 48,
    height: 48,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    gap: 2,
  },
  cycleLabel: {
    fontFamily: FONTS.pixelBold,
    fontSize: 11.5,
  },
  cycleHint: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
  },
  pairRow: {
    flexDirection: 'row',
    gap: 10,
  },
  pairColumn: {
    flexDirection: 'column',
  },
  statCard: {
    padding: 12,
    gap: 4,
  },
  statLabel: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10.5,
    letterSpacing: 0.4,
  },
  statValue: {
    fontFamily: FONTS.display,
    fontVariant: ['tabular-nums'],
  },
  netRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  netLabel: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
  },
  netValue: {
    fontFamily: FONTS.pixelBold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  rpgCard: {
    padding: 13,
    gap: 12,
  },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  streakLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  flameBadge: {
    width: 38,
    height: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 11.5,
  },
  streakSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: 2,
  },
  bestBadge: {
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  bestText: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
  },
  hpSection: {
    borderTopWidth: 2,
    paddingTop: 10,
    gap: 6,
  },
  hpTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hpLabel: {
    fontFamily: FONTS.pixelBold,
    fontSize: 10,
  },
  hpStatus: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: FONTS.pixelBold,
    fontSize: 11,
  },
  tabPair: {
    flexDirection: 'row',
    gap: 8,
  },
  catListCard: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  catRow: {
    paddingHorizontal: 8,
    paddingVertical: 12,
    gap: 7,
  },
  catRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  catRowTopStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 4,
  },
  catNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  catName: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
  },
  catAmountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  catAmountWrapStacked: {
    justifyContent: 'space-between',
  },
  catAmount: {
    fontFamily: FONTS.pixel,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  catPct: {
    fontFamily: FONTS.pixel,
    fontSize: 10,
    minWidth: 38,
    textAlign: 'right',
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.body,
    fontSize: 13,
    textAlign: 'center',
  },
});
