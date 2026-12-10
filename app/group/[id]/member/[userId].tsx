import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  Camera,
  CheckCheck,
  ChevronRight,
  Crown,
  Flame,
  Medal,
  Share2,
  Target,
  ThumbsUp,
  Trophy,
} from 'lucide-react-native';
import { type RefObject, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useGetMemberCard } from '@/api/generated/endpoints/awards/awards';
import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import type { MemberCard } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon, type IconComponent } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { knownTitles, TITLE_VISUALS } from '@/features/memberCard/memberCard';
import { ShareWordmark } from '@/features/share/ShareWordmark';
import { type ShareTarget, useShareImage } from '@/features/share/shareImage';
import { formatDay } from '@/lib/time';
import { useSessionStore } from '@/stores/session';
import { type Hue, linearGradient, onGradient, useTheme } from '@/theme';

type Stat = { key: string; icon: IconComponent; hue: Hue; value: string; label: string };

function useStats(card: MemberCard): Stat[] {
  const { t } = useTranslation();
  const s = card.stats;
  return [
    { key: 'votesReceived', icon: ThumbsUp, hue: 'pink', value: String(s.votesReceived), label: t('memberCard.stats.votesReceived') },
    { key: 'wins', icon: Crown, hue: 'sun', value: String(s.wins), label: t('memberCard.stats.wins') },
    { key: 'answers', icon: CheckCheck, hue: 'primary', value: String(s.answers), label: t('memberCard.stats.answers') },
    {
      key: 'predictions',
      icon: Target,
      hue: 'sky',
      value: t('memberCard.stats.predictionsValue', { hits: s.predictionHits, total: s.predictionTotal }),
      label: t('memberCard.stats.predictions'),
    },
    { key: 'streak', icon: Flame, hue: 'pink', value: String(s.streak), label: t('memberCard.stats.streak') },
    { key: 'bestStreak', icon: Medal, hue: 'accent', value: String(s.bestStreak), label: t('memberCard.stats.bestStreak') },
    { key: 'weeklyAwards', icon: Trophy, hue: 'sun', value: String(s.weeklyAwards), label: t('memberCard.stats.weeklyAwards') },
    { key: 'photoWins', icon: Camera, hue: 'sky', value: String(s.photoWins), label: t('memberCard.stats.photoWins') },
  ];
}

/**
 * Member card (PLAN §3.11): a member's profile inside one group — titles, numbers, "greatest hits". The card part
 * (hero, titles, stats, wordmark) is what "Share card" captures as an image; it's only ever about this one member.
 */
export default function MemberCardScreen() {
  const { id = '', userId = '' } = useLocalSearchParams<{ id: string; userId: string }>();
  const { t } = useTranslation();
  const myId = useSessionStore((s) => s.user?.id);
  const group = useGetGroup(id);
  const query = useGetMemberCard(id, userId);
  const cardRef = useRef<ShareTarget>(null);
  const { share, sharing } = useShareImage();
  const isMe = userId === myId;
  const title = isMe ? t('memberCard.mine') : t('memberCard.title');

  if (query.isPending) {
    return (
      <Screen edges={['bottom']}>
        <Stack.Screen options={{ title }} />
        <LoadingView />
      </Screen>
    );
  }
  const card = query.data;
  if (!card) {
    return (
      <Screen edges={['bottom']}>
        <Stack.Screen options={{ title }} />
        <ErrorView error={query.error} onRetry={() => void query.refetch()} />
      </Screen>
    );
  }

  return (
    <MemberCardContent
      card={card}
      title={title}
      groupName={group.data?.name ?? ''}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      onShare={() => void share(cardRef, t('memberCard.shareTitle', { name: card.member.nickname }))}
      sharing={sharing}
      cardRef={cardRef}
      onOpenQuestion={(qid) => router.push({ pathname: '/group/[id]/question/[qid]', params: { id, qid } })}
    />
  );
}

type ContentProps = {
  card: MemberCard;
  title: string;
  groupName: string;
  refreshing: boolean;
  onRefresh: () => void;
  onShare: () => void;
  sharing: boolean;
  cardRef: RefObject<ShareTarget | null>;
  onOpenQuestion: (questionId: string) => void;
};

