import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { CalendarClock, CircleCheck, Coins, Lock, MessageSquarePlus, ShieldCheck, TriangleExclamationPoint } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import { getErrorCode, useErrorMessage } from '@/api/errors';
import { useConfirmAiQuestions, useGetAiQuestionsStatus } from '@/api/generated/endpoints/ai-questions/ai-questions';
import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import type { AiQuestionsPreview, AiQuestionsStatus } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Icon, type IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateView';
import { AiDraftCard } from '@/features/aiQuestions/AiDraftCard';
import { AI_ICON, invalidateAiStatus, requestAiPreview, useAiQuestionsEnabled } from '@/features/aiQuestions/aiQuestions';
import { applyCoinBalance, invalidateCoinViews, useMyCoins } from '@/features/coins/coinsCache';
import { useFormatCoins } from '@/features/coins/format';
import { invalidateQuestionViews } from '@/features/group/invalidate';
import { goToVoting, openCoinShop } from '@/features/packs/usePackUnlock';
import { confirmAction } from '@/hooks/useAlertError';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useTheme } from '@/theme';

type Done = { count: number; paidCoins: number };

/**
 * "Questions about your crew" (PLAN §3.15), admin only: intro (price, weekly limit, what is sent to the AI) →
 * generating (up to ~90 s, nothing charged) → review (keep / drop each question) → confirm (pays once per batch,
 * the kept questions become waiting custom slots today) → success.
 */
