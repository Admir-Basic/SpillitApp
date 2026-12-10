import type { TFunction } from 'i18next';
import { Handshake, Heart, Swords } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { WeeklyPairAward, WeeklyPairAwardKey } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import type { IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { type Hue, useTheme } from '@/theme';

import { awardMemberName } from './awards';

/** Icon + hue per pair award (PLAN §3.19). Keys the app doesn't know yet (newer backend) are skipped. */
export const PAIR_VISUALS: Record<WeeklyPairAwardKey, { icon: IconComponent; hue: Hue }> = {
  duo: { icon: Handshake, hue: 'accent' },
  fan: { icon: Heart, hue: 'pink' },
  rivals: { icon: Swords, hue: 'sun' },
};

/** Only the pair awards this app version can draw; `pairs` may be missing on an older backend. */
export function knownPairs(pairs: WeeklyPairAward[] | undefined): WeeklyPairAward[] {
  return (pairs ?? []).filter((p) => p.key in PAIR_VISUALS);
}

/** "Agreed on 7 of 9 questions" (duo / rivals) or "Ana picked Mia 5 times" (fan). */
export function pairLine(pair: WeeklyPairAward, t: TFunction): string {
  if (pair.key === 'fan') {
    return t('rivals.fanLine', { a: awardMemberName(pair.a, t), b: awardMemberName(pair.b, t), count: pair.matches });
  }
  return t('rivals.agreed', { matches: pair.matches, shared: pair.shared });
}

type Props = {
  pair: WeeklyPairAward;
  /** Share image: names only — no profile pictures. */
  namesOnly?: boolean;
};

/** One pair award: two avatars, the title ("Duo of the week" / "Biggest fan" / "Rivals"), both names, one line. */
export function PairRow({ pair, namesOnly = false }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows, hue } = useTheme();
  const visual = PAIR_VISUALS[pair.key];
  const h = hue(visual.hue);
  const a = awardMemberName(pair.a, t);
  const b = awardMemberName(pair.b, t);
  const title = t(`rivals.names.${pair.key}`);
  const line = pairLine(pair, t);

  return (
    <View
      accessible
      accessibilityLabel={`${title}: ${a} & ${b}. ${line}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.card,
          boxShadow: namesOnly ? undefined : shadows.card,
        },
      ]}
    >
      {namesOnly ? (
        <IconTile icon={visual.icon} hue={visual.hue} size={44} />
      ) : (
        <View style={styles.avatars}>
          <Avatar uri={pair.a.avatarUrl} name={a} size={44} ring="surface" />
          <View style={styles.overlap}>
            <Avatar uri={pair.b.avatarUrl} name={b} size={44} ring="surface" />
          </View>
        </View>
      )}
      <View style={styles.texts}>
        <View style={styles.titleRow}>
          {namesOnly ? null : <IconTile icon={visual.icon} hue={visual.hue} size={22} />}
          <AppText variant="label" style={[styles.shrink, { color: h.text }]}>
            {title}
          </AppText>
        </View>
        <AppText variant="heading" numberOfLines={2}>
          {`${a} & ${b}`}
        </AppText>
        <AppText variant="caption">{line}</AppText>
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
  avatars: {
    flexDirection: 'row',
  },
  overlap: {
    marginLeft: -14,
  },
  texts: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shrink: {
    flexShrink: 1,
  },
});
