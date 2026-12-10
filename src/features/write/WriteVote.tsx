import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { getErrorCode, useErrorMessage } from '@/api/errors';
import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { TextField } from '@/components/TextField';
import { useAppConfig } from '@/hooks/useAppConfig';

type Props = {
  question: Question;
  submitting: boolean;
  error: unknown;
  /** Undefined where written answers aren't supported (e.g. the quick game) — the send button stays disabled. */
  onSubmit?: (text: string) => void;
};

/**
 * Vote state of a WRITE question (PLAN.md §3.14): one multiline field (limit from `limits.writeAnswerMaxLength`),
 * a note that answers are revealed after sending and can't be edited, and "Send". No prediction row.
 */
export function WriteVote({ question, submitting, error, onSubmit }: Props) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const { limits } = useAppConfig();
  const [text, setText] = useState('');
  const trimmed = text.trim();
  // Until the config is loaded there is no client-side limit — the server validates the length either way.
  const maxLength = limits?.writeAnswerMaxLength;

  // INVALID_CHOICE here means "empty or too long" — the generic "pick again" message would make no sense.
  const message = error
    ? getErrorCode(error) === 'INVALID_CHOICE'
      ? t('write.vote.invalid')
      : errorMessage(error)
    : null;

  return (
    <View style={styles.wrap}>
      <TextField
        label={t('write.vote.label')}
        placeholder={t('write.vote.placeholder')}
        value={text}
        onChangeText={setText}
        maxLength={maxLength}
        editable={!submitting}
        multiline
        autoCapitalize="sentences"
        textAlignVertical="top"
      />
      {message ? (
        <AppText color="danger" center>
          {message}
        </AppText>
      ) : null}
      {/* Right under the field so it stays above the keyboard on Android (edge-to-edge doesn't resize the window). */}
      <PillButton
        label={t('write.vote.send')}
        disabled={trimmed.length === 0 || !onSubmit || (maxLength !== undefined && trimmed.length > maxLength)}
        loading={submitting}
        onPress={() => onSubmit?.(trimmed)}
      />
      <AppText variant="caption" center>
        {question.isAnonymous ? t('write.vote.hintAnonymous') : t('write.vote.hint')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
});
