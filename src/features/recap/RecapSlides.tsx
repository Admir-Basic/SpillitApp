import type { TFunction } from 'i18next';
import { MessageCircle, ThumbsUp } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion, ZoomIn } from 'react-native-reanimated';

import type { GroupRecap, RecapMember, RecapTopQuestion } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';
import { type Hue, useTheme } from '@/theme';

import { formatDuration, memberName } from './format';

export type RecapSlide = {
  key: string;
  /** Accent of the slide (stat tiles, avatar ring, decorative blobs). */
  hue: Hue;
  /** Screen-reader summary of the slide. */
  label: string;
  content: ReactNode;
};

/** Staggered entrance; nothing moves with reduced motion. */
export function Enter({ index, children, zoom = false }: { index: number; children: ReactNode; zoom?: boolean }) {
  const reduced = useReducedMotion();
  const entering = reduced
    ? undefined
    : zoom
      ? ZoomIn.delay(120 + index * 140).springify().damping(13)
      : FadeInDown.delay(120 + index * 140).springify().damping(16);
  return <Animated.View entering={entering}>{children}</Animated.View>;
}

/** Eyebrow + big title shared by the person slides. */
export function Heading({ fg, eyebrow, title }: { fg: string; eyebrow: string; title?: string }) {
  return (
    <Enter index={0}>
      <AppText variant="label" style={[styles.eyebrow, { color: fg }]}>
        {eyebrow}
      </AppText>
      {title ? (
        <AppText variant="hero" style={[styles.slideTitle, { color: fg }]}>
          {title}
        </AppText>
      ) : null}
    </Enter>
  );
}

/** One person in the spotlight: big avatar with a hue ring, name, and a stat pill. */
export function Spotlight({ fg, hue, member, stat, t }: { fg: string; hue: Hue; member: RecapMember; stat: string; t: TFunction }) {
  const { hue: getHue, radii, shadows } = useTheme();
  const h = getHue(hue);
  const name = memberName(member, t);
  return (
    <View style={styles.spotlight}>
      <Enter index={1} zoom>
        <View style={[styles.avatarHalo, { borderColor: h.fill, borderRadius: radii.pill, boxShadow: shadows.glow(h.fill) }]}>
          <Avatar uri={member.avatarUrl} name={name} size={148} ring={hue} />
        </View>
      </Enter>
      <Enter index={2}>
        <AppText variant="hero" center numberOfLines={2} style={[styles.name, { color: fg }]}>
          {name}
        </AppText>
      </Enter>
      <Enter index={3}>
        <View style={[styles.statPill, { backgroundColor: h.fill, borderRadius: radii.pill }]}>
          <AppText variant="heading" style={{ color: h.on }}>
            {stat}
          </AppText>
        </View>
      </Enter>
    </View>
  );
}

export function StatTile({ value, label, hue, index }: { value: string; label: string; hue: Hue; index: number }) {
  const { hue: getHue, radii } = useTheme();
  const h = getHue(hue);
  return (
    <View style={styles.tileCell}>
      <Enter index={index}>
        <View style={[styles.tile, { backgroundColor: h.fill, borderRadius: radii.card }]}>
          <AppText variant="hero" style={[styles.tileValue, { color: h.on }]}>
            {value}
          </AppText>
          <AppText variant="bodyStrong" style={{ color: h.on }}>
            {label}
          </AppText>
        </View>
      </Enter>
    </View>
  );
}

export function PersonRow({ member, stat, hue, index, t }: { member: RecapMember; stat: string; hue: Hue; index: number; t: TFunction }) {
  const { colors, radii, hue: getHue } = useTheme();
  const h = getHue(hue);
  const name = memberName(member, t);
  return (
    <Enter index={index}>
      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: h.fill, borderRadius: radii.card }]}>
        <Avatar uri={member.avatarUrl} name={name} size={56} ring={hue} />
        <View style={styles.flex}>
          <AppText variant="heading" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="bodyStrong" style={{ color: h.text }}>
            {stat}
          </AppText>
        </View>
      </View>
    </Enter>
  );
}

const RANK_HUES: Hue[] = ['accent', 'pink', 'sky'];

