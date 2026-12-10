import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { dateToHhmm, hhmmToDate } from '@/lib/time';
import { useTheme } from '@/theme';

import { PillButton } from './PillButton';
import { Sheet } from './Sheet';

/** Android: native time dialog (imperative API). */
export function openAndroidTimePicker(value: string, onPick: (hhmm: string) => void): void {
  DateTimePickerAndroid.open({
    value: hhmmToDate(value),
    mode: 'time',
    is24Hour: true,
    onValueChange: (_event, date) => onPick(dateToHhmm(date)),
  });
}

type SheetProps = {
  visible: boolean;
  value: string;
  title: string;
  onClose: () => void;
  onConfirm: (hhmm: string) => void;
};

/** iOS: spinner inside a bottom sheet. Remount with a `key` to reset the draft value. */
export function IosTimePickerSheet({ visible, value, title, onClose, onConfirm }: SheetProps) {
  const { t, i18n } = useTranslation();
  const { colors, isDark } = useTheme();
  const [draft, setDraft] = useState(() => hhmmToDate(value));

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.center}>
        <DateTimePicker
          value={draft}
          mode="time"
          display="spinner"
          locale={i18n.language}
          textColor={colors.text}
          themeVariant={isDark ? 'dark' : 'light'}
          onValueChange={(_e, date) => setDraft(date)}
        />
      </View>
      <PillButton
        label={t('common.confirm')}
        onPress={() => {
          onConfirm(dateToHhmm(draft));
          onClose();
        }}
      />
    </Sheet>
  );
}

type Controller = {
  open: () => void;
  /** Render this somewhere in the tree (null on Android). */
  element: ReactNode;
};

/** Cross-platform time picker controller. */
export function useTimePicker(value: string, title: string, onPick: (hhmm: string) => void): Controller {
  const [visible, setVisible] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  if (Platform.OS === 'android') {
    return { open: () => openAndroidTimePicker(value, onPick), element: null };
  }
  return {
    open: () => {
      setOpenCount((c) => c + 1);
      setVisible(true);
    },
    element: (
      <IosTimePickerSheet
        key={openCount}
        visible={visible}
        value={value}
        title={title}
        onClose={() => setVisible(false)}
        onConfirm={onPick}
      />
    ),
  };
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
  },
});
