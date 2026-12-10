import { Stack } from 'expo-router';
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

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { ShareWordmark } from '@/features/share/ShareWordmark';
import { type ShareTarget, useShareImage } from '@/features/share/shareImage';
import { alpha, linearGradient, onGradient, useTheme } from '@/theme';

import type { RecapSlide } from './RecapSlides';

/** How long one slide stays before auto-advancing. */
const SLIDE_MS = 5_000;

/** Gradient of the stories frame + the contrast-safe text color on it (slides are built with this `fg`). */
export function useRecapStage() {
  const { colors } = useTheme();
  const stops = useMemo(() => [colors.primaryDeep, colors.primary] as const, [colors.primaryDeep, colors.primary]);
  return { stops, fg: onGradient(stops) };
}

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

/** Loading / error state of a stories screen (no header, X to leave). */
export function RecapStoriesState({ pending, error, onRetry, onClose }: {
  pending: boolean;
  error: unknown;
  onRetry: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      {pending ? (
        <LoadingView />
      ) : (
        <>
          <View style={styles.errorClose}>
            <IconButton icon={X} label={t('common.close')} onPress={onClose} />
          </View>
          <ErrorView error={error} onRetry={onRetry} />
        </>
      )}
    </Screen>
  );
}

type Props = {
  /** At least one slide. */
  slides: RecapSlide[];
  /** Small line on top of every slide (also in the shared image), e.g. "Group · 1 Nov – 30 Nov 2026". */
  caption: string;
  /** Title of the system share dialog. */
  shareTitle: string;
  onClose: () => void;
};

/**
 * Stories player shared by the monthly recap (PLAN §3.4) and the year in review (§3.16): progress segments, tap
 * right/left = next/back, auto-advance every 5 s (off with a screen reader), long press pauses, X closes. Each slide
 * can be shared as an image (the captured frame carries the Spillit wordmark; no progress, X or buttons).
 */
export function RecapStories({ slides, caption, shareTitle, onClose }: Props) {
  const { t } = useTranslation();
  const { colors, radii, hue: getHue } = useTheme();
  const { stops, fg } = useRecapStage();
  const { share, sharing } = useShareImage();
  const frameRef = useRef<ShareTarget>(null);

  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [screenReader, setScreenReader] = useState(false);
  const progress = useSharedValue(0);
  const shownIndex = useRef(-1);

  const count = slides.length;
  const slide = slides[Math.min(index, count - 1)];

  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setScreenReader);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader);
    return () => sub.remove();
  }, []);

  const next = useCallback(() => {
    if (index >= count - 1) onClose();
    else setIndex(index + 1);
  }, [index, count, onClose]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  const paused = held || sharing || screenReader;

  // Progress of the current slide; continues where it stopped after a pause, restarts on a new slide.
  useEffect(() => {
    if (count === 0) return;
    // Read the start point before resetting: a `.value` write is applied on the UI thread, so reading it back
    // right away can still return 1 (the finished previous slide) → 0 ms timing → every slide skipped → closed.
    let from = progress.value;
    if (shownIndex.current !== index) {
      shownIndex.current = index;
      from = 0;
    }
    if (paused) {
      cancelAnimation(progress);
      progress.value = from;
      return;
    }
    progress.value = from;
    const remaining = Math.max(0, (1 - from) * SLIDE_MS);
    progress.value = withTiming(1, { duration: remaining, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(next)();
    });
    return () => cancelAnimation(progress);
  }, [index, paused, count, next, progress]);

  if (!slide) return null;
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
        <IconButton icon={X} label={t('common.close')} onPress={onClose} />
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
            {caption}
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
          onPress={() => void share(frameRef, shareTitle)}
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
