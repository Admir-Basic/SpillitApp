import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { getGetQuestionQueryKey, useRateQuestion } from '@/api/generated/endpoints/questions/questions';
import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Icon, type IconComponent } from '@/components/Icon';
import { useAlertError } from '@/hooks/useAlertError';
import { onColor, useTheme } from '@/theme';

type Props = {
  question: Question;
};

/** Thumbs up / down for the question (stats for the content team, PLAN.md §4.5 D). Tap the other one to switch. */
export function RatingRow({ question }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const key = getGetQuestionQueryKey(question.groupId, question.id);

  const rate = useRateQuestion({
    mutation: {
      onMutate: ({ data }) => {
        const prev = queryClient.getQueryData<Question>(key);
        if (prev) queryClient.setQueryData<Question>(key, { ...prev, myRating: data.value });
        return { prev };
      },
      onSuccess: (q) => queryClient.setQueryData(key, q),
      onError: (err, _vars, ctx) => {
        if (ctx?.prev) queryClient.setQueryData(key, ctx.prev);
        alertError(err);
      },
    },
  });

  const press = (value: 1 | -1) => {
    if (question.myRating === value || rate.isPending) return;
    void Haptics.selectionAsync();
    rate.mutate({ id: question.groupId, qid: question.id, data: { value } });
  };

  const button = (value: 1 | -1, icon: IconComponent, label: string) => {
    const active = question.myRating === value;
    const fill = value === 1 ? colors.accent : colors.pink;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={() => press(value)}
        hitSlop={6}
        style={({ pressed }) => [
          styles.btn,
          {
            borderRadius: radii.pill,
            backgroundColor: active ? fill : colors.surfaceAlt,
            borderColor: active ? fill : colors.border,
            opacity: question.myRating !== 0 && !active ? 0.6 : 1,
            transform: [{ scale: pressed ? 0.9 : 1 }],
          },
        ]}
      >
        <Animated.View key={active ? 'on' : 'off'} entering={active ? ZoomIn.springify() : undefined}>
          <Icon icon={icon} size={22} color={active ? onColor(fill) : colors.text} />
        </Animated.View>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.card, boxShadow: shadows.card },
      ]}
    >
      <AppText variant="bodyStrong" style={styles.flex}>
        {t('question.results.rateTitle')}
      </AppText>
      {button(1, ThumbsUp, t('question.results.rateUp'))}
      {button(-1, ThumbsDown, t('question.results.rateDown'))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingLeft: 18,
    paddingRight: 10,
    borderWidth: 1,
  },
  btn: {
    width: 52,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  flex: {
    flex: 1,
  },
});
