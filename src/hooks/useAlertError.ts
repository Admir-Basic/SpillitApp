import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { useErrorMessage } from '@/api/errors';

/** Shows a failed mutation as a native alert. */
export function useAlertError(): (error: unknown) => void {
  const { t } = useTranslation();
  const message = useErrorMessage();
  return (error) => Alert.alert(t('errors.title'), message(error));
}

/** Native confirm dialog. */
export function confirmAction(opts: {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  Alert.alert(opts.title, opts.message, [
    { text: opts.cancelLabel, style: 'cancel' },
    { text: opts.confirmLabel, style: opts.destructive ? 'destructive' : 'default', onPress: opts.onConfirm },
  ]);
}
