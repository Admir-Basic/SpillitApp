import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { useTheme } from '@/theme';

import { TEAM_COLORS } from './TeamsVote';

type Props = {
  question: Question;
};

/** TEAMS results: two columns, every person in the team most voters put them in + how many agree. */
export function TeamsResults({ question }: Props) {
  const { t } = useTranslation();
  const { radii, hue } = useTheme();
  const results = question.results;
  if (!results) return null;
  const teams = question.options.slice(0, 2);

  return (
    <View style={styles.wrap}>
      <AppText variant="caption" center>
        {t('question.results.teamsBasedOn', { count: results.totalVotes })}
      </AppText>
      <View style={styles.columns}>
        {teams.map((team, i) => {
          const h = hue(TEAM_COLORS[i] ?? 'sky');
          const members = results.teamSplit
            .filter((s) => s.teamKey === team.key)
            .sort((a, b) => b.percent - a.percent);
          return (
            <View
              key={team.key}
              style={[styles.column, { backgroundColor: h.soft, borderColor: h.fill, borderRadius: radii.card }]}
            >
              <View style={styles.header}>
                <AppText style={styles.emoji}>{team.emoji ?? (i === 0 ? '🅰️' : '🅱️')}</AppText>
                <AppText variant="heading" center numberOfLines={2} style={{ color: h.text }}>
                  {team.label}
                </AppText>
              </View>
              {members.length === 0 ? (
                <AppText variant="caption" center>
                  {t('question.results.teamsEmpty')}
                </AppText>
              ) : (
                members.map((m, idx) => (
                  <Animated.View
                    key={m.userId}
                    entering={FadeInDown.delay(idx * 60)}
                    layout={LinearTransition.springify()}
                    style={styles.member}
                  >
                    <Avatar uri={m.avatarUrl} name={m.nickname} size={36} ring="surface" />
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {m.nickname}
                      </AppText>
                      <AppText variant="caption">{t('question.results.teamsAgree', { percent: m.percent })}</AppText>
                    </View>
                  </Animated.View>
                ))
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  columns: {
    flexDirection: 'row',
    gap: 10,
  },
  column: {
    flex: 1,
    gap: 12,
    padding: 12,
    borderWidth: 2,
  },
  header: {
    alignItems: 'center',
    gap: 2,
  },
  emoji: {
    fontSize: 30,
    lineHeight: 38,
  },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
});
