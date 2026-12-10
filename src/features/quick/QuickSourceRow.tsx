import { Ban, ChevronRight, CircleCheck, Circle } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { QuickSource } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { useFormatCoins } from '@/features/coins/format';
import { DEFAULT_PACK_EMOJI, usePackGradient, usePackLockReason } from '@/features/packs/packVisuals';
import { PackGlyph } from '@/features/packs/PackGlyph';
import { linearGradient, useTheme } from '@/theme';

type Props = {
  source: QuickSource;
  selected: boolean;
  /** Playable → select it; otherwise → pack detail (unlock / see why it's locked). */
  onPress: () => void;
  /**
   * Hot seat mode (PLAN §3.8): minimum number of hot-seat questions (`overview.hotSeatMinQuestions`). The row then
   * shows "N hot-seat questions"; a source with fewer is greyed out with the reason and can't be picked.
   */
  hotSeatMin?: number;
};

/**
 * One pack to play in the setup screen: playable sources are a radio list ("12 new of 70"); QUICK packs the group
 * doesn't own yet show their price (Free / 300 🪙) and open the pack detail to unlock; locked ones say why.
 */
export function QuickSourceRow({ source, selected, onPress, hotSeatMin }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows, fonts } = useTheme();
  const format = useFormatCoins();
  const { pack } = source;
  const { stops } = usePackGradient(pack.color);
  const lockReason = usePackLockReason()(pack);

  const hotSeat = hotSeatMin !== undefined;
  const hotCount = source.hotSeatCount ?? 0;
  /** Hot seat only: this source can't supply a round, whether the group owns it or not. */
  const tooFew = hotSeat && hotCount < hotSeatMin;
  const selectable = source.playable && !tooFew;
  const lockedDetail = lockReason ?? (source.totalCount === 0 && pack.owned ? t('quick.setup.noQuestions') : null);
  const classicDetail = source.playable
    ? source.unplayedCount > 0
      ? t('quick.setup.unplayed', { count: source.unplayedCount, total: source.totalCount })
      : t('quick.setup.allPlayed', { total: source.totalCount })
    : lockedDetail;
  const detail = !hotSeat
    ? classicDetail
    : tooFew
      ? t('quick.hotSeat.tooFew', { count: hotSeatMin })
      : source.playable
        ? t('quick.hotSeat.questions', { count: hotCount })
        : (lockedDetail ?? t('quick.hotSeat.questions', { count: hotCount }));
  const price = !source.playable && !pack.owned && !lockReason && !tooFew;
  const priceLabel = pack.priceCoins === 0 ? t('packs.priceFree') : t('packs.priceCoins', { amount: format(pack.priceCoins) });

  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole={selectable ? 'radio' : 'button'}
      accessibilityState={{
        selected: selectable ? selected : undefined,
        checked: selectable ? selected : undefined,
        disabled: tooFew,
      }}
      disabled={tooFew}
      accessibilityLabel={[pack.name, detail, price ? priceLabel : null, price ? t('quick.setup.unlockHint') : null]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={[
        styles.row,
        {
          backgroundColor: selected ? colors.primarySoft : tooFew ? colors.surfaceAlt : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          borderStyle: selectable ? 'solid' : 'dashed',
          borderRadius: radii.card,
          boxShadow: selected ? shadows.glow(colors.primary) : tooFew ? undefined : shadows.card,
        },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: stops[0], backgroundImage: linearGradient(stops), borderRadius: radii.input }]}>
        <PackGlyph emoji={pack.emoji ?? DEFAULT_PACK_EMOJI} iconUrl={pack.iconUrl} size={34} emojiStyle={styles.emoji} />
      </View>
      <View style={styles.body}>
        <AppText variant="bodyStrong" color={tooFew ? 'textMuted' : 'text'} numberOfLines={1}>
          {pack.name}
        </AppText>
        {detail ? (
          <AppText variant="caption" numberOfLines={2}>
            {detail}
          </AppText>
        ) : null}
        {price ? (
          <View style={styles.priceRow}>
            <AppText style={{ color: colors.sunText, fontFamily: fonts.displayBold }}>{priceLabel}</AppText>
            <Chip label={t('quick.setup.unlock')} hue="sun" tone="soft" />
          </View>
        ) : null}
      </View>
      {tooFew ? (
        <Icon icon={Ban} size={22} color={colors.textMuted} />
      ) : source.playable ? (
        <Icon icon={selected ? CircleCheck : Circle} size={26} color={selected ? colors.highlight : colors.textMuted} />
      ) : (
        <Icon icon={ChevronRight} size={22} color={colors.textMuted} />
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 2,
  },
  tile: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 28,
    lineHeight: 34,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
});