export default function AiQuestionsScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  const format = useFormatCoins();
  const { colors } = useTheme();
  const featureOn = useAiQuestionsEnabled();
  const config = useAppConfig();
  const group = useGetGroup(id, { query: { enabled: !!id } });
  const status = useGetAiQuestionsStatus(id, { query: { enabled: !!id && featureOn } });
  const coins = useMyCoins();
  const balance = coins.data?.balance;

  const [draft, setDraft] = useState<AiQuestionsPreview | null>(null);
  const [dropped, setDropped] = useState<ReadonlySet<string>>(new Set());
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  // One idempotency key per draft: reused when confirm is retried after a network error, so the batch is paid once.
  const confirmKey = useRef<string | null>(null);

  const insufficient = (price: number) =>
    Alert.alert(t('aiQuestions.noCoins.title'), t('aiQuestions.noCoins.body', { price: format(price) }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('aiQuestions.noCoins.getCoins'), onPress: () => openCoinShop(id) },
    ]);

  const preview = useMutation({
    mutationFn: () => requestAiPreview(id),
    onSuccess: (res) => {
      confirmKey.current = null;
      setDraft(res);
      setDropped(new Set());
      setExpired(false);
    },
    onError: (err) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (getErrorCode(err) === 'INSUFFICIENT_COINS') insufficient(status.data?.price ?? 0);
      // A failed "write new ones" keeps the previous draft on screen — say why nothing changed.
      else if (draft) Alert.alert(t('errors.title'), errorMessage(err));
    },
    // Each attempt may use up one of this week's generations.
    onSettled: () => invalidateAiStatus(qc, id),
  });

  const confirm = useConfirmAiQuestions();

  // The draft lives 30 min on the server: once `expiresAt` passes, back to the intro with an explanation.
  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(
      () => {
        confirmKey.current = null;
        setDraft(null);
        setExpired(true);
      },
      Math.max(0, Date.parse(draft.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [draft]);

  if (!featureOn && !config.isPending) {
    return (
      <Wrap>
        <EmptyView icon={AI_ICON} title={t('aiQuestions.title')} body={t('errors.FEATURE_DISABLED')} />
      </Wrap>
    );
  }
  if (group.isPending || status.isPending) {
    return (
      <Wrap>
        <LoadingView />
      </Wrap>
    );
  }
  if (!group.data || !status.data) {
    const retry = () => {
      void group.refetch();
      void status.refetch();
    };
    return (
      <Wrap>
        <ErrorView error={group.error ?? status.error} onRetry={retry} />
      </Wrap>
    );
  }

  const s = status.data;
  const groupName = group.data.name;

  if (done) {
    return (
      <Wrap>
        <View style={styles.center} accessibilityLiveRegion="polite">
          <IconTile icon={CircleCheck} hue="accent" size={72} />
          <AppText variant="title" center>
            {t('aiQuestions.done.title', { count: done.count })}
          </AppText>
          <AppText color="textMuted" center>
            {t('aiQuestions.done.body', { group: groupName })}
          </AppText>
          <AppText variant="caption" center>
            {done.paidCoins > 0
              ? t('aiQuestions.done.paid', { price: format(done.paidCoins) })
              : t('aiQuestions.done.free')}
          </AppText>
        </View>
        <View style={[styles.footer, { borderColor: colors.border }]}>
          <PillButton label={t('aiQuestions.done.back')} onPress={() => goToVoting(id)} />
        </View>
      </Wrap>
    );
  }

  if (!s.enabled) {
    return (
      <Wrap>
        <EmptyView icon={AI_ICON} title={t('aiQuestions.title')} body={t('errors.FEATURE_DISABLED')} />
      </Wrap>
    );
  }
  if (group.data.me.role !== 'ADMIN') {
    return (
      <Wrap>
        <EmptyView icon={Lock} hue="sun" title={t('aiQuestions.adminOnly.title')} body={t('aiQuestions.adminOnly.body')} />
      </Wrap>
    );
  }

  if (preview.isPending) {
    return (
      <Wrap>
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={colors.highlight} />
          <AppText variant="title" center>
            {t('aiQuestions.generating.title')}
          </AppText>
          <AppText color="textMuted" center>
            {t('aiQuestions.generating.body')}
          </AppText>
          <AppText variant="caption" center>
            {t('aiQuestions.generating.noCharge')}
          </AppText>
        </View>
      </Wrap>
    );
  }

  const generate = () => {
    // Don't use up a generation for a batch that can't be paid for.
    if (!s.free && balance !== undefined && balance < s.price) {
      insufficient(s.price);
      return;
    }
    preview.mutate();
  };

  if (draft) {
    const kept = draft.questions.filter((q) => !dropped.has(q.key));
    const priceLine = draft.free
      ? t('aiQuestions.review.free')
      : balance !== undefined
        ? t('aiQuestions.review.cost', { price: format(draft.price), balance: format(balance) })
        : t('aiQuestions.review.costOnly', { price: format(draft.price) });

    const run = () => {
      confirmKey.current ??= Crypto.randomUUID();
      confirm.mutate(
        { id, data: { draftId: draft.draftId, keys: kept.map((q) => q.key), idempotencyKey: confirmKey.current } },
        {
          onSuccess: (res) => {
            confirmKey.current = null;
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            applyCoinBalance(qc, res.balance);
            invalidateCoinViews(qc);
            invalidateQuestionViews(qc, id);
            invalidateAiStatus(qc, id);
            setDraft(null);
            setDone({ count: res.questionIds.length, paidCoins: res.paidCoins });
          },
          onError: (err) => {
            // A definite answer from the API ends this attempt; network errors keep the key for the retry.
            if (err instanceof ApiError) confirmKey.current = null;
            const code = getErrorCode(err);
            if (code === 'AI_DRAFT_EXPIRED') {
              setDraft(null);
              setExpired(true);
              invalidateAiStatus(qc, id);
              return;
            }
            if (code === 'INSUFFICIENT_COINS') {
              invalidateCoinViews(qc);
              insufficient(draft.price);
              return;
            }
            if (err instanceof ApiError) invalidateAiStatus(qc, id);
            Alert.alert(t('errors.title'), errorMessage(err));
          },
        },
      );
    };

    const submit = () => {
      if (kept.length === 0) return;
      if (!draft.free && balance !== undefined && balance < draft.price) {
        insufficient(draft.price);
        return;
      }
      confirmAction({
        title: t('aiQuestions.confirm.title', { count: kept.length }),
        message: draft.free
          ? t('aiQuestions.confirm.freeBody', { group: groupName })
          : t('aiQuestions.confirm.body', {
              group: groupName,
              price: format(draft.price),
              balance: balance === undefined ? '…' : format(balance),
            }),
        confirmLabel: t('aiQuestions.confirm.cta'),
        cancelLabel: t('common.cancel'),
        onConfirm: run,
      });
    };

    const regenerate = () =>
      confirmAction({
        title: t('aiQuestions.regenerate.title'),
        message: t('aiQuestions.regenerate.body', { count: s.generationsLeft }),
        confirmLabel: t('aiQuestions.regenerate.cta'),
        cancelLabel: t('common.cancel'),
        onConfirm: generate,
      });

    return (
      <Wrap>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.block}>
            <AppText variant="title">{t('aiQuestions.review.title')}</AppText>
            <AppText color="textMuted">{t('aiQuestions.review.body')}</AppText>
          </View>
          {draft.questions.map((q, i) => (
            <AiDraftCard
              key={q.key}
              question={q}
              index={i}
              kept={!dropped.has(q.key)}
              disabled={confirm.isPending}
              onToggle={(key, keep) =>
                setDropped((prev) => {
                  const next = new Set(prev);
                  if (keep) next.delete(key);
                  else next.add(key);
                  return next;
                })
              }
            />
          ))}
          <View style={styles.block}>
            {s.generationsLeft > 0 ? (
              <PillButton
                variant="ghost"
                size="sm"
                label={t('aiQuestions.regenerate.cta')}
                disabled={confirm.isPending}
                onPress={regenerate}
              />
            ) : null}
            <AppText variant="caption" center>
              {s.generationsLeft > 0
                ? t('aiQuestions.regenerate.hint', { count: s.generationsLeft })
                : t('aiQuestions.regenerate.none')}
            </AppText>
          </View>
        </ScrollView>
        <View style={[styles.footer, { borderColor: colors.border }]}>
          <AppText variant="bodyStrong" center>
            {t('aiQuestions.review.keeping', { kept: kept.length, total: draft.questions.length })}
          </AppText>
          <AppText variant="caption" center>
            {priceLine}
            {draft.free ? '' : ` · ${t('aiQuestions.review.perBatch')}`}
          </AppText>
          <PillButton
            label={kept.length > 0 ? t('aiQuestions.review.submit', { count: kept.length }) : t('aiQuestions.review.keepOne')}
            disabled={kept.length === 0}
            loading={confirm.isPending}
            onPress={submit}
          />
        </View>
      </Wrap>
    );
  }

  return <Intro status={s} balance={balance} expired={expired} error={preview.error} onGenerate={generate} />;
}