function MemberCardContent({
  card,
  title,
  groupName,
  refreshing,
  onRefresh,
  onShare,
  sharing,
  cardRef,
  onOpenQuestion,
}: ContentProps) {
  const { t, i18n } = useTranslation();
  const { colors, radii, gradients, hue } = useTheme();
  const language = i18n.language;
  const stats = useStats(card);
  const titles = knownTitles(card.titles);
  const fg = onGradient(gradients.primary);
  const { member } = card;
  const since = new Date(member.joinedAt).toLocaleDateString(language, { month: 'long', year: 'numeric' });

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          title,
          headerRight: () => <IconButton icon={Share2} label={t('memberCard.share')} onPress={onShare} />,
        }}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.highlight} colors={[colors.primary]} />
        }
      >
        {/* Captured as the share image: padded on the app background so the card has a margin. */}
        <View ref={cardRef} collapsable={false} style={[styles.capture, { backgroundColor: colors.bg }]}>
          <View
            style={[
              styles.hero,
              { backgroundColor: colors.primary, backgroundImage: linearGradient(gradients.primary, 150), borderRadius: radii.card },
            ]}
          >
            <Avatar uri={member.avatarUrl} name={member.nickname} size={104} ring="accent" />
            <AppText variant="hero" center numberOfLines={2} style={{ color: fg }}>
              {member.nickname}
            </AppText>
            <View style={styles.heroMeta}>
              <Chip label={t(`info.roles.${member.role}`)} hue="accent" tone="solid" />
              {groupName ? (
                <AppText variant="label" numberOfLines={1} style={[styles.shrink, { color: fg }]}>
                  {groupName}
                </AppText>
              ) : null}
            </View>
            <AppText variant="caption" center style={{ color: fg }}>
              {t('memberCard.since', { date: since })}
            </AppText>
          </View>

          {titles.length > 0 ? (
            <View style={styles.titles}>
              {titles.map((key) => {
                const visual = TITLE_VISUALS[key];
                const h = hue(visual.hue);
                return (
                  <View key={key} style={[styles.titleRow, { backgroundColor: h.soft, borderRadius: radii.input }]}>
                    <IconTile icon={visual.icon} hue={visual.hue} tone="solid" size={40} />
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong" style={{ color: h.text }}>
                        {t(`memberCard.titles.${key}.name`)}
                      </AppText>
                      <AppText variant="caption" color="text">
                        {t(`memberCard.titles.${key}.desc`)}
                      </AppText>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          <View style={styles.grid}>
            {stats.map((s) => (
              <View
                key={s.key}
                accessible
                accessibilityLabel={`${s.label}: ${s.value}`}
                style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.input }]}
              >
                <View style={styles.statTop}>
                  <Icon icon={s.icon} size={18} color={hue(s.hue).text} />
                  <AppText variant="title">{s.value}</AppText>
                </View>
                <AppText variant="caption" numberOfLines={2}>
                  {s.label}
                </AppText>
              </View>
            ))}
          </View>

          <View style={styles.wordmark}>
            <ShareWordmark color={colors.highlight} />
          </View>
        </View>

        {titles.length === 0 ? (
          <AppText variant="caption" center>
            {t('memberCard.noTitles')}
          </AppText>
        ) : null}

        <Card>
          <AppText variant="heading">{t('memberCard.hits.heading')}</AppText>
          {card.topWins.length === 0 ? (
            <AppText variant="caption">{t('memberCard.hits.empty')}</AppText>
          ) : (
            <View style={styles.hits}>
              {card.topWins.map((w) => (
                <Pressable
                  key={w.questionId}
                  accessibilityRole="button"
                  accessibilityLabel={`${w.text}. ${t('memberCard.hits.percent', { percent: w.percent })}`}
                  accessibilityHint={t('memberCard.hits.open')}
                  onPress={() => onOpenQuestion(w.questionId)}
                  style={({ pressed }) => [
                    styles.hit,
                    {
                      backgroundColor: pressed ? colors.surfaceAlt : colors.bg,
                      borderColor: colors.border,
                      borderRadius: radii.input,
                    },
                  ]}
                >
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong" numberOfLines={3}>
                      {w.text}
                    </AppText>
                    <AppText variant="caption">
                      {formatDay(w.forDate, language, { weekday: undefined, year: 'numeric' })}
                      {' · '}
                      {t('share.votes', { count: w.votes })}
                    </AppText>
                  </View>
                  <Chip label={t('memberCard.hits.percent', { percent: w.percent })} hue="sun" tone="soft" size="md" />
                  <Icon icon={ChevronRight} size={18} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
          )}
        </Card>

        <PillButton label={t('memberCard.share')} loading={sharing} onPress={onShare} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 8,
    paddingBottom: 40,
    gap: 16,
  },
  capture: {
    padding: 12,
    gap: 12,
  },
  hero: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    maxWidth: '100%',
  },
  shrink: {
    flexShrink: 1,
  },
  flex: {
    flex: 1,
  },
  titles: {
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stat: {
    flexBasis: '46%',
    flexGrow: 1,
    gap: 2,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    alignItems: 'center',
    paddingTop: 4,
  },
  hits: {
    gap: 8,
  },
  hit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
});
