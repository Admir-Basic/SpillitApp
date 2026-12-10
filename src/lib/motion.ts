import { FadeInDown } from 'react-native-reanimated';

/** Max items that get a staggered delay — longer lists shouldn't wait to appear. */
const STAGGER_MAX = 6;

/**
 * Cheap list-item entrance (fade + small rise, staggered for the first few rows). Runs only when the row mounts,
 * not on refetch (stable keys). Reanimated's default ReduceMotion.System skips it with reduced motion.
 */
export function listEntering(index: number) {
  return FadeInDown.duration(260).delay(Math.min(index, STAGGER_MAX) * 45);
}
