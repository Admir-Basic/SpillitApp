import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useGetGroupRecap } from '@/api/generated/endpoints/recaps/recaps';
import { formatPeriod } from '@/features/recap/format';
import { buildRecapSlides } from '@/features/recap/RecapSlides';
import { RecapStories, RecapStoriesState, useRecapStage } from '@/features/recap/RecapStories';

/**
 * Monthly recap (PLAN §3.4) as stories — the player itself (segments, taps, auto-advance, share as image) is
 * `RecapStories`, shared with the year in review.
 */
export default function RecapScreen() {
  const { id = '', recapId = '' } = useLocalSearchParams<{ id: string; recapId: string }>();
  const { t, i18n } = useTranslation();
  const recap = useGetGroupRecap(id, recapId);
  const { fg } = useRecapStage();

  const data = recap.data;
  const period = data ? formatPeriod(data.periodStart, data.periodEnd, i18n.language) : '';
  const slides = useMemo(() => (data ? buildRecapSlides(data, { fg, period, t }) : []), [data, fg, period, t]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/group/[id]', params: { id } });
  }, [id]);

  if (!data || slides.length === 0) {
    return (
      <RecapStoriesState pending={recap.isPending} error={recap.error} onRetry={() => void recap.refetch()} onClose={close} />
    );
  }

  return (
    <RecapStories
      slides={slides}
      caption={`${data.groupName} · ${period}`}
      shareTitle={t('share.recapTitle', { group: data.groupName })}
      onClose={close}
    />
  );
}
