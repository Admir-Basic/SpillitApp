import { CircleCheck, CircleSlash, CircleX, Coins, Hourglass, Target } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import type { IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { type Hue, useTheme } from '@/theme';

import {
  predictedOption,
  predictionState,
  type PredictionState,
  usePredictionReward,
  usePredictionsEnabled,
} from './predictions';

const LOOK = {
  pending: { icon: Hourglass, hue: 'sky' },
  settling: { icon: Hourglass, hue: 'sky' },
  hit: { icon: CircleCheck, hue: 'accent' },
  miss: { icon: CircleX, hue: 'pink' },
  void: { icon: CircleSlash, hue: 'sun' },
} as const satisfies Record<PredictionState, { icon: IconComponent; hue: Hue }>;

/**
 * Results view: my prediction and how it went (pending → hit +N / miss / no result) plus the aggregate
 * "X of Y predicted it" once the question is scored. Never anything about who predicted what (PLAN §3.9).
 */
export function PredictionResultCard({ question }: { question: Question }) {
  const { t } = useTranslation();
  const { radii, hue } = useTheme();
  const enabled = usePredictionsEnabled();
  const reward = usePredictionReward();
  const state = predictionState(question);
  const stats = question.predictionStats && question.predictionStats.total > 0 ? question.predictionStats : null;

  if (!enabled || (!state && !stats)) return null;

  const statsLine = stats ? t('predictions.stats', { correct: stats.correct, total: stats.total }) : null;

  // I didn't predict: only the group's aggregate, as a quiet line.
  if (!state) {
    return (
      <View style={styles.quiet} accessible accessibilityLabel={`${t('predictions.title')}: ${statsLine}`}>
        <Chip icon={Target} label={`${t('predictions.title')} · ${statsLine}`} tone="neutral" size="md" />
      </View>
    );
  }

  const look = LOOK[state];
  const h = hue(look.hue);
  const option = predictedOption(question);

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.card, { backgroundColor: h.soft, borderRadius: radii.card }]}
    >
      <IconTile icon={look.icon} hue={look.hue} tone="solid" size={44} />
      <View style={styles.texts}>
        <AppText variant="label" style={{ color: h.text }}>
          {t('predictions.result.title')}
        </AppText>
        <AppText variant="bodyStrong" color="text" numberOfLines={2}>
          {option ? `${option.emoji ? `${option.emoji} ` : ''}${option.label}` : t('predictions.result.unknownOption')}
        </AppText>
        <AppText variant="caption" color="text">
          {t(`predictions.result.${state}`)}
          {statsLine ? ` · ${statsLine}` : ''}
        </AppText>
      </View>
      {state === 'hit' && reward !== null ? (
        <Chip icon={Coins} label={t('predictions.reward', { count: reward })} hue="accent" tone="solid" size="md" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  texts: {
    flex: 1,
    gap: 1,
  },
  quiet: {
    alignItems: 'flex-start',
  },
});
