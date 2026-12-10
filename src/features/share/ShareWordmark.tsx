import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { LogoMark } from '@/components/Logo';

type Props = {
  /** Text color — must be contrast-safe on what the wordmark sits on (onGradient / `highlight`). */
  color: string;
  size?: number;
};

/** Small logo + "Spillit" that every shared image carries (recap slides, result cards). */
export function ShareWordmark({ color, size = 26 }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.row} accessible accessibilityLabel={t('common.appName')}>
      <LogoMark size={size} />
      <AppText variant="heading" style={{ color, fontSize: size * 0.72, lineHeight: size }}>
        {t('common.appName')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