function TopQuestionRow({ q, rank, t }: { q: RecapTopQuestion; rank: number; t: TFunction }) {
  const { colors, radii, hue: getHue } = useTheme();
  const h = getHue(RANK_HUES[rank % RANK_HUES.length] ?? 'accent');
  const winners = q.winners
    .map((w) => (w.kind === 'option' ? `${w.emoji ?? ''} ${w.label ?? ''}`.trim() : (w.label ?? t('recap.formerMember'))))
    .join(', ');
  return (
    <Enter index={rank + 1}>
      <View style={[styles.questionRow, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.card }]}>
        <View style={[styles.rank, { backgroundColor: h.fill, borderRadius: radii.pill }]}>
          <AppText variant="heading" style={{ color: h.on }}>
            {rank + 1}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={3}>
            {q.text}
          </AppText>
          {q.isAnonymous ? (
            <Chip label={t('question.tags.anonymous')} hue="sky" tone="soft" />
          ) : winners ? (
            <AppText variant="caption" color="text" numberOfLines={1}>
              {t('recap.top.winner', { name: winners })}
            </AppText>
          ) : null}
          <View style={styles.meta}>
            <Icon icon={ThumbsUp} size={14} color={colors.textMuted} />
            <AppText variant="caption">{q.rating > 0 ? `+${q.rating}` : String(q.rating)}</AppText>
            <Icon icon={MessageCircle} size={14} color={colors.textMuted} />
            <AppText variant="caption">{q.messagesCount}</AppText>
          </View>
        </View>
      </View>
    </Enter>
  );
}

/**
 * Slides of a recap (PLAN §3.4), in order. Slides whose stat is null are skipped. Only aggregate / non-anonymous data
 * ever comes from the API (anonymous questions never feed person stats, their winners are never returned).
 */
