import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Hourglass } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import { useGetPhotoChallenge } from '@/api/generated/endpoints/photo/photo';
import type { PhotoSubmission } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { celebrate } from '@/components/Confetti';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateView';
import { AFTER_SHEET_MS, isPhotoOpen, mineFirst, rankSubmissions, submittedMembers } from '@/features/photo/photo';
import { PhotoGrid } from '@/features/photo/PhotoGrid';
import { PhotoHeader, PhotoMembersRow } from '@/features/photo/PhotoHeader';
import { PhotoResults } from '@/features/photo/PhotoResults';
import { PhotoShareSheet } from '@/features/photo/PhotoShareSheet';
import { PhotoSubmitPanel } from '@/features/photo/PhotoSubmitPanel';
import { PhotoViewer } from '@/features/photo/PhotoViewer';
import { usePhotoActions } from '@/features/photo/usePhotoActions';
import { usePhotoUpload } from '@/features/photo/usePhotoUpload';
import { useGroupLive, useLivePollInterval } from '@/features/realtime/hooks';
import { ReportSheet, type ReportTarget } from '@/features/report/ReportSheet';
import { confirmAction } from '@/hooks/useAlertError';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { useNow } from '@/lib/time';
import { useSessionStore } from '@/stores/session';
import { useTheme } from '@/theme';

/** Fallback poll while the socket is down (`photo:updated` normally drives every change). */
const POLL_MS = 60_000;
/** The worker closes the challenge a moment after `closesAt` — ask once more shortly after it. */
const AFTER_CLOSE_MS = 4_000;

/** Challenges whose win was already celebrated in this app session (re-opening the screen doesn't fire again). */
const celebrated = new Set<string>();

/**
 * Weekly photo challenge (PLAN §3.13) — one screen driven by the challenge state:
 * OPEN without my photo → add one (the others stay locked) · OPEN with my photo → grid + one changeable vote ·
 * CLOSED → winner + every photo ranked. Live via `photo:updated` (group room) → refetch.
 */
export default function PhotoChallengeScreen() {
  const { id = '', challengeId = '' } = useLocalSearchParams<{ id: string; challengeId: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const myId = useSessionStore((s) => s.user?.id);
  useGroupLive(id);
  const interval = useLivePollInterval(POLL_MS);
  const query = useGetPhotoChallenge(id, challengeId, {
    query: {
      enabled: !!id && !!challengeId,
      refetchInterval: (q) => (q.state.data?.status === 'CLOSED' ? false : interval),
    },
  });
  const { refetch } = query;
  useRefreshOnFocus(refetch);
  const data = query.data;
  // Member list (who already sent a photo) and the group name for the share card; usually cached by the group screen.
  const group = useGetGroup(id, { query: { enabled: !!id } });
  const now = useNow(30_000);

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const upload = usePhotoUpload(data);
  const actions = usePhotoActions(data, { onClosedLate: () => setViewerOpen(false) });

  // Closing time passed while the screen is open → fetch the results once (socket / poll cover the rest).
  const status = data?.status;
  const closesAt = data?.closesAt;
  useEffect(() => {
    if (status !== 'OPEN' || !closesAt) return;
    const wait = Date.parse(closesAt) - Date.now() + AFTER_CLOSE_MS;
    if (wait <= 0 || wait > 24 * 3_600_000) return;
    const timer = setTimeout(() => void refetch(), wait);
    return () => clearTimeout(timer);
  }, [status, closesAt, refetch]);

  // Confetti + haptic the first time I see that my photo won.
  const won = status === 'CLOSED' && !!myId && data?.winner?.member.userId === myId;
  useEffect(() => {
    if (!won || celebrated.has(challengeId)) return;
    celebrated.add(challengeId);
    celebrate();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [won, challengeId]);

  const header = <Stack.Screen options={{ title: t('photo.title') }} />;
  const backToGroup = () => router.dismissTo({ pathname: '/group/[id]', params: { id, tab: 'voting' } });

  if (query.isPending) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <LoadingView />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <ErrorView error={query.error} onRetry={() => void refetch()} />
        <View style={styles.footer}>
          <PillButton variant="ghost" label={t('photo.backToGroup')} onPress={backToGroup} />
        </View>
      </Screen>
    );
  }

  const closed = data.status === 'CLOSED';
  const open = isPhotoOpen(data, now);
  const photos = closed ? rankSubmissions(data.submissions) : mineFirst(data.submissions);
  const others = photos.filter((p) => !p.isMine).length;

  const openViewer = (submission: PhotoSubmission) => {
    setViewerId(submission.id);
    setViewerOpen(true);
  };
  /** Viewer → another modal / alert: only after the viewer is gone (iOS can't stack modals). */
  const afterViewer = (next: () => void) => {
    setViewerOpen(false);
    setTimeout(next, AFTER_SHEET_MS);
  };

  return (
    <Screen edges={['bottom']}>
      {header}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching || actions.removing}
            onRefresh={() => void refetch()}
            tintColor={colors.highlight}
            colors={[colors.primary]}
          />
        }
      >
        <PhotoHeader challenge={data} now={now} />

        {closed ? (
          <PhotoResults challenge={data} onOpen={openViewer} onShare={() => setShareOpen(true)} />
        ) : !open && !data.mySubmission ? (
          // Past the closing time, results not published yet: nothing can be sent any more.
          <EmptyView compact icon={Hourglass} hue="sun" title={t('photo.closingTitle')} body={t('photo.closingBody')} />
        ) : !data.mySubmission ? (
          <PhotoSubmitPanel
            challenge={data}
            sent={submittedMembers(group.data?.members ?? [], data.notSubmitted)}
            upload={upload}
          />
        ) : (
          <>
            <AppText color="textMuted">
              {others === 0
                ? t('photo.vote.waiting')
                : data.myVote
                  ? t('photo.vote.done')
                  : data.canVote && open
                    ? t('photo.vote.hint')
                    : t('photo.vote.closing')}
            </AppText>
            <PhotoGrid photos={photos} myVote={data.myVote} onOpen={openViewer} />
            <PhotoMembersRow title={t('photo.members.waiting')} members={data.notSubmitted} />
          </>
        )}
      </ScrollView>

      <PhotoViewer
        visible={viewerOpen}
        photos={photos}
        startId={viewerId}
        open={open}
        canVote={data.canVote}
        myVote={data.myVote}
        votingId={actions.votingId}
        onVote={actions.vote}
        onClose={() => setViewerOpen(false)}
        onReport={(submission) =>
          afterViewer(() => setReportTarget({ type: 'PHOTO', id: submission.id, name: submission.member.nickname }))
        }
        onReplace={() => afterViewer(upload.openSourceSheet)}
        onDelete={() =>
          afterViewer(() =>
            confirmAction({
              title: t('photo.delete.title'),
              message: t('photo.delete.body'),
              confirmLabel: t('photo.delete.confirm'),
              cancelLabel: t('common.cancel'),
              destructive: true,
              onConfirm: actions.remove,
            }),
          )
        }
      />
      {upload.sheets}
      <ReportSheet key={reportTarget?.id ?? 'none'} groupId={id} target={reportTarget} onClose={() => setReportTarget(null)} />
      {closed ? (
        <PhotoShareSheet visible={shareOpen} onClose={() => setShareOpen(false)} challenge={data} groupName={group.data?.name ?? ''} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 20,
  },
  footer: {
    padding: 20,
  },
});
