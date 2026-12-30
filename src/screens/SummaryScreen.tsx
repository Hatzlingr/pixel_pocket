import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PixelBar } from '../components/PixelBar';
import { PixelBox } from '../components/PixelBox';
import { PixelChip } from '../components/PixelChip';
import { getCycleRange, summarizeCycle } from '../domain/cycle';
import { formatCycleLabel, getLocalDayKey } from '../domain/dateFormat';
import { formatRupiah } from '../domain/format';
import { calculateCycleHealthBar, calculateLoggingStreak } from '../domain/streak';
import { useAppStore } from '../state/AppStore';
import { PixelIcon } from '../theme/icons';
import { FONTS } from '../theme/typography';

interface SummaryScreenProps {
  onJumpToHistory: () => void;
  onOpenSettings: () => void;
}

export function SummaryScreen({ onJumpToHistory, onOpenSettings }: SummaryScreenProps) {
  const { palette, snapshot, setDrilldown } = useAppStore();
  const { settings, transactions, categories } = snapshot;

  const [monthOffset, setMonthOffset] = useState(0);
  const [breakdownTab, setBreakdownTab] = useState<'expense' | 'income'>('expense');
  const [todayKey, setTodayKey] = useState(() => getLocalDayKey(Date.now()));

  useEffect(() => {
    setTodayKey(getLocalDayKey(Date.now()));
  }, [snapshot]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setTodayKey(getLocalDayKey(Date.now()));
      }
    });
    return () => sub.remove();
  }, []);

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

  const streak = useMemo(
    () => calculateLoggingStreak(transactions, now),
    [transactions, now],
  );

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
          ? palette.expense
          : palette.textMuted;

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
          style={[styles.cycleNavBtn, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
        >
          <PixelIcon name="chevron-left" size={18} color={palette.text} />
        </Pressable>

        <Pressable
          onPress={monthOffset !== 0 ? () => setMonthOffset(0) : onOpenSettings}
          accessibilityRole="button"
          style={styles.cycleCenter}
        >
          <Text style={[styles.cycleLabel, { color: palette.gold }]} numberOfLines={1}>
            {cycleLabel}
          </Text>
          <Text style={[styles.cycleHint, { color: palette.textMuted }]}>
            {monthOffset !== 0
              ? 'Tap untuk kembali ke siklus saat ini'
              : `Siklus mulai tgl ${settings.cycleStartDay} · Tap ubah`}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setMonthOffset((prev) => prev + 1)}
          accessibilityRole="button"
          accessibilityLabel="Siklus berikutnya"
          style={[styles.cycleNavBtn, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
        >
          <PixelIcon name="chevron-right" size={18} color={palette.text} />
        </Pressable>
      </PixelBox>

      {/* Core Cashflow Summary */}
      <View style={styles.pairRow}>
        <PixelBox palette={palette} borderColor={palette.income} style={{ flex: 1 }} contentStyle={styles.statCard}>
          <Text style={[styles.statLabel, { color: palette.textMuted }]}>PEMASUKAN</Text>
          <Text style={[styles.statValue, { color: palette.income }]} numberOfLines={1} adjustsFontSizeToFit>
            +{formatRupiah(summary.totalIncome)}
          </Text>
        </PixelBox>

        <PixelBox palette={palette} borderColor={palette.expense} style={{ flex: 1 }} contentStyle={styles.statCard}>
          <Text style={[styles.statLabel, { color: palette.textMuted }]}>PENGELUARAN</Text>
          <Text style={[styles.statValue, { color: palette.expense }]} numberOfLines={1} adjustsFontSizeToFit>
            -{formatRupiah(summary.totalExpense)}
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
                    ? palette.expense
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
              <View>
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
              <Text style={[styles.hpStatus, { color: healthColor }]}>
                {healthBar.status === 'neutral'
                  ? 'BELUM ADA PEMASUKAN'
                  : `${healthBar.percent}% TERSISA`}
              </Text>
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
            onPress={() => setBreakdownTab('expense')}
          />
          <PixelChip
            palette={palette}
            label="Masuk"
            active={breakdownTab === 'income'}
            activeColor={palette.income}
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
          {activeList.map((item, idx) => (
            <Pressable
              key={item.categoryId}
              onPress={() => handleCategoryPress(item.categoryId, item.name)}
              style={[
                styles.catRow,
                idx < activeList.length - 1 && { borderBottomWidth: 2, borderBottomColor: palette.border },
              ]}
            >
              <View style={styles.catRowTop}>
                <View style={styles.catNameWrap}>
                  <PixelIcon name={item.iconKey} size={16} color={item.colorHex} />
                  <Text style={[styles.catName, { color: palette.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                </View>
                <View style={styles.catAmountWrap}>
                  <Text style={[styles.catAmount, { color: palette.text }]}>
                    {formatRupiah(item.total)}
                  </Text>
                  <Text style={[styles.catPct, { color: palette.textMuted }]}>
                    {item.percentage}%
                  </Text>
                </View>
              </View>
              <PixelBar
                palette={palette}
                ratio={item.percentage / 100}
                fillColor={item.colorHex}
                segments={10}
                height={10}
              />
            </Pressable>
          ))}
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
    width: 44,
    height: 44,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  cycleLabel: {
    fontFamily: FONTS.pixelBold,
    fontSize: 11.5,
  },
  cycleHint: {
    fontFamily: FONTS.body,
    fontSize: 11,
  },
  pairRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    padding: 12,
    gap: 4,
  },
  statLabel: {
    fontFamily: FONTS.pixel,
    fontSize: 9,
  },
  statValue: {
    fontFamily: FONTS.display,
    fontSize: 28,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
  },
  netRow: {
    paddingHorizontal: 14,
    paddingVertical: 11,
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
    width: 36,
    height: 36,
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
    fontSize: 11.5,
    marginTop: 2,
  },
  bestBadge: {
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  bestText: {
    fontFamily: FONTS.pixel,
    fontSize: 9.5,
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
    gap: 6,
  },
  catListCard: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  catRow: {
    paddingVertical: 11,
    gap: 7,
  },
  catRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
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
    alignItems: 'baseline',
    gap: 6,
  },
  catAmount: {
    fontFamily: FONTS.pixel,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  catPct: {
    fontFamily: FONTS.pixel,
    fontSize: 9.5,
    minWidth: 36,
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
