import { useTranslation } from 'react-i18next';

import { TextPromptSheet } from '@/components/TextPromptSheet';
import { showToast } from '@/components/Toast';
import { env } from '@/config/env';

import { saveApiUrl } from './auth';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** After saving (e.g. retry the session on the error screen). */
  onSaved?: () => void;
};

/** Test builds only: change the API server address (e.g. http://192.168.1.20:4000). Empty = built-in address. */
export function ApiServerSheet({ visible, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  if (env.isProduction) return null;
  return (
    <TextPromptSheet
      visible={visible}
      title={t('devServer.title')}
      initialValue={env.apiUrl}
      placeholder={env.defaultApiUrl}
      maxLength={80}
      onClose={onClose}
      onSubmit={async (value) => {
        try {
          await saveApiUrl(value === env.defaultApiUrl ? null : value);
          showToast(t('devServer.saved'));
          onSaved?.();
        } catch {
          showToast(t('devServer.invalid'));
          throw new Error('invalid');
        }
      }}
    />
  );
}
