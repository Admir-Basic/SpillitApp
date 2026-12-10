import { router, Stack, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useGetGroupRecap } from '@/api/generated/endpoints/recaps/recaps';
import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { formatPeriod } from '@/features/recap/format';
import { buildRecapSlides } from '@/features/recap/RecapSlides';
import { ShareWordmark } from '@/features/share/ShareWordmark';
import { type ShareTarget, useShareImage } from '@/features/share/shareImage';
import { alpha, linearGradient, onGradient, useTheme } from '@/theme';

/** How long one slide stays before auto-advancing. */
const SLIDE_MS = 5_000;

function Segment({ index, current, progress, color, track }: {
  index: number;
  current: number;
  progress: SharedValue<number>;
  color: string;
  track: string;
}) {
  const { radii } = useTheme();
  const fill = useAnimatedStyle(() => ({
    width: `${index < current ? 100 : index > current ? 0 : progress.value * 100}%`,
  }));
  return (
    <View style={[styles.segment, { backgroundColor: track, borderRadius: radii.pill }]}>
      <Animated.View style={[styles.segmentFill, { backgroundColor: color, borderRadius: radii.pill }, fill]} />
    </View>
  );
}

/**
 * Monthly recap (PLAN §3.4) as stories: progress segments, tap right/left = next/back, auto-advance every 5 s
 * (off with a screen reader), long press pauses, X closes. Each slide can be shared as an image (the captured frame
 * carries the Spillit wordmark).
 */
export default function RecapScreen() {
  const { id = '', recapId = '' } = useLocalSearchParams<{ id: string; recapId: string }>();
  const { t, i18n } = useTranslation();
  const { colors, radii, hue: getHue } = useTheme();
  const recap = useGetGroupRecap(id, recapId);
  const { share, sharing } = useShareImage();
  const frameRef = useRef<ShareTarget>(null);

  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [screenReader, setScreenReader] = useState(false);
  const progress = useSharedValue(0);
  const shownIndex = useRef(-1);

  const stops = useMemo(() => [colors.primaryDeep, colors.primary] as const, [colors.primaryDeep, colors.primary]);
  const fg = onGradient(stops);
  const data = recap.data;
  const period = data ? formatPeriod(data.periodStart, data.periodEnd, i18n.language) : '';
  const slides = useMemo(() => (data ? buildRecapSlides(data, { fg, period, t }) : []), [data, fg, period, t]);
  const count = slides.length;
  const slide = slides[Math.min(index, count - 1)];

  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setScreenReader);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader);
    return () => sub.remove();
  }, []);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/group/[id]', params: { id } });
  }, [id]);

  const next = useCallback(() => {
    if (index >= count - 1) close();
    else setIndex(index + 1);
  }, [index, count, close]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  const paused = held || sharing || screenReader;

  // Progress of the current slide; continues where it stopped after a pause, restarts on a new slide.
  useEffect(() => {
    if (count === 0) return;
    if (shownIndex.current !== index) {
      shownIndex.current = index;
      progress.value = 0;
    }
    if (paused) {
      cancelAnimation(progress);
      return;
    }
    const remaining = Math.max(0, (1 - progress.value) * SLIDE_MS);
    progress.value = withTiming(1, { duration: remaining, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(next)();
    });
    return () => cancelAnimation(progress);
  }, [index, paused, count, next, progress]);

  if (recap.isPending) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: false }} />
        <LoadingView />
      </Screen>
    );
  }
  if (!data || !slide) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.errorClose}>
          <IconButton icon={X} label={t('common.close')} onPress={close} />
        </View>
        <ErrorView error={recap.error} onRetry={() => void recap.refetch()} />
      </Screen>
    );
  }

  const h = getHue(slide.hue);

  return (
    <Screen style={{ backgroundColor: colors.bg }}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.top}>
        <View style={styles.segments} accessibilityLabel={t('recap.progress', { current: index + 1, total: count })}>
          {slides.map((s, i) => (
            <Segment key={s.key} index={i} current={index} progress={progress} color={colors.highlight} track={colors.surfaceAlt} />
          ))}
        </View>
        <IconButton icon={X} label={t('common.close')} onPress={close} />
      </View>

      <View style={styles.stage}>
        {/* Captured for sharing — everything inside ends up in the image. */}
        <View
          ref={frameRef}
          collapsable={false}
          style={[
            styles.frame,
            { backgroundColor: colors.primaryDeep, backgroundImage: linearGradient(stops, 160), borderRadius: radii.card },
          ]}
        >
          <View style={[styles.blob, styles.blobTop, { backgroundColor: alpha(h.fill, 0.28) }]} />
          <View style={[styles.blob, styles.blobBottom, { backgroundColor: alpha(colors.pink, 0.22) }]} />
          <AppText variant="label" numberOfLines={1} style={{ color: fg }}>
            {data.groupName} · {period}
          </AppText>
          <View key={slide.key} style={styles.content} accessible accessibilityLabel={slide.label}>
            {slide.content}
          </View>
          <ShareWordmark color={fg} />
        </View>

        {/* Tap zones over the frame (not captured): left = back, right = next; hold = pause. */}
        <View style={StyleSheet.absoluteFill}>
          <View style={styles.zones}>
            <Pressable
              style={styles.zoneBack}
              accessibilityRole="button"
              accessibilityLabel={t('recap.previous')}
              onPress={prev}
              onLongPress={() => setHeld(true)}
              onPressOut={() => setHeld(false)}
              delayLongPress={220}
            />
            <Pressable
              style={styles.zoneNext}
              accessibilityRole="button"
              accessibilityLabel={index === count - 1 ? t('common.close') : t('recap.next')}
              onPress={next}
              onLongPress={() => setHeld(true)}
              onPressOut={() => setHeld(false)}
              delayLongPress={220}
            />
          </View>
        </View>
      </View>

      <View style={styles.bottom}>
        <PillButton
          label={t('share.cta')}
          variant="accent"
          loading={sharing}
          accessibilityHint={t('share.slideHint')}
          onPress={() => void share(frameRef, t('share.recapTitle', { group: data.groupName }))}
        />
        <AppText variant="caption" center>
          {t('recap.hint')}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  segments: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 4,
    overflow: 'hidden',
  },
  segmentFill: {
    height: '100%',
  },
  stage: {
    flex: 1,
    marginHorizontal: 16,
  },
  frame: {
    flex: 1,
    padding: 24,
    gap: 16,
    overflow: 'hidden',
  },
  content: {
    flex: 1,
  },
  blob: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  blobTop: {
    top: -110,
    right: -90,
  },
  blobBottom: {
    bottom: -130,
    left: -110,
  },
  zones: {
    flex: 1,
    flexDirection: 'row',
  },
  zoneBack: {
    flex: 3,
  },
  zoneNext: {
    flex: 7,
  },
  bottom: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 8,
  },
  errorClose: {
    alignItems: 'flex-end',
    padding: 16,
  },
});
