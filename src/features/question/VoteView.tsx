import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useErrorMessage } from '@/api/errors';
import type { Question, QuestionOption } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { AvatarStack } from '@/components/AvatarStack';
import { EmojiTile } from '@/components/EmojiTile';
import { PillButton } from '@/components/PillButton';
import { PredictionPicker } from '@/features/predictions/PredictionPicker';
import { usePredictionsEnabled } from '@/features/predictions/predictions';
import { WriteVote } from '@/features/write/WriteVote';
import { HUES, linearGradient, onColor, onGradient, useTheme } from '@/theme';

import { TeamsVote } from './TeamsVote';

type Props = {
  question: Question;
  submitting: boolean;
  error: unknown;
  /** `prediction` = key of the option I think will win (PLAN §3.9) — only when I picked one. */
  onSubmit: (choice: string[], prediction?: string) => void;
  /** Replaces the default "pick one" line above the options (e.g. hot seat: "What will Amra say?"). */
  hint?: string;
  /** WRITE questions (PLAN §3.14): send the written answer. Without it the send button stays disabled. */
  onSubmitText?: (text: string) => void;
};

type OptionProps = {
  option: QuestionOption;
  index: number;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
};

/** Selected = violet gradient + glow with an onGradient foreground; idle = surface card. */
function useOptionLook(selected: boolean) {
  const { colors, gradients, shadows } = useTheme();
  return selected
    ? {
        backgroundColor: colors.primary,
        backgroundImage: linearGradient(gradients.primary),
        borderColor: colors.accent,
        boxShadow: shadows.glow(colors.primary),
        fg: onGradient(gradients.primary),
      }
    : {
        backgroundColor: colors.surface,
        backgroundImage: undefined,
        borderColor: colors.border,
        boxShadow: shadows.card,
        fg: colors.text,
      };
}

function MemberOption({ option, selected, busy, disabled, onPress }: OptionProps) {
  const { radii } = useTheme();
  const { fg, ...look } = useOptionLook(selected);
  return (
    <Pressable
      accessibilityRole={selected ? 'checkbox' : 'button'}
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={option.label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.member,
        {
          ...look,
          borderRadius: radii.card,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}
    >
      <Avatar uri={option.avatarUrl} name={option.label} size={64} ring={selected ? 'accent' : 'surface'} />
      <AppText variant="bodyStrong" numberOfLines={1} center style={{ color: fg }}>
        {option.label}
      </AppText>
      {busy ? <ActivityIndicator style={StyleSheet.absoluteFill} color={fg} /> : null}
    </Pressable>
  );
}

function ChoiceOption({ option, index, selected, busy, disabled, onPress }: OptionProps) {
  const { colors, radii } = useTheme();
  const { fg, ...look } = useOptionLook(selected);
  return (
    <Pressable
      accessibilityRole={selected ? 'checkbox' : 'button'}
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={option.label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        {
          ...look,
          borderRadius: radii.card,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
    >
      {option.emoji ? (
        <EmojiTile
          emoji={option.emoji}
          hue={HUES[(index + 1) % HUES.length]}
          size={48}
          background={selected ? colors.surface : undefined}
        />
      ) : null}
      <AppText variant="heading" style={[styles.flex, { color: fg }]}>
        {option.label}
      </AppText>
      {busy ? <ActivityIndicator color={fg} /> : null}
    </Pressable>
  );
}

/** TEAM_2V2: one pair = big card with both avatars and "A & B". */
function TeamOption({ option, selected, busy, disabled, onPress }: OptionProps) {
  const { radii } = useTheme();
  const { fg, ...look } = useOptionLook(selected);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={option.label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.team,
        {
          ...look,
          borderRadius: radii.card,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
    >
      <AvatarStack members={option.members} max={2} size={64} ring="surface" />
      <AppText variant="heading" center numberOfLines={2} style={{ color: fg }}>
        {option.label}
      </AppText>
      {busy ? <ActivityIndicator style={StyleSheet.absoluteFill} color={fg} /> : null}
    </Pressable>
  );
}

function VsDivider() {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  return (
    <View style={styles.vsRow}>
      <View style={[styles.vsLine, { backgroundColor: colors.border }]} />
      <View style={[styles.vsBadge, { backgroundColor: colors.pink, borderRadius: radii.pill }]}>
        <AppText variant="label" style={{ color: onColor(colors.pink) }}>
          {t('question.vote.vs')}
        </AppText>
      </View>
      <View style={[styles.vsLine, { backgroundColor: colors.border }]} />
    </View>
  );
}

/** State C — voting (PLAN.md §4.5 C, §5). Single choice votes on tap; multi-select confirms. */
export function VoteView({ question, submitting, error, onSubmit, hint: customHint, onSubmitText }: Props) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const [selected, setSelected] = useState<string[]>([]);
  // Optional "predict the outcome": picked before voting, sent together with the vote.
  const predictionsEnabled = usePredictionsEnabled();
  const [prediction, setPrediction] = useState<string | null>(null);

  if (question.type === 'WRITE') {
    return <WriteVote question={question} submitting={submitting} error={error} onSubmit={onSubmitText} />;
  }

  if (question.type === 'TEAMS') {
    return (
      <View style={styles.wrap}>
        <TeamsVote question={question} submitting={submitting} onSubmit={onSubmit} />
        {error ? (
          <AppText color="danger" center>
            {errorMessage(error)}
          </AppText>
        ) : null}
      </View>
    );
  }

  const allMembers = question.options.every((o) => o.kind === 'member');
  const pairs = question.options.length > 0 && question.options.every((o) => o.kind === 'team');

  const press = (key: string) => {
    void Haptics.selectionAsync();
    if (question.multiSelect) {
      setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));
      return;
    }
    setSelected([key]);
    onSubmit([key], prediction ?? undefined);
  };

  const Option = pairs ? TeamOption : allMembers ? MemberOption : ChoiceOption;
  const hint = customHint
    ? customHint
    : question.multiSelect
    ? t('question.vote.pickMany')
    : pairs
      ? t('question.vote.pickDuo')
      : t('question.vote.pickOne');
  const showVs = pairs && question.options.length === 2;

  return (
    <View style={styles.wrap}>
      {predictionsEnabled && question.canPredict ? (
        <PredictionPicker question={question} value={prediction} onChange={setPrediction} disabled={submitting} />
      ) : null}
      <AppText variant="label" color="primaryText" center>
        {hint}
      </AppText>
      <View style={allMembers ? styles.grid : styles.list}>
        {question.options.map((o, i) => (
          <View key={o.key} style={allMembers ? styles.memberCell : undefined}>
            {showVs && i === 1 ? <VsDivider /> : null}
            <Option
              option={o}
              index={i}
              selected={selected.includes(o.key)}
              busy={submitting && !question.multiSelect && selected[0] === o.key}
              disabled={submitting}
              onPress={() => press(o.key)}
            />
          </View>
        ))}
      </View>
      {error ? (
        <AppText color="danger" center>
          {errorMessage(error)}
        </AppText>
      ) : null}
      {question.multiSelect ? (
        <PillButton
          label={t('question.vote.confirm', { count: selected.length })}
          disabled={selected.length === 0}
          loading={submitting}
          onPress={() => onSubmit(selected, prediction ?? undefined)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  list: {
    gap: 12,
  },
  memberCell: {
    width: '30%',
    minWidth: 96,
  },
  member: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderWidth: 2,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderWidth: 2,
  },
  team: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderWidth: 2,
  },
  vsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  vsLine: {
    flex: 1,
    height: 2,
  },
  vsBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  flex: {
    flex: 1,
  },
});
