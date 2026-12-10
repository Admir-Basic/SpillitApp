import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useListWeeklyAwards } from '@/api/generated/endpoints/awards/awards';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { Section } from '@/features/info/Section';
import { formatPeriod } from '@/features/recap/format';
import { useNow } from '@/lib/time';
import { useTheme } from '@/theme';

import { isAwardsFresh, openAwards, useAwardsEnabled } from './awards';

/** Info tab: the group's weekly awards, newest first (PLAN §3.10). Hidden when the feature is off. */
export function AwardsSection({ group }: { group: GroupDetail }) {
  const { t, i18n } = useTranslation();
  const { colors, radii } = useTheme();
  const enabled = useAwardsEnabled();
  const now = useNow(60_000);
  const awards = useListWeeklyAwards(group.id, { query: { enabled } });
  const items = awards.data?.items ?? [];

  if (!enabled) return null;

  return (
    <Section title={t('awards.section.title')} hue="sun">
      {awards.isPending ? null : awards.isError && items.length === 0 ? (
        <View style={styles.error}>
          <AppText variant="caption">{t('awards.section.error')}</AppText>
          <PillButton size="sm" variant="ghost" label={t('common.retry')} onPress={() => void awards.refetch()} />
        </View>
      ) : items.length === 0 ? (
        <AppText variant="caption">{t('awards.section.empty')}</AppText>
      ) : (
        <View style={styles.list}>
          {items.map((a) => {
            const week = formatPeriod(a.weekStart, a.weekEnd, i18n.language);
            return (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityLabel={t('awards.section.open', { period: week })}
                onPress={() => openAwards(group.id, a.id)}
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: pressed ? colors.surfaceAlt : colors.bg,
                    borderColor: colors.border,
                    borderRadius: radii.input,
                  },
                ]}
              >
                <AppText variant="bodyStrong" style={styles.flex}>
                  {week}
                </AppText>
                {isAwardsFresh(a.createdAt, now) ? <Chip label={t('awards.section.new')} hue="sun" tone="solid" /> : null}
                <Icon icon={ChevronRight} size={20} color={colors.textMuted} />
              </Pressable>
            );
          })}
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
