import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DatePickerButton } from '../DatePickerButton';
import { PixelBottomSheet } from '../PixelBottomSheet';
import { PixelButton } from '../PixelButton';
import { PixelChip } from '../PixelChip';
import { PixelPalette } from '../../theme/palettes';

interface DateFilterSheetProps {
  visible: boolean;
  palette: PixelPalette;
  initialMode: 'single' | 'range';
  initialStartMs: number;
  initialEndMs: number;
  onClose: () => void;
  onReset: () => void;
  onApply: (mode: 'single' | 'range', startMs: number, endMs: number) => void;
}

export function DateFilterSheet({
  visible,
  palette,
  initialMode,
  initialStartMs,
  initialEndMs,
  onClose,
  onReset,
  onApply,
}: DateFilterSheetProps) {
  const [draftMode, setDraftMode] = useState<'single' | 'range'>(initialMode);
  const [draftStartMs, setDraftStartMs] = useState<number>(initialStartMs);
  const [draftEndMs, setDraftEndMs] = useState<number>(initialEndMs);
  const [prevVisible, setPrevVisible] = useState(visible);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setDraftMode(initialMode);
      setDraftStartMs(initialStartMs);
      setDraftEndMs(initialEndMs);
    }
  }

  const handleApply = () => {
    if (draftMode === 'single') {
      onApply('single', draftStartMs, draftStartMs);
    } else {
      onApply('range', Math.min(draftStartMs, draftEndMs), Math.max(draftStartMs, draftEndMs));
    }
  };

  return (
    <PixelBottomSheet
      visible={visible}
      palette={palette}
      title="FILTER TANGGAL"
      onClose={onClose}
      footer={
        <View style={styles.actions}>
          <PixelButton
            palette={palette}
            label="RESET"
            compact
            onPress={onReset}
            style={{ flex: 1 }}
          />
          <PixelButton
            palette={palette}
            label="TERAPKAN"
            icon="check"
            compact
            backgroundColor={palette.gold}
            borderColor={palette.borderStrong}
            textColor={palette.textOnAccent}
            onPress={handleApply}
            style={{ flex: 1.5 }}
          />
        </View>
      }
    >
      <View style={styles.modeRow}>
        <PixelChip
          palette={palette}
          label="1 Tanggal"
          active={draftMode === 'single'}
          onPress={() => setDraftMode('single')}
        />
        <PixelChip
          palette={palette}
          label="Rentang Tanggal"
          active={draftMode === 'range'}
          onPress={() => setDraftMode('range')}
        />
      </View>

      <DatePickerButton
        palette={palette}
        label={draftMode === 'single' ? 'PILIH TANGGAL' : 'DARI TANGGAL'}
        valueMs={draftStartMs}
        onChangeMs={setDraftStartMs}
      />

      {draftMode === 'range' ? (
        <DatePickerButton
          palette={palette}
          label="SAMPAI TANGGAL"
          valueMs={draftEndMs}
          onChangeMs={setDraftEndMs}
        />
      ) : null}
    </PixelBottomSheet>
  );
}

const styles = StyleSheet.create({
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
});
