import { MessageCircle, MessageSquarePlus, Sparkles, Star, Sun } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { TodaySlot } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { EmojiTile } from '@/components/EmojiTile';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { Pulse } from '@/components/Pulse';
import { PressableScale } from '@/components/PressableScale';
import { timeUntil } from '@/lib/time';
import { alpha, linearGradient, onColor, onGradient, type Theme, useTheme } from '@/theme';

type Props = {
  slot: TodaySlot;
  /** Members who can vote (for "5/8 answered"). */
  memberCount: number;
  now: number;
  onPress?: (slot: TodaySlot) => void;
};

/** Same icons as the coins screen: Sun = the daily question, MessageSquarePlus = own question. */
const DAILY_ICON = Sun;
const CUSTOM_ICON = MessageSquarePlus;
const BONUS_ICON = Star;
/** AI-written custom questions (PLAN §3.15) — same Sparkles icon as the "Questions about your crew" entry. */
const AI_ICON = Sparkles;
/** Pack slots show the pack's own emoji (content from the backend). */
const PACK_FALLBACK_EMOJI = '🎁';

function useSlotLabel(slot: TodaySlot, memberCount: number, now: number): string {
  const { t, i18n } = useTranslation();
  const answered = slot.question?.answersCount ?? 0;

  switch (slot.state) {
    case 'READY':
      return t('group.slotState.READY');
    case 'OPEN':
      return t('group.slotState.OPEN', { answered, total: memberCount });
    case 'ANSWERED':
      return t('group.slotState.ANSWERED', { answered, total: memberCount });
    case 'UPCOMING': {
      const left = timeUntil(slot.nextAt, now);
      if (left.hours < 24 || !slot.nextAt) return t('group.slotState.UPCOMING', left);
      // e.g. Friday evening in a workdays-only group → "Next: Monday 09:00".
      const at = new Date(slot.nextAt);
      return t('group.slotState.UPCOMING_DAY', {
        day: at.toLocaleDateString(i18n.language, { weekday: 'long' }),
        time: at.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit', hour12: false }),
      });
    }
    case 'EXHAUSTED':
      return slot.kind === 'DAILY' ? t('group.slotState.DAILY_EXHAUSTED') : t('group.slotState.EXHAUSTED');
    case 'LOCKED':
      return t('group.slotState.LOCKED', { count: slot.membersNeeded ?? 1 });
  }
}

type Look = {
  bg: string;
  image?: string;
  border: string;
  shadow?: string;
  title: string;
  label: string;
  /** Icon tile background. */
  tile: string;
  /** Icon color on `tile` (onColor / onGradient / *Text — contrast-safe). */
  tileFg: string;
};

/**
 * Each state has its own look; every foreground comes from onColor/onGradient or a *Text token:
 * READY = hot violet→pink gradient + glow + pulse · OPEN = violet tint · ANSWERED = sky tint ·
 * UPCOMING / EXHAUSTED / LOCKED = calm surface with a colored icon tile.
 */
function slotLook(slot: TodaySlot, theme: Theme): Look {
  const { colors, gradients, shadows } = theme;
  switch (slot.state) {
    case 'READY': {
      const fg = onGradient(gradients.hot.slice(0, 2));
      return {
        bg: colors.primary,
        image: linearGradient([colors.primaryDeep, colors.primary, colors.pink], 100),
        border: colors.pink,
        shadow: shadows.glow(colors.pink),
        title: fg,
        label: fg,
        tile: alpha(colors.onDark, 0.22),
        tileFg: fg,
      };
    }
    case 'OPEN':
      return {
        bg: colors.primarySoft,
        border: colors.primary,
        shadow: shadows.glow(colors.primary),
        title: colors.text,
        label: colors.primaryText,
        tile: colors.primary,
        tileFg: onColor(colors.primary),
      };
    case 'ANSWERED':
      return {
        bg: colors.skySoft,
        border: colors.sky,
        title: colors.text,
        label: colors.skyText,
        tile: colors.sky,
        tileFg: onColor(colors.sky),
      };
    case 'UPCOMING':
      return {
        bg: colors.surface,
        border: colors.border,
        shadow: shadows.card,
        title: colors.text,
        label: colors.sunText,
        tile: colors.sunSoft,
        tileFg: colors.sunText,
      };
    case 'EXHAUSTED':
    case 'LOCKED':
      return {
        bg: colors.surface,
        border: colors.border,
        shadow: shadows.card,
        title: colors.text,
        label: colors.textMuted,
        tile: colors.surfaceAlt,
        tileFg: colors.textMuted,
      };
  }
}

/** One question slot on the group screen (PLAN.md §3.6). */
export function SlotButton({ slot, memberCount, now, onPress }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors, radii } = theme;
  const label = useSlotLabel(slot, memberCount, now);
  const look = slotLook(slot, theme);

  const isBonus = slot.slotKey.startsWith('BONUS:');
  const author = slot.question?.author?.nickname;
  const title =
    slot.kind === 'DAILY'
      ? isBonus
        ? t('group.bonusQuestion')
        : t('group.questionOfTheDay')
      : slot.kind === 'CUSTOM'
        ? slot.question?.ai
          ? t('aiQuestions.slotTitle')
          : author
          ? t('group.customQuestionFrom', { name: author })
          : t('group.customQuestion')
        : (slot.pack?.name ?? '');
  const customIcon = slot.question?.ai ? AI_ICON : CUSTOM_ICON;
  const icon = isBonus ? BONUS_ICON : slot.kind === 'DAILY' ? DAILY_ICON : slot.kind === 'CUSTOM' ? customIcon : null;
  // Pack colors are content data from the backend; they only tint the pack's emoji tile.
  const packColor = slot.kind === 'PACK' ? slot.pack?.color?.[0] : undefined;
  const ready = slot.state === 'READY';
  const tappable = !!slot.question && slot.state !== 'LOCKED';
  const messages = slot.question?.messagesCount ?? 0;

  return (
    <Pulse active={ready}>
      <PressableScale
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${label}`}
        accessibilityState={{ disabled: !tappable }}
        disabled={!tappable}
        onPress={() => onPress?.(slot)}
        style={[
          styles.card,
          {
            backgroundColor: look.bg,
            backgroundImage: look.image,
            borderRadius: radii.card,
            borderColor: look.border,
            boxShadow: look.shadow,
          },
        ]}
      >
        {icon ? (
          <IconTile icon={icon} size={56} background={look.tile} color={look.tileFg} />
        ) : (
          <EmojiTile
            emoji={slot.pack?.emoji ?? PACK_FALLBACK_EMOJI}
            imageUri={slot.pack?.iconUrl}
            size={56}
            background={packColor && !ready ? packColor : look.tile}
          />
        )}
        <View style={styles.texts}>
          <AppText variant="title" numberOfLines={1} style={[styles.title, { color: look.title }]}>
            {title}
          </AppText>
          <AppText variant="bodyStrong" style={{ color: look.label }}>
            {label}
          </AppText>
        </View>
        {messages > 0 ? (
          <View style={[styles.chat, { backgroundColor: colors.surface, borderRadius: radii.pill }]}>
            <Icon icon={MessageCircle} size={14} color={colors.text} />
            <AppText variant="label" color="text">
              {messages}
            </AppText>
          </View>
        ) : null}
      </PressableScale>
    </Pulse>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderWidth: 2,
  },
  texts: {
    flex: 1,
    gap: 4,
  },
  chat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
  },
});
