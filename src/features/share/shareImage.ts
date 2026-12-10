import * as Sharing from 'expo-sharing';
import { useCallback, useState, type ComponentRef, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { showToast } from '@/components/Toast';

/** Ref to the native view to capture (`useRef<ShareTarget>(null)`). */
export type ShareTarget = ComponentRef<typeof View>;

/**
 * "Share as image" (PLAN §3.4 recap slides, §5.3 results): captures a view (react-native-view-shot, PNG temp file) and
 * opens the system share sheet (expo-sharing). The captured view must carry the Spillit wordmark itself and must be
 * a plain native view (`collapsable={false}`).
 */
export function useShareImage() {
  const { t } = useTranslation();
  const [sharing, setSharing] = useState(false);

  const share = useCallback(
    async (ref: RefObject<ShareTarget | null>, dialogTitle: string): Promise<void> => {
      if (sharing || !ref.current) return;
      setSharing(true);
      try {
        if (!(await Sharing.isAvailableAsync())) {
          showToast(t('share.unavailable'));
          return;
        }
        const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle });
      } catch {
        showToast(t('share.failed'));
      } finally {
        setSharing(false);
      }
    },
    [sharing, t],
  );

  return { share, sharing };
}
