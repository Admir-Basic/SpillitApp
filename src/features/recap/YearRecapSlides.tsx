import type { TFunction } from 'i18next';
import { StyleSheet, View } from 'react-native';

import type { GroupYearRecap, RecapWinner, YearRecapQuestion } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { LogoMark } from '@/components/Logo';
import { type Hue, useTheme } from '@/theme';

import { memberName } from './format';
import { Enter, Heading, PersonRow, type RecapSlide, recapSlideStyles, Spotlight, StatTile } from './RecapSlides';

/** "Ana, Mia" / "🍕 Pizza" — winners of a question (anonymous questions never come with voters). */
function winnersText(winners: RecapWinner[], t: TFunction): string {
  return winners
    .map((w) => (w.kind === 'option' ? `${w.emoji ?? ''} ${w.label ?? ''}`.trim() : (w.label ?? t('recap.formerMember'))))
    .filter((s) => s.length > 0)
    .join(', ');
}

/** Month name in the app language ("May" / "maj"). */
export function monthName(month: number, year: number, locale: string): string {
  return new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString(locale, { month: 'long', timeZone: 'UTC' });
}

/** The question in a card on the frame + a big stat pill (closest / most one-sided). */
function QuestionSpot({ q, stat, hue, t }: { q: YearRecapQuestion; stat: string; hue: Hue; t: TFunction }) {
  const { colors, radii, hue: getHue } = useTheme();
  const h = getHue(hue);
  const winners = winnersText(q.winners, t);
  return (
    <View style={styles.questionSpot}>
      <Enter index={1}>
        <View style={[styles.questionCard, { backgroundColor: colors.surface, borderColor: h.fill, borderRadius: radii.card }]}>
          <AppText variant="heading" numberOfLines={5}>
            {q.text}
          </AppText>
          {winners ? (
            <AppText variant="bodyStrong" numberOfLines={2} style={{ color: h.text }}>
              {t('recap.top.winner', { name: winners })}
            </AppText>
          ) : null}
          <AppText variant="caption">{t('yearRecap.votes', { count: q.totalVotes })}</AppText>
        </View>
      </Enter>
      <Enter index={2} zoom>
        <View style={[styles.pill, { backgroundColor: h.fill, borderRadius: radii.pill }]}>
          <AppText variant="heading" center style={{ color: h.on }}>
            {stat}
          </AppText>
        </View>
      </Enter>
    </View>
  );
}

/**
 * Slides of the year in review (PLAN §3.16): intro "<Group> in <year>", the numbers, one slide per non-null stat, outro.
 * Reuses the monthly recap's building blocks so both look the same in the shared stories player.
 */
