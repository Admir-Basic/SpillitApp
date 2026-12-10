import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { create } from 'zustand';

import { useTheme } from '@/theme';

/**
 * Lightweight confetti burst (Reanimated only, ~26 views driven by ONE shared value on the UI thread).
 * Fire-and-forget: `celebrate()` from anywhere → `<ConfettiHost />` (root layout) plays one burst over the app.
 * Reduced motion → nothing is drawn (callers keep their haptic). Pointer events pass through.
 */

const PIECES = 26;
const DURATION_MS = 1700;
/** px / s² — pieces arc up, then fall. */
const GRAVITY = 1500;

type ConfettiState = { burst: number; active: boolean };
const useConfettiStore = create<ConfettiState>()(() => ({ burst: 0, active: false }));

/** Plays one confetti burst over the whole screen (no-op with reduced motion). */
export function celebrate(): void {
  useConfettiStore.setState((s) => ({ burst: s.burst + 1, active: true }));
}

/** Mounted once in the root layout, above the navigator. */
export function ConfettiHost() {
  const { burst, active } = useConfettiStore();
  const reduced = useReducedMotion();
  if (!active || reduced) return null;
  return <Confetti key={burst} onDone={finishBurst} />;
}

function finishBurst(): void {
  useConfettiStore.setState({ active: false });
}

type Piece = {
  vx: number;
  vy: number;
  spin: number;
  size: number;
  round: boolean;
  color: string;
  delay: number;
};

/** Random spread: computed once per burst (state initializer), never during the animation. */
function makePieces(colors: string[], width: number): Piece[] {
  const speed = Math.max(700, width * 2.1);
  return Array.from({ length: PIECES }, (_, i) => {
    // Fan upwards: -160°..-20° around the vertical.
    const angle = (-160 + Math.random() * 140) * (Math.PI / 180);
    const v = speed * (0.55 + Math.random() * 0.45);
    return {
      vx: Math.cos(angle) * v * 0.6,
      vy: Math.sin(angle) * v,
      spin: (Math.random() - 0.5) * 1440,
      size: 7 + Math.random() * 6,
      round: i % 4 === 0,
      color: colors[i % colors.length] ?? colors[0] ?? '',
      delay: Math.random() * 0.08,
    };
  });
}

type Props = {
  onDone?: () => void;
  /** Burst origin as a fraction of the screen height (default a bit above the middle). */
  originY?: number;
};

/** One burst over the full window. Prefer `celebrate()`; render directly only for a local, self-managed burst. */
export function Confetti({ onDone, originY = 0.42 }: Props) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const progress = useSharedValue(0);
  // Random once per mount (each burst is a new key).
  const [pieces] = useState(() =>
    makePieces([colors.accent, colors.pink, colors.sky, colors.sun, colors.primary], width),
  );

  useEffect(() => {
    progress.value = withTiming(1, { duration: DURATION_MS, easing: Easing.linear });
    const timer = setTimeout(() => onDone?.(), DURATION_MS + 50);
    return () => clearTimeout(timer);
  }, [onDone, progress]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
      {pieces.map((p, i) => (
        <ConfettiPiece key={i} piece={p} progress={progress} x0={width / 2} y0={height * originY} />
      ))}
    </View>
  );
}

function ConfettiPiece({
  piece,
  progress,
  x0,
  y0,
}: {
  piece: Piece;
  progress: SharedValue<number>;
  x0: number;
  y0: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, progress.value - piece.delay) * (DURATION_MS / 1000);
    const x = x0 + piece.vx * t;
    const y = y0 + piece.vy * t + 0.5 * GRAVITY * t * t;
    const fade = progress.value > 0.7 ? 1 - (progress.value - 0.7) / 0.3 : 1;
    return {
      opacity: progress.value === 0 ? 0 : fade,
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${piece.spin * t}deg` }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: piece.size,
          height: piece.round ? piece.size : piece.size * 1.6,
          borderRadius: piece.round ? piece.size / 2 : 2,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
