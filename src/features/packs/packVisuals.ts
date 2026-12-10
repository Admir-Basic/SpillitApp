import { Zap } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import type { PackCard } from '@/api/generated/model';
import type { IconComponent } from '@/components/Icon';
import type { Hue } from '@/theme';
import { onGradient, useTheme } from '@/theme';

/** Pack gradient stops from the backend (raw hex allowed: pack colors are content, CLAUDE.md) or the theme's "hot". */
export function usePackGradient(color: readonly string[] | null | undefined): { stops: readonly string[]; fg: string } {
  const { gradients } = useTheme();
  const valid = (color ?? []).filter((c) => /^#[0-9a-fA-F]{3,8}$/.test(c));
  const stops = valid.length >= 2 ? valid : valid.length === 1 ? [valid[0]!, valid[0]!] : gradients.hot;
  return { stops, fg: onGradient(stops) };
}

export const DEFAULT_PACK_EMOJI = '🎁';

export type PackTag = { key: string; label: string; hue: Hue; tone: 'solid' | 'soft'; icon?: IconComponent };

/** Icon of the quick game everywhere (Voting tab card, pack chip, setup, game screen). */
export const QUICK_ICON = Zap;

/** QUICK packs (PLAN §3.7) are bought once per group and played in the quick game — never as a daily slot. */
export function isQuickPack(pack: Pick<PackCard, 'mode'>): boolean {
  return pack.mode === 'QUICK';
}

/** Chips for a pack card: Quick game / Free / New / Offer / 18+ / Owned / "N left". */
export function usePackTags(): (pack: PackCard) => PackTag[] {
  const { t } = useTranslation();
  return (pack) => {
    const tags: PackTag[] = [];
    if (isQuickPack(pack)) tags.push({ key: 'quick', label: t('quick.title'), hue: 'sun', tone: 'solid', icon: QUICK_ICON });
    if (pack.owned) {
      tags.push({ key: 'owned', label: t('packs.tags.owned'), hue: 'sky', tone: 'solid' });
      if (pack.remaining !== null && pack.remaining > 0) {
        tags.push({ key: 'left', label: t('packs.tags.left', { count: pack.remaining }), hue: 'sky', tone: 'soft' });
      }
    }
    if (pack.priceCoins === 0) tags.push({ key: 'free', label: t('packs.tags.free'), hue: 'accent', tone: 'solid' });
    if (pack.isOffer) tags.push({ key: 'offer', label: t('packs.tags.offer'), hue: 'sun', tone: 'solid' });
    if (pack.isNew) tags.push({ key: 'new', label: t('packs.tags.new'), hue: 'pink', tone: 'solid' });
    if (pack.ageRating === 'AGE_18') tags.push({ key: 'age', label: t('packs.tags.age18'), hue: 'pink', tone: 'soft' });
    if (pack.ageRating === 'AGE_16') tags.push({ key: 'age', label: t('packs.tags.age16'), hue: 'sun', tone: 'soft' });
    return tags;
  };
}

/** Why a pack can't be unlocked right now (null = it can). */
export function usePackLockReason(): (pack: PackCard) => string | null {
  const { t } = useTranslation();
  return (pack) => {
    switch (pack.lock) {
      case 'AGE':
        return t('packs.lock.AGE');
      case 'MEMBERS':
        return t('packs.lock.MEMBERS', { count: pack.minMembers });
      case 'INACTIVE':
        return t('packs.lock.INACTIVE');
      default:
        return null;
    }
  };
}
