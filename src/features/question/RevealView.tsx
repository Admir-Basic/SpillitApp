import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useErrorMessage } from '@/api/errors';
import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { formatDay } from '@/lib/time';
import { linearGradient, onColor, onGradient, useTheme } from '@/theme';

const FLIP_MS = 260;

type Props = {
  question: Question;
  groupName: string;
  /** Calls POST …/reveal; resolves with the revealed question. */
  reveal: () => Promise<Question>;
  /** Called after the flip-out animation with the revealed question. */
  onRevealed: (question: Question) => void;
};

/**
 * State B — question waiting to be revealed (PLAN.md §4.5 B).
 * TODO(Faza 6): Lottie confetti in group colors + "who's online" strip and group streak.
 */
export function RevealView({ question, groupName, reveal, onRevealed }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radii, gradients, shadows } = useTheme();
  const cardFg = onGradient(gradients.primary);
  const errorMessage = useErrorMessage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const float = useSharedValue(0);
  const flip = useSharedValue(0);

  useEffect(() => {
    float.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
  }, [float]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { translateY: -10 + float.value * 20 },
      { rotate: `${-4 + float.value * 6}deg` },
      { rotateY: `${flip.value * 90}deg` },
    ],
  }));

  const onPress = async () => {
    setBusy(true);
    setError(null);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const revealed = await reveal();
      flip.value = withTiming(1, { duration: FLIP_MS, easing: Easing.in(Easing.cubic) });
      setTimeout(() => onRevealed(revealed), FLIP_MS);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.chip, { backgroundColor: colors.skySoft, borderRadius: radii.pill }]}>
        <AppText variant="label" color="skyText">
          {formatDay(question.forDate, i18n.language)}
        </AppText>
      </View>

      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: colors.primary,
            backgroundImage: linearGradient(gradients.primary, 150),
            borderColor: colors.accent,
            borderRadius: radii.card,
            boxShadow: shadows.glow(colors.primary),
          },
          cardStyle,
        ]}
      >
        <View style={[styles.seal, { backgroundColor: colors.accent, borderRadius: radii.pill }]}>
          <AppText style={[styles.mark, { color: onColor(colors.accent) }]}>
            ?
          </AppText>
        </View>
        {question.pack ? (
          <AppText variant="bodyStrong" style={{ color: cardFg }}>
            {question.pack.emoji ?? ''} {question.pack.name}
          </AppText>
        ) : null}
      </Animated.View>

      <View style={styles.texts}>
        <AppText variant="hero" center>
          {t('question.waiting.title')}
        </AppText>
        <AppText variant="heading" color="textMuted" center>
          {t('question.waiting.subtitle', { name: groupName })}
        </AppText>
      </View>

      {error ? (
        <AppText color="danger" center>
          {errorMessage(error)}
        </AppText>
      ) : null}
      <PillButton label={t('question.waiting.reveal')} onPress={() => void onPress()} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
    gap: 28,
    padding: 24,
  },
  chip: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  card: {
    alignSelf: 'center',
    width: 220,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    borderWidth: 3,
  },
  seal: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    fontSize: 60,
    lineHeight: 70,
  },
  texts: {
    gap: 8,
  },
});
