import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ListChecks, ThumbsUp, Users } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getErrorCode, useErrorMessage } from '@/api/errors';
import { getGetMyCoinsQueryKey, useGetMyCoins } from '@/api/generated/endpoints/coins/coins';
import { useAskCustomQuestion } from '@/api/generated/endpoints/questions/questions';
import type { CustomQuestionRequestKind } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import type { IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { showToast } from '@/components/Toast';
import { ToggleRow } from '@/components/ToggleRow';
import { useFormatCoins } from '@/features/coins/format';
import { invalidateQuestionViews } from '@/features/group/invalidate';
import { confirmAction } from '@/hooks/useAlertError';
import { useAppConfig } from '@/hooks/useAppConfig';
import { type Hue, linearGradient, onGradient, useTheme } from '@/theme';

const KINDS = [
  { kind: 'MEMBERS', icon: Users, hue: 'primary' },
  { kind: 'YES_NO', icon: ThumbsUp, hue: 'sky' },
  { kind: 'OPTIONS', icon: ListChecks, hue: 'pink' },
] as const satisfies readonly { kind: CustomQuestionRequestKind; icon: IconComponent; hue: Hue }[];

const OPTION_MAX = 40;

/** "Ask the group" (PLAN §3.5, §4.9): type → text (+ own answers) with a live preview → pay coins → new slot. */
export default function AskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const queryClient = useQueryClient();
  const { colors, radii, gradients, hue: getHue, shadows } = useTheme();
  const { config, limits } = useAppConfig();
  const coins = useGetMyCoins();
  const formatCoins = useFormatCoins();
  const [kind, setKind] = useState<CustomQuestionRequestKind>('MEMBERS');
  const [text, setText] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [anonymous, setAnonymous] = useState(false);
  // One key per attempt: a retry after a network error is charged once.
  const attemptKey = useRef(Crypto.randomUUID());

  const price = config?.prices.customQuestion ?? 0;
  const balance = coins.data?.balance;
  const maxLength = limits?.customQuestionMaxLength ?? 120;
  const filledOptions = options.map((o) => o.trim()).filter(Boolean);
  const valid = text.trim().length >= 3 && (kind !== 'OPTIONS' || filledOptions.length >= 2);
  const fg = onGradient(gradients.primary);

  const ask = useAskCustomQuestion({
    mutation: {
      onSuccess: () => {
        attemptKey.current = Crypto.randomUUID();
        invalidateQuestionViews(queryClient, id ?? '');
        void queryClient.invalidateQueries({ queryKey: getGetMyCoinsQueryKey() });
        showToast(t('ask.sent'));
        router.back();
      },
      onError: (err) => {
        if (getErrorCode(err) === 'INSUFFICIENT_COINS') {
          confirmAction({
            title: t('ask.noCoinsTitle'),
            message: t('ask.noCoinsBody', { price }),
            confirmLabel: t('ask.getCoins'),
            cancelLabel: t('common.cancel'),
            onConfirm: () => router.push('/coins'),
          });
        }
      },
    },
  });

  const submit = () =>
    confirmAction({
      title: t('ask.confirmTitle'),
      message: t('ask.confirmBody', { price: formatCoins(price), balance: formatCoins(balance ?? 0) }),
      confirmLabel: t('ask.submit'),
      cancelLabel: t('common.cancel'),
      onConfirm: () =>
        ask.mutate({
          id: id ?? '',
          data: {
            kind,
            text: text.trim(),
            ...(kind === 'OPTIONS' ? { options: filledOptions } : {}),
            isAnonymous: anonymous,
            idempotencyKey: attemptKey.current,
          },
        }),
    });

  const previewAnswers =
    kind === 'YES_NO' ? [t('ask.preview.yes'), t('ask.preview.no')] : kind === 'OPTIONS' ? filledOptions : [t('ask.preview.members')];

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: t('ask.title') }} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AppText variant="heading">{t('ask.typeTitle')}</AppText>
          <View style={styles.kinds}>
            {KINDS.map((k) => {
              const selected = kind === k.kind;
              const h = getHue(k.hue);
              return (
                <Pressable
                  key={k.kind}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setKind(k.kind)}
                  style={({ pressed }) => [
                    styles.kind,
                    {
                      backgroundColor: selected ? h.fill : colors.surface,
                      borderColor: selected ? h.fill : colors.border,
                      borderRadius: radii.card,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    },
                  ]}
                >
                  <IconTile icon={k.icon} hue={k.hue} size={40} background={selected ? colors.surface : undefined} />
                  <AppText variant="bodyStrong" center style={{ color: selected ? h.on : colors.text }}>
                    {t(`ask.kinds.${k.kind}`)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <TextField
            label={t('ask.textLabel')}
            value={text}
            onChangeText={setText}
            maxLength={maxLength}
            placeholder={t(`ask.placeholders.${kind}`)}
            multiline
          />

          {kind === 'OPTIONS' ? (
            <View style={styles.options}>
              {options.map((o, i) => (
                <TextField
                  key={i}
                  label={t('ask.optionLabel', { n: i + 1 })}
                  value={o}
                  maxLength={OPTION_MAX}
                  showCounter={false}
                  onChangeText={(v) => setOptions((prev) => prev.map((p, j) => (j === i ? v : p)))}
                />
              ))}
              {options.length < 4 ? (
                <PillButton size="sm" variant="ghost" label={t('ask.addOption')} onPress={() => setOptions((p) => [...p, ''])} />
              ) : null}
            </View>
          ) : null}

          <ToggleRow label={t('ask.anonymous')} hint={t('ask.anonymousHint')} value={anonymous} onValueChange={setAnonymous} />

          <AppText variant="heading">{t('ask.previewTitle')}</AppText>
          <View
            style={[
              styles.preview,
              {
                backgroundColor: colors.primary,
                backgroundImage: linearGradient(gradients.primary, 150),
                borderRadius: radii.card,
                boxShadow: shadows.glow(colors.primary),
              },
            ]}
          >
            <AppText variant="label" style={{ color: fg }}>
              {t('ask.preview.from')}
            </AppText>
            <AppText variant="title" style={{ color: fg }}>
              {text.trim() || t(`ask.placeholders.${kind}`)}
            </AppText>
            <AppText variant="caption" style={{ color: fg }}>
              {previewAnswers.join(' · ')}
            </AppText>
          </View>

          {ask.isError && getErrorCode(ask.error) !== 'INSUFFICIENT_COINS' ? (
            <AppText color="danger">{errorMessage(ask.error)}</AppText>
          ) : null}
        </ScrollView>
        <View style={[styles.footer, { borderColor: colors.border, backgroundColor: colors.bg }]}>
          <AppText variant="caption" center>
            {balance !== undefined
              ? t('ask.cost', { price: formatCoins(price), balance: formatCoins(balance) })
              : t('ask.costOnly', { price: formatCoins(price) })}
          </AppText>
          <PillButton label={t('ask.submit')} disabled={!valid} loading={ask.isPending} onPress={submit} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  kinds: {
    flexDirection: 'row',
    gap: 10,
  },
  kind: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderWidth: 2,
  },
  options: {
    gap: 10,
  },
  preview: {
    padding: 22,
    gap: 10,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