function Wrap({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: t('aiQuestions.title') }} />
      {children}
    </Screen>
  );
}

type IntroProps = {
  status: AiQuestionsStatus;
  balance: number | undefined;
  expired: boolean;
  error: unknown;
  onGenerate: () => void;
};

function Intro({ status, balance, expired, error, onGenerate }: IntroProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const format = useFormatCoins();
  const errorMessage = useErrorMessage();
  const canGenerate = status.generationsLeft > 0;
  const showError = !!error && getErrorCode(error) !== 'INSUFFICIENT_COINS';

  const sent = ['groupName', 'nicknames', 'tone', 'ownQuestions'] as const;
  const notSent = ['votes', 'chat', 'photos', 'emails'] as const;

  return (
    <Wrap>
      <ScrollView contentContainerStyle={styles.content}>
        {expired ? (
          <Card tone="sunSoft" borderTone="sun">
            <AppText variant="bodyStrong">{t('aiQuestions.expired.title')}</AppText>
            <AppText variant="caption" color="text">
              {t('aiQuestions.expired.body')}
            </AppText>
          </Card>
        ) : null}

        <View style={styles.hero}>
          <IconTile icon={AI_ICON} hue="primary" size={64} />
          <AppText variant="title" center>
            {t('aiQuestions.intro.title')}
          </AppText>
          <AppText color="textMuted" center>
            {t('aiQuestions.intro.body', { count: status.batchSize })}
          </AppText>
        </View>

        <Card>
          <Fact
            icon={Coins}
            title={
              status.free ? t('aiQuestions.intro.priceFree') : t('aiQuestions.intro.price', { price: format(status.price) })
            }
            body={
              status.free
                ? t('aiQuestions.intro.priceFreeHint')
                : balance !== undefined
                  ? t('aiQuestions.intro.priceHintBalance', { balance: format(balance) })
                  : t('aiQuestions.intro.priceHint')
            }
          />
          <Fact
            icon={CalendarClock}
            title={
              canGenerate ? t('aiQuestions.intro.left', { count: status.generationsLeft }) : t('aiQuestions.intro.leftNone')
            }
            body={t('aiQuestions.intro.leftHint')}
          />
          <Fact icon={MessageSquarePlus} title={t('aiQuestions.intro.where')} body={t('aiQuestions.intro.whereHint')} />
        </Card>

        <Card tone="skySoft" borderTone="sky">
          <View style={styles.privacyHead}>
            <IconTile icon={ShieldCheck} hue="sky" tone="solid" size={40} />
            <AppText variant="heading" style={styles.flex}>
              {t('aiQuestions.privacy.title')}
            </AppText>
          </View>
          <AppText variant="bodyStrong">{t('aiQuestions.privacy.sentTitle')}</AppText>
          {sent.map((k) => (
            <AppText key={k} color="text">
              {`• ${t(`aiQuestions.privacy.sent.${k}`)}`}
            </AppText>
          ))}
          <AppText variant="bodyStrong">{t('aiQuestions.privacy.notSentTitle')}</AppText>
          {notSent.map((k) => (
            <AppText key={k} color="text">
              {`• ${t(`aiQuestions.privacy.notSent.${k}`)}`}
            </AppText>
          ))}
          <AppText variant="caption" color="text">
            {t('aiQuestions.privacy.note')}
          </AppText>
        </Card>

        {showError ? (
          <View style={styles.error} accessibilityLiveRegion="polite">
            <Icon icon={TriangleExclamationPoint} size={18} color={colors.danger} />
            <AppText color="danger" style={styles.flex}>
              {errorMessage(error)}
            </AppText>
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { borderColor: colors.border }]}>
        <AppText variant="caption" center>
          {canGenerate ? t('aiQuestions.intro.noCharge') : t('aiQuestions.intro.leftNoneHint')}
        </AppText>
        <PillButton
          label={t('aiQuestions.intro.cta', { count: status.batchSize })}
          disabled={!canGenerate}
          onPress={onGenerate}
        />
      </View>
    </Wrap>
  );
}

function Fact({ icon, title, body }: { icon: IconComponent; title: string; body: string }) {
  return (
    <View style={styles.fact}>
      <IconTile icon={icon} hue="primary" size={40} />
      <View style={styles.factTexts}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption">{body}</AppText>
      </View>
    </View>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 32,
  },
  hero: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  block: {
    gap: 8,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  factTexts: {
    flex: 1,
    gap: 2,
  },
  privacyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
