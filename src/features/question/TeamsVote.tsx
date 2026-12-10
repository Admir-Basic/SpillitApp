import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import type { MemberLite, Question, QuestionOption } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { PillButton } from '@/components/PillButton';
import { type Hue, useTheme } from '@/theme';

/** Team A / team B hues (theme). */
export const TEAM_COLORS = ['sky', 'pink'] as const satisfies readonly Hue[];

type Props = {
  question: Question;
  submitting: boolean;
  onSubmit: (choice: string[]) => void;
};

function TeamSide({
  team,
  color,
  selected,
  disabled,
  onPress,
}: {
  team: QuestionOption;
  color: Hue;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors, radii, hue } = useTheme();
  const h = hue(color);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={team.label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.side,
        {
          borderRadius: radii.pill,
          borderColor: selected ? h.fill : colors.border,
          backgroundColor: selected ? h.fill : h.soft,
          transform: [{ scale: pressed ? 0.92 : 1 }],
        },
      ]}
    >
      <AppText style={styles.sideEmoji}>{team.emoji ?? (color === TEAM_COLORS[0] ? '🅰️' : '🅱️')}</AppText>
    </Pressable>
  );
}

function AssigneeRow({
  member,
  teams,
  placedIn,
  disabled,
  onPlace,
}: {
  member: MemberLite;
  teams: QuestionOption[];
  placedIn: string | undefined;
  disabled: boolean;
  onPlace: (teamKey: string) => void;
}) {
  const { colors, radii, hue, shadows } = useTheme();
  const index = teams.findIndex((t) => t.key === placedIn);
  const color = index >= 0 ? TEAM_COLORS[index] : undefined;
  const placedHue = color ? hue(color) : null;
  return (
    <Animated.View
      layout={LinearTransition.springify()}
      style={[
        styles.row,
        {
          backgroundColor: placedHue ? placedHue.soft : colors.surface,
          borderRadius: radii.card,
          borderColor: placedHue ? placedHue.fill : colors.border,
          boxShadow: placedHue ? undefined : shadows.card,
        },
      ]}
    >
      <Avatar uri={member.avatarUrl} name={member.nickname} size={44} ring="surface" />
      <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
        {member.nickname}
      </AppText>
      {teams.map((team, i) => (
        <TeamSide
          key={team.key}
          team={team}
          color={TEAM_COLORS[i] ?? 'sky'}
          selected={placedIn === team.key}
          disabled={disabled}
          onPress={() => onPlace(team.key)}
        />
      ))}
    </Animated.View>
  );
}

/** TEAMS (PLAN.md §5): place every person into one of the two teams, then lock in. */
export function TeamsVote({ question, submitting, onSubmit }: Props) {
  const { t } = useTranslation();
  const { radii, hue } = useTheme();
  const teams = question.options.slice(0, 2);
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const placed = question.assignees.filter((m) => placement[m.userId]).length;
  const total = question.assignees.length;

  const place = (userId: string, teamKey: string) => {
    void Haptics.selectionAsync();
    setPlacement((p) => ({ ...p, [userId]: teamKey }));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.teams}>
        {teams.map((team, i) => {
          const count = question.assignees.filter((m) => placement[m.userId] === team.key).length;
          const h = hue(TEAM_COLORS[i] ?? 'sky');
          return (
            <View
              key={team.key}
              style={[styles.teamCard, { backgroundColor: h.soft, borderColor: h.fill, borderRadius: radii.card }]}
            >
              <AppText style={styles.teamEmoji}>{team.emoji ?? (i === 0 ? '🅰️' : '🅱️')}</AppText>
              <AppText variant="heading" center numberOfLines={2}>
                {team.label}
              </AppText>
              <AppText variant="title" style={[styles.count, { color: h.text }]}>
                {count}
              </AppText>
            </View>
          );
        })}
      </View>

      <AppText variant="label" color="primaryText" center>
        {t('question.vote.teamsHint')} · {t('question.vote.teamsPlaced', { placed, total })}
      </AppText>

      <View style={styles.rows}>
        {question.assignees.map((m) => (
          <AssigneeRow
            key={m.userId}
            member={m}
            teams={teams}
            placedIn={placement[m.userId]}
            disabled={submitting}
            onPlace={(key) => place(m.userId, key)}
          />
        ))}
      </View>

      <PillButton
        label={t('question.vote.teamsConfirm')}
        disabled={placed < total || teams.length < 2}
        loading={submitting}
        onPress={() => onSubmit(question.assignees.map((m) => `${m.userId}=${placement[m.userId]}`))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 16,
  },
  teams: {
    flexDirection: 'row',
    gap: 12,
  },
  teamCard: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderWidth: 2,
  },
  teamEmoji: {
    fontSize: 32,
    lineHeight: 40,
  },
  count: {
    fontVariant: ['tabular-nums'],
  },
  rows: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 10,
    borderWidth: 2,
  },
  side: {
    width: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  sideEmoji: {
    fontSize: 20,
    lineHeight: 26,
  },
  flex: {
    flex: 1,
  },
});
