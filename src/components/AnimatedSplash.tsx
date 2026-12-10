import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import * as SplashScreen from 'expo-splash-screen';

import { fontFamily } from '@/theme/typography';
import { palette } from '@/theme/tokens';

import { MARK, MARK_CENTER } from './Logo';

/**
 * Takes over from the static native splash (app.config.ts: mark 120 dp wide, centred, on palette.dark.bg) with the
 * exact same picture, then animates it: the bubble pops, the eyes glance left/right ("did you hear…?"), the tea drop
 * drips, the wordmark slides in — and the whole overlay zooms/fades into the app. ~1.8 s; reduced motion = fade only.
 * Brand colors are fixed (palette.dark) in both themes, like the native splash.
 */
const SIZE = 120; // = expo-splash-screen imageWidth
const SCALE = 0.94; // = VARIANTS.splash in scripts/brand.mjs
const VIEWBOX = '0 0 1024 1024';
const PLACE = `translate(512 512) scale(${SCALE}) translate(${-MARK_CENTER.x} ${-MARK_CENTER.y})`;
const brand = palette.dark;
const EXIT_AT = 1500;

/** One layer of the mark, positioned exactly like the native splash image. */
function Layer({ children }: { children: React.ReactNode }) {
  return (
    <Svg width={SIZE} height={SIZE} viewBox={VIEWBOX} style={StyleSheet.absoluteFill}>
      <G transform={PLACE}>{children}</G>
    </Svg>
  );
}

const ease = Easing.bezier(0.33, 1, 0.68, 1);

export function AnimatedSplash({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();

  const bubble = useSharedValue(1);
  const eyes = useSharedValue(0);
  const drip = useSharedValue(0); // 0 → 1: the drop falls and fades
  const regrow = useSharedValue(1); // new drop growing back in place
  const word = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    const finish = withDelay(
      reduced ? 250 : EXIT_AT,
      withTiming(1, { duration: 380, easing: Easing.in(Easing.cubic) }, (ok) => {
        if (ok) runOnJS(onDone)();
      }),
    );
    if (reduced) {
      word.value = 1;
      exit.value = finish;
      return;
    }
    bubble.value = withSequence(
      withTiming(0.86, { duration: 140, easing: Easing.out(Easing.quad) }),
      withSpring(1, { damping: 7, stiffness: 260, mass: 0.7 }),
    );
    eyes.value = withDelay(
      280,
      withSequence(
        withTiming(-1, { duration: 160, easing: ease }),
        withDelay(260, withTiming(1, { duration: 220, easing: ease })),
        withDelay(240, withTiming(0, { duration: 160, easing: ease })),
      ),
    );
    drip.value = withDelay(200, withTiming(1, { duration: 620, easing: Easing.in(Easing.quad) }));
    regrow.value = withDelay(180, withSequence(withTiming(0, { duration: 1 }), withDelay(560, withSpring(1, { damping: 9 }))));
    word.value = withDelay(320, withTiming(1, { duration: 420, easing: ease }));
    exit.value = finish;
  }, [bubble, drip, eyes, exit, onDone, reduced, regrow, word]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + exit.value * 0.45 }] }));
  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bubble.value }, { rotate: `${(1 - bubble.value) * -40}deg` }],
  }));
  const eyesStyle = useAnimatedStyle(() => ({ transform: [{ translateX: eyes.value * 3.5 }] }));
  const dripStyle = useAnimatedStyle(() => ({
    opacity: 1 - drip.value,
    transform: [{ translateY: drip.value * 26 }, { scaleY: 1 + drip.value * 0.25 }],
  }));
  // The drop sits at the bottom-left of the box; grow it from there.
  const regrowStyle = useAnimatedStyle(() => ({
    opacity: drip.value > 0.05 ? 1 : 0,
    transform: [
      { translateX: -30 },
      { translateY: 36 },
      { scale: regrow.value },
      { translateX: 30 },
      { translateY: -36 },
    ],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value * (1 - exit.value),
    transform: [{ translateY: (1 - word.value) * 12 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.root, overlayStyle]}
      // Hide the native splash only once this identical frame is on screen (no flash between the two).
      onLayout={() => void SplashScreen.hideAsync()}
    >
      <Animated.View style={[styles.mark, markStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, regrowStyle]}>
          <Layer>
            <Path d={MARK.drop} fill={brand.pink} />
          </Layer>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, dripStyle]}>
          <Layer>
            <Path d={MARK.drop} fill={brand.pink} />
          </Layer>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, bubbleStyle]}>
          <Layer>
            <Path d={MARK.bubble} fill={brand.accent} />
          </Layer>
          <Animated.View style={[StyleSheet.absoluteFill, eyesStyle]}>
            <Layer>
              {MARK.eyes.map((e) => (
                <Ellipse key={e.cx} {...e} fill={brand.onLight} />
              ))}
              {MARK.sparkles.map((s) => (
                <Circle key={s.cx} {...s} fill={brand.onDark} />
              ))}
            </Layer>
          </Animated.View>
        </Animated.View>
      </Animated.View>
      <View style={styles.wordSlot}>
        <Animated.Text style={[styles.word, wordStyle]}>{t('common.appName')}</Animated.Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: brand.bg,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    elevation: 1000,
  },
  mark: {
    width: SIZE,
    height: SIZE,
  },
  // Absolutely placed under the centred mark so the mark never moves (it must match the native splash).
  wordSlot: {
    position: 'absolute',
    top: '50%',
    marginTop: SIZE / 2 + 12,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  word: {
    fontFamily: fontFamily.displayExtraBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.5,
    color: brand.highlight,
  },
});
