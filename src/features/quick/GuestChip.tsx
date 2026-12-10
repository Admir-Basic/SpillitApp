import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Chip } from '@/components/Chip';

/** Small "Guest" tag for players who joined a quick game in the browser (PLAN §3.12). */
export function GuestChip({ centered = false }: { centered?: boolean }) {
  const { t } = useTranslation();
  return <Chip label={t('quick.guests.chip')} hue="sky" tone="soft" style={centered ? styles.centered : undefined} />;
}

const styles = StyleSheet.create({
  centered: {
    alignSelf: 'center',
    paddingHorizontal: 8,
  },
});