export function buildYearRecapSlides(
  recap: GroupYearRecap,
  opts: { fg: string; t: TFunction; locale: string },
): RecapSlide[] {
  const { fg, t, locale } = opts;
  const slides: RecapSlide[] = [];
  const title = t('yearRecap.intro.title', { group: recap.groupName, year: recap.year });

  slides.push({
    key: 'intro',
    hue: 'accent',
    label: title,
    content: (
      <View style={styles.center}>
        <Enter index={0}>
          <Chip label={t('yearRecap.intro.eyebrow')} hue="accent" tone="solid" size="md" style={styles.selfCenter} />
        </Enter>
        <Enter index={1}>
          <AppText variant="hero" center numberOfLines={4} style={[styles.groupName, { color: fg }]}>
            {title}
          </AppText>
        </Enter>
        <Enter index={2}>
          <AppText variant="body" center style={{ color: fg }}>
            {t('yearRecap.intro.tagline')}
          </AppText>
        </Enter>
      </View>
    ),
  });

  slides.push({
    key: 'numbers',
    hue: 'pink',
    label: t('yearRecap.numbers.a11y', { questions: recap.questions, votes: recap.totalVotes, messages: recap.messages }),
    content: (
      <View style={styles.block}>
        <Heading fg={fg} eyebrow={t('yearRecap.numbers.eyebrow')} title={t('yearRecap.numbers.title')} />
        <View style={styles.grid}>
          <StatTile index={1} hue="accent" value={String(recap.questions)} label={t('yearRecap.numbers.questions', { count: recap.questions })} />
          <StatTile index={2} hue="pink" value={String(recap.totalVotes)} label={t('recap.numbers.votes', { count: recap.totalVotes })} />
          <StatTile index={3} hue="sky" value={String(recap.messages)} label={t('recap.numbers.messages', { count: recap.messages })} />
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
      label: `${t('yearRecap.mostPicked.title')}: ${memberName(member, t)}, ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('yearRecap.mostPicked.eyebrow')} title={t('yearRecap.mostPicked.title')} />
          <Spotlight fg={fg} hue="pink" member={member} stat={stat} t={t} />
        </View>
      ),
    });
  }

  if (recap.mostActive) {
    const { member, count } = recap.mostActive;
    const stat = t('yearRecap.mostActive.stat', { count });
    slides.push({
      key: 'mostActive',
      hue: 'sky',
      label: `${t('yearRecap.mostActive.title')}: ${memberName(member, t)}, ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('yearRecap.mostActive.eyebrow')} title={t('yearRecap.mostActive.title')} />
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

  if (recap.busiestMonth) {
    const { month, votes } = recap.busiestMonth;
    const name = monthName(month, recap.year, locale);
    const stat = t('yearRecap.busiestMonth.stat', { count: votes });
    slides.push({
      key: 'busiestMonth',
      hue: 'accent',
      label: `${t('yearRecap.busiestMonth.title')}: ${name}, ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('yearRecap.busiestMonth.eyebrow')} title={t('yearRecap.busiestMonth.title')} />
          <View style={styles.spot}>
            <Enter index={1} zoom>
              <AppText variant="hero" center style={[styles.month, { color: fg }]}>
                {name}
              </AppText>
            </Enter>
            <Enter index={2}>
              <StatPill hue="accent" text={stat} />
            </Enter>
          </View>
        </View>
      ),
    });
  }

  if (recap.closestQuestion) {
    const q = recap.closestQuestion;
    const stat = t('yearRecap.closest.stat', { margin: q.marginPct });
    slides.push({
      key: 'closest',
      hue: 'sky',
      label: `${t('yearRecap.closest.title')}: ${q.text}. ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('yearRecap.closest.eyebrow')} title={t('yearRecap.closest.title')} />
          <QuestionSpot q={q} stat={stat} hue="sky" t={t} />
        </View>
      ),
    });
  }

  if (recap.mostOneSided) {
    const q = recap.mostOneSided;
    const stat = t('yearRecap.oneSided.stat', { pct: q.topPct });
    slides.push({
      key: 'oneSided',
      hue: 'pink',
      label: `${t('yearRecap.oneSided.title')}: ${q.text}. ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('yearRecap.oneSided.eyebrow')} title={t('yearRecap.oneSided.title')} />
          <QuestionSpot q={q} stat={stat} hue="pink" t={t} />
        </View>
      ),
    });
  }

  const pair = recap.bestPair;
  const [first, second] = pair?.members ?? [];
  if (pair && first && second) {
    const a = memberName(first, t);
    const b = memberName(second, t);
    const stat = t('rivals.agreed', { matches: pair.matches, shared: pair.shared });
    slides.push({
      key: 'bestPair',
      hue: 'accent',
      label: `${t('yearRecap.bestPair.title')}: ${a} & ${b}, ${stat}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('yearRecap.bestPair.eyebrow')} title={t('yearRecap.bestPair.title')} />
          <View style={styles.spot}>
            <Enter index={1} zoom>
              <View style={styles.pairAvatars}>
                <Avatar uri={first.avatarUrl} name={a} size={112} ring="accent" />
                <View style={styles.pairOverlap}>
                  <Avatar uri={second.avatarUrl} name={b} size={112} ring="pink" />
                </View>
              </View>
            </Enter>
            <Enter index={2}>
              <AppText variant="hero" center numberOfLines={3} style={[styles.pairNames, { color: fg }]}>
                {`${a} & ${b}`}
              </AppText>
            </Enter>
            <Enter index={3}>
              <StatPill hue="accent" text={stat} />
            </Enter>
          </View>
        </View>
      ),
    });
  }

  const photo = recap.photoWinners.slice(0, 3);
  if (photo.length > 0) {
    const hues: Hue[] = ['sun', 'sky', 'pink'];
    slides.push({
      key: 'photo',
      hue: 'sky',
      label: `${t('yearRecap.photo.title')}: ${photo
        .map((p) => `${memberName(p.member, t)}, ${t('yearRecap.photo.stat', { count: p.count })}`)
        .join('; ')}`,
      content: (
        <View style={styles.block}>
          <Heading fg={fg} eyebrow={t('yearRecap.photo.eyebrow')} title={t('yearRecap.photo.title')} />
          <View style={styles.rows}>
            {photo.map((p, i) => (
              <PersonRow
                key={p.member.userId}
                index={i + 1}
                hue={hues[i % hues.length] ?? 'sky'}
                member={p.member}
                stat={t('yearRecap.photo.stat', { count: p.count })}
                t={t}
              />
            ))}
          </View>
        </View>
      ),
    });
  }

  slides.push({
    key: 'outro',
    hue: 'primary',
    label: `${t('yearRecap.outro.title', { year: recap.year + 1 })} ${t('yearRecap.outro.body')}`,
    content: (
      <View style={styles.center}>
        <Enter index={0} zoom>
          <LogoMark size={112} style={styles.selfCenter} />
        </Enter>
        <Enter index={1}>
          <AppText variant="hero" center style={[styles.slideTitle, { color: fg }]}>
            {t('yearRecap.outro.title', { year: recap.year + 1 })}
          </AppText>
        </Enter>
        <Enter index={2}>
          <AppText variant="body" center style={{ color: fg }}>
            {t('yearRecap.outro.body')}
          </AppText>
        </Enter>
      </View>
    ),
  });

  return slides;
}

function StatPill({ hue, text }: { hue: Hue; text: string }) {
  const { radii, hue: getHue } = useTheme();
  const h = getHue(hue);
  return (
    <View style={[styles.pill, { backgroundColor: h.fill, borderRadius: radii.pill }]}>
      <AppText variant="heading" center style={{ color: h.on }}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  ...recapSlideStyles,
  spot: {
    alignItems: 'center',
    gap: 18,
  },
  month: {
    fontSize: 52,
    lineHeight: 58,
    textTransform: 'capitalize',
  },
  pill: {
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  questionSpot: {
    gap: 18,
  },
  questionCard: {
    padding: 16,
    gap: 8,
    borderWidth: 2,
  },
  pairAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pairOverlap: {
    marginLeft: -28,
  },
  pairNames: {
    fontSize: 34,
    lineHeight: 40,
  },
});