export function buildRecapSlides(recap: GroupRecap, opts: { fg: string; period: string; t: TFunction }): RecapSlide[] {
  const { fg, period, t } = opts;
  const slides: RecapSlide[] = [];

  slides.push({
    key: 'intro',
    hue: 'accent',
    label: t('recap.intro.a11y', { group: recap.groupName, period }),
    content: (
      <View style={styles.center}>
        <Enter index={0}>
          <Chip label={t('recap.intro.eyebrow')} hue="accent" tone="solid" size="md" style={styles.selfCenter} />
        </Enter>
        <Enter index={1}>
          <AppText variant="hero" center numberOfLines={3} style={[styles.groupName, { color: fg }]}>
            {recap.groupName}
          </AppText>
        </Enter>
        <Enter index={2}>
          <AppText variant="heading" center style={{ color: fg }}>
            {period}
          </AppText>
        </Enter>
        <Enter index={3}>
          <AppText variant="body" center style={{ color: fg }}>
            {t('recap.intro.tagline')}
          </AppText>
        </Enter>
      </View>
    ),
  });

  slides.push({
    key: 'numbers',
    hue: 'pink',
    label: t('recap.numbers.a11y', {
      questions: recap.questionsAnswered,
      votes: recap.totalVotes,
      messages: recap.messages,
      pct: recap.participationPct,
    }),
    content: (
      <View style={styles.block}>
        <Heading fg={fg} eyebrow={t('recap.numbers.eyebrow')} title={t('recap.numbers.title')} />
        <View style={styles.grid}>
          <StatTile index={1} hue="accent" value={String(recap.questionsAnswered)} label={t('recap.numbers.questions', { count: recap.questionsAnswered })} />
          <StatTile index={2} hue="pink" value={String(recap.totalVotes)} label={t('recap.numbers.votes', { count: recap.totalVotes })} />
          <StatTile index={3} hue="sky" value={String(recap.messages)} label={t('recap.numbers.messages', { count: recap.messages })} />
          <StatTile index={4} hue="sun" value={`${recap.participationPct}%`} label={t('recap.numbers.participation')} />
        </View>
      </View>
    ),
  });

  if (recap.mostPicked) {
    const { member, count } = recap.mostPicked;
    const stat = t('recap.mostPicked.stat', { count });
    slides.push({
      key: 'mostPicked',
      hue: 'pink',
      label: `${t('recap.mostPicked.title')}: ${memberName(member, t)}, ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('recap.mostPicked.eyebrow')} title={t('recap.mostPicked.title')} />
          <Spotlight fg={fg} hue="pink" member={member} stat={stat} t={t} />
        </View>
      ),
    });
  }

  if (recap.mostWins) {
    const { member, count } = recap.mostWins;
    const stat = t('recap.mostWins.stat', { count });
    slides.push({
      key: 'mostWins',
      hue: 'sun',
      label: `${t('recap.mostWins.title')}: ${memberName(member, t)}, ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('recap.mostWins.eyebrow')} title={t('recap.mostWins.title')} />
          <Spotlight fg={fg} hue="sun" member={member} stat={stat} t={t} />
        </View>
      ),
    });
  }

  if (recap.fastestVoter) {
    const { member, medianSeconds } = recap.fastestVoter;
    const stat = t('recap.fastest.stat', { time: formatDuration(medianSeconds, t) });
    slides.push({
      key: 'fastest',
      hue: 'sky',
      label: `${t('recap.fastest.title')}: ${memberName(member, t)}, ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('recap.fastest.eyebrow')} title={t('recap.fastest.title')} />
          <Spotlight fg={fg} hue="sky" member={member} stat={stat} t={t} />
        </View>
      ),
    });
  }

  if (recap.longestStreak) {
    const { member, days } = recap.longestStreak;
    const stat = t('recap.streak.stat', { count: days });
    slides.push({
      key: 'streak',
      hue: 'sun',
      label: `${t('recap.streak.title')}: ${memberName(member, t)}, ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('recap.streak.eyebrow')} title={t('recap.streak.title')} />
          <Spotlight fg={fg} hue="sun" member={member} stat={stat} t={t} />
        </View>
      ),
    });
  }

  if (recap.chattiest || recap.mostReactions) {
    const parts: string[] = [];
    if (recap.chattiest) parts.push(`${t('recap.chat.chattiest')}: ${memberName(recap.chattiest.member, t)}`);
    if (recap.mostReactions) parts.push(`${t('recap.chat.reactions')}: ${memberName(recap.mostReactions.member, t)}`);
    slides.push({
      key: 'chat',
      hue: 'sky',
      label: parts.join(', '),
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('recap.chat.eyebrow')} title={t('recap.chat.title')} />
          <View style={styles.rows}>
            {recap.chattiest ? (
              <>
                <Enter index={1}>
                  <AppText variant="label" style={[styles.eyebrow, { color: fg }]}>
                    {t('recap.chat.chattiest')}
                  </AppText>
                </Enter>
                <PersonRow index={2} hue="sky" member={recap.chattiest.member} stat={t('recap.chat.messages', { count: recap.chattiest.count })} t={t} />
              </>
            ) : null}
            {recap.mostReactions ? (
              <>
                <Enter index={3}>
                  <AppText variant="label" style={[styles.eyebrow, { color: fg }]}>
                    {t('recap.chat.reactions')}
                  </AppText>
                </Enter>
                <PersonRow index={4} hue="pink" member={recap.mostReactions.member} stat={t('recap.chat.reactionsCount', { count: recap.mostReactions.count })} t={t} />
              </>
            ) : null}
          </View>
        </View>
      ),
    });
  }

  if (recap.topQuestions.length > 0) {
    slides.push({
      key: 'top',
      hue: 'accent',
      label: `${t('recap.top.title')}: ${recap.topQuestions.map((q) => q.text).join('; ')}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('recap.top.eyebrow')} title={t('recap.top.title')} />
          <View style={styles.rows}>
            {recap.topQuestions.map((q, i) => (
              <TopQuestionRow key={q.questionId} q={q} rank={i} t={t} />
            ))}
          </View>
        </View>
      ),
    });
  }

  slides.push({
    key: 'outro',
    hue: 'primary',
    label: `${t('recap.outro.title')} ${t('recap.outro.body')}`,
    content: (
      <View style={styles.center}>
        <Enter index={0} zoom>
          <LogoMark size={112} style={styles.selfCenter} />
        </Enter>
        <Enter index={1}>
          <AppText variant="hero" center style={[styles.slideTitle, { color: fg }]}>
            {t('recap.outro.title')}
          </AppText>
        </Enter>
        <Enter index={2}>
          <AppText variant="body" center style={{ color: fg }}>
            {t('recap.outro.body')}
          </AppText>
        </Enter>
      </View>
    ),
  });

  return slides;
}

export const recapSlideStyles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    gap: 18,
  },
  block: {
    flex: 1,
    justifyContent: 'center',
    gap: 24,
  },
  selfCenter: {
    alignSelf: 'center',
  },
  eyebrow: {
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  slideTitle: {
    fontSize: 38,
    lineHeight: 44,
  },
  groupName: {
    fontSize: 46,
    lineHeight: 52,
  },
  spotlight: {
    alignItems: 'center',
    gap: 18,
  },
  avatarHalo: {
    padding: 6,
    borderWidth: 3,
  },
  name: {
    fontSize: 40,
    lineHeight: 46,
  },
  statPill: {
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  tileCell: {
    width: '50%',
    padding: 6,
  },
  tile: {
    padding: 16,
    minHeight: 132,
    justifyContent: 'flex-end',
    gap: 2,
  },
  tileValue: {
    fontSize: 44,
    lineHeight: 50,
    fontVariant: ['tabular-nums'],
  },
  rows: {
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderWidth: 2,
  },
  questionRow: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  rank: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  flex: {
    flex: 1,
    gap: 4,
  },
});

const styles = recapSlideStyles;
