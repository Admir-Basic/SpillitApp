import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { WeeklyAwardEntry } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { IconTile } from '@/components/IconTile';
import { useTheme } from '@/theme';

import { AWARD_VISUALS, awardMemberName } from './awards';

type Props = {
  award: WeeklyAwardEntry;
  /** I won this one → "You" chip. */
  mine?: boolean;
  /** Share image: names only — no profile pictures. */
  namesOnly?: boolean;
};

/** One award: icon tile in the award's hue, its title, the winner and what earned it (pluralized per award). */
export function AwardRow({ award, mine = false, namesOnly = false }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows, hue } = useTheme();
  const visual = AWARD_VISUALS[award.key];
  const h = hue(visual.hue);
  const name = awardMemberName(award.member, t);

  return (
    <View
      accessible
      accessibilityLabel={`${t(`awards.names.${award.key}`)}: ${name}. ${t(`awards.value.${award.key}`, { count: award.value })}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: mine ? h.fill : colors.border,
          borderRadius: radii.card,
          boxShadow: namesOnly ? undefined : mine ? shadows.glow(h.fill) : shadows.card,
        },
      ]}
    >
      <IconTile icon={visual.icon} hue={visual.hue} size={namesOnly ? 44 : 56} />
      <View style={styles.texts}>
        <AppText variant="label" style={{ color: h.text }}>
          {t(`awards.names.${award.key}`)}
        </AppText>
        <View style={styles.member}>
          {namesOnly ? null : <Avatar uri={award.member.avatarUrl} name={name} size={28} ring="surface" />}
          <AppText variant="heading" numberOfLines={1} style={styles.name}>
            {name}
          </AppText>
          {mine && !namesOnly ? <Chip label={t('awards.you')} hue={visual.hue} tone="solid" /> : null}
        </View>
        <AppText variant="caption">{t(`awards.value.${award.key}`, { count: award.value })}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderWidth: 1,
  },
  texts: {
    flex: 1,
    gap: 3,
  },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    flexShrink: 1,
  },
});
