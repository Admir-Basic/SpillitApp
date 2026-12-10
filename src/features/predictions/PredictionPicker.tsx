import { ChevronDown, ChevronUp, Coins, Target, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { useTheme } from '@/theme';

import { usePredictionReward } from './predictions';

type Props = {
  question: Question;
  /** Key of the predicted option, or `null` (no prediction — the default). */
  value: string | null;
  onChange: (key: string | null) => void;
  disabled?: boolean;
};

/**
 * "Predict the outcome" (PLAN §3.9): an optional, collapsed row above the answers. One tap opens the options, one tap
 * picks the predicted winner — a normal vote is untouched (zero extra taps). The prediction travels with the vote and
 * can't be changed afterwards, so it has to be picked before voting.
 */
export function PredictionPicker({ question, value, onChange, disabled }: Props) {
  const { t } = useTranslation();
  const { colors, radii, hue } = useTheme();
  const reward = usePredictionReward();
  const [open, setOpen] = useState(false);
  const sun = hue('sun');
  const picked = question.options.find((o) => o.key === value);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.card }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open, disabled }}
          accessibilityLabel={t('predictions.title')}
          accessibilityHint={picked ? t('predictions.yours', { option: picked.label }) : t('predictions.hint')}
          disabled={disabled}
          onPress={() => setOpen((o) => !o)}
          style={styles.toggle}
        >
          <IconTile icon={Target} hue="sun" size={40} />
          <View style={styles.flex}>
            <View style={styles.titleRow}>
              <AppText variant="bodyStrong">{t('predictions.title')}</AppText>
              {reward !== null ? (
                <Chip icon={Coins} label={t('predictions.reward', { count: reward })} hue="sun" tone="soft" />
              ) : null}
            </View>
            <AppText variant="caption" numberOfLines={1} color={picked ? 'sunText' : 'textMuted'}>
              {picked ? t('predictions.yours', { option: picked.label }) : t('predictions.hint')}
            </AppText>
          </View>
          {picked ? null : <Icon icon={open ? ChevronUp : ChevronDown} size={20} color={colors.textMuted} />}
        </Pressable>
        {picked ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('predictions.clear')}
            hitSlop={10}
            disabled={disabled}
            onPress={() => onChange(null)}
            style={({ pressed }) => [
              styles.clear,
              { backgroundColor: pressed ? colors.border : colors.surfaceAlt, borderRadius: radii.pill },
            ]}
          >
            <Icon icon={X} size={16} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {open ? (
        <View style={styles.body}>
          <AppText variant="label">{t('predictions.pickTitle')}</AppText>
          <View style={styles.options} accessibilityRole="radiogroup">
            {question.options.map((o) => {
              const selected = o.key === value;
              const fg = selected ? sun.on : colors.text;
              return (
                <Pressable
                  key={o.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled }}
                  accessibilityLabel={o.label}
                  disabled={disabled}
                  onPress={() => {
                    onChange(selected ? null : o.key);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: selected ? sun.fill : pressed ? colors.border : colors.surfaceAlt,
                      borderRadius: radii.pill,
                    },
                  ]}
                >
                  {o.kind === 'member' ? (
                    <Avatar uri={o.avatarUrl} name={o.label} size={24} ring="surface" />
                  ) : o.emoji ? (
                    <AppText variant="bodyStrong">{o.emoji}</AppText>
                  ) : null}
                  <AppText variant="bodyStrong" numberOfLines={1} style={[styles.optionLabel, { color: fg }]}>
                    {o.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AppText variant="caption">{t('predictions.note')}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  toggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  clear: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: 10,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    minHeight: 40,
    paddingLeft: 8,
    paddingRight: 14,
    paddingVertical: 6,
  },
  optionLabel: {
    flexShrink: 1,
  },
});
