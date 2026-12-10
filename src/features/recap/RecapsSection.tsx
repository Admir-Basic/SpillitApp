import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useListGroupRecaps } from '@/api/generated/endpoints/recaps/recaps';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { Section } from '@/features/info/Section';
import { useNow } from '@/lib/time';
import { useTheme } from '@/theme';

import { formatPeriod, isRecapFresh } from './format';
import { openRecap } from './RecapCard';

/** Info tab: every monthly recap of the group, newest first (PLAN §3.4, §4.7). */
export function RecapsSection({ group }: { group: GroupDetail }) {
  const { t, i18n } = useTranslation();
  const { colors, radii } = useTheme();
  const now = useNow(60_000);
  const recaps = useListGroupRecaps(group.id);
  const items = recaps.data?.items ?? [];

  return (
    <Section title={t('recap.section.title')} hue="pink">
      {recaps.isPending ? null : recaps.isError ? (
        <View style={styles.error}>
          <AppText variant="caption">{t('recap.section.error')}</AppText>
          <PillButton size="sm" variant="ghost" label={t('common.retry')} onPress={() => void recaps.refetch()} />
        </View>
      ) : items.length === 0 ? (
        <AppText variant="caption">{t('recap.section.empty')}</AppText>
      ) : (
        <View style={styles.list}>
          {items.map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              accessibilityLabel={t('recap.section.open', { period: formatPeriod(r.periodStart, r.periodEnd, i18n.language) })}
              onPress={() => openRecap(group.id, r.id)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: pressed ? colors.surfaceAlt : colors.bg, borderColor: colors.border, borderRadius: radii.input },
              ]}
            >
              <AppText variant="bodyStrong" style={styles.flex}>
                {formatPeriod(r.periodStart, r.periodEnd, i18n.language)}
              </AppText>
              {isRecapFresh(r.periodEnd, now) ? <Chip label={t('recap.section.new')} hue="pink" tone="solid" /> : null}
              <Icon icon={ChevronRight} size={20} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  flex: {
    flex: 1,
  },
  error: {
    gap: 10,
    alignItems: 'flex-start',
  },
});
