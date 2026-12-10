import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { PackCard } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { useFormatCoins } from '@/features/coins/format';
import { linearGradient, useTheme } from '@/theme';

import { DEFAULT_PACK_EMOJI, usePackGradient, usePackLockReason, usePackTags } from './packVisuals';
import { PackGlyph } from './PackGlyph';

type Props = {
  pack: PackCard;
  onPress: () => void;
};

/** Catalog card (PLAN.md §4.6): gradient tile + emoji, name, 2-line subtitle, chips, price or lock reason. */
export function PackCardView({ pack, onPress }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows, fonts } = useTheme();
  const format = useFormatCoins();
  const { stops } = usePackGradient(pack.color);
  const tags = usePackTags()(pack);
  const lockReason = usePackLockReason()(pack);
  const locked = lockReason !== null;
  const highlight = pack.isOffer || pack.isNew;

  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={[pack.name, pack.subtitle, ...tags.map((tag) => tag.label), lockReason]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: locked ? colors.border : highlight ? colors.primary : colors.border,
          borderStyle: locked ? 'dashed' : 'solid',
          borderRadius: radii.card,
          boxShadow: highlight && !locked ? shadows.glow(colors.primary) : shadows.card,
        },
      ]}
    >
      <View style={[styles.tile, { backgroundImage: linearGradient(stops), backgroundColor: stops[0], borderRadius: radii.input }]}>
        <PackGlyph emoji={pack.emoji ?? DEFAULT_PACK_EMOJI} iconUrl={pack.iconUrl} size={48} emojiStyle={styles.emoji} />
        {locked ? (
          <View style={[styles.lockBadge, { backgroundColor: colors.surface, borderRadius: radii.pill }]}>
            <Icon icon={Lock} size={14} color={colors.textMuted} strokeWidth={2.6} />
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <AppText variant="heading" numberOfLines={1}>
          {pack.name}
        </AppText>
        {pack.subtitle ? (
          <AppText variant="caption" numberOfLines={2}>
            {pack.subtitle}
          </AppText>
        ) : null}
        {tags.length > 0 ? (
          <View style={styles.tags}>
            {tags.map((tag) => (
              <Chip key={tag.key} label={tag.label} hue={tag.hue} tone={tag.tone} icon={tag.icon} />
            ))}
          </View>
        ) : null}
        {locked ? (
          <AppText variant="label" color="textMuted" numberOfLines={2}>
            {lockReason}
          </AppText>
        ) : !pack.owned || pack.remaining === 0 ? (
          <AppText style={{ color: colors.sunText, fontFamily: fonts.displayBold }}>
            {pack.priceCoins === 0 ? t('packs.priceFree') : t('packs.priceCoins', { amount: format(pack.priceCoins) })}
          </AppText>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: 14,
    padding: 14,
    borderWidth: 2,
    alignItems: 'center',
  },
  tile: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 36,
    lineHeight: 44,
  },
  lockBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 4,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
});
