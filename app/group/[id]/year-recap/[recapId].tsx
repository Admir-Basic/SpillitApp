import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useGetGroupYearRecap } from '@/api/generated/endpoints/recaps/recaps';
import { RecapStories, RecapStoriesState, useRecapStage } from '@/features/recap/RecapStories';
import { buildYearRecapSlides } from '@/features/recap/YearRecapSlides';

/**
 * Year in review (PLAN §3.16) — the same stories player and share-as-image as the monthly recap: intro
 * "<Group> in <year>", one slide per non-null stat, outro. Flag off → FEATURE_DISABLED → error state with X.
 */
export default function YearRecapScreen() {
  const { id = '', recapId = '' } = useLocalSearchParams<{ id: string; recapId: string }>();
  const { t, i18n } = useTranslation();
  const recap = useGetGroupYearRecap(id, recapId);
  const { fg } = useRecapStage();

  const data = recap.data;
  const slides = useMemo(
    () => (data ? buildYearRecapSlides(data, { fg, t, locale: i18n.language }) : []),
    [data, fg, t, i18n.language],
  );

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
      caption={`${data.groupName} · ${data.year}`}
      shareTitle={t('yearRecap.shareTitle', { group: data.groupName, year: data.year })}
      onClose={close}
    />
  );
}
