import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useErrorMessage } from '@/api/errors';

import { AppText } from './AppText';
import { PillButton } from './PillButton';
import { Sheet } from './Sheet';
import { TextField } from './TextField';

type Props = {
  visible: boolean;
  title: string;
  initialValue: string;
  maxLength?: number;
  placeholder?: string;
  onClose: () => void;
  /** Should throw on failure; the error is shown inside the sheet. */
  onSubmit: (value: string) => Promise<unknown>;
};

/** Cross-platform text prompt (Alert.prompt is iOS-only). Remount with a `key` to reset. */
export function TextPromptSheet({ visible, title, initialValue, maxLength, placeholder, onClose, onSubmit }: Props) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const trimmed = value.trim();

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <TextField
        value={value}
        onChangeText={setValue}
        maxLength={maxLength}
        placeholder={placeholder}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => trimmed && void submit()}
      />
      {error ? <AppText color="danger">{errorMessage(error)}</AppText> : null}
      <View style={styles.actions}>
        <PillButton label={t('common.save')} onPress={() => void submit()} disabled={!trimmed} loading={busy} />
        <PillButton variant="ghost" label={t('common.cancel')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 10,
  },
});
