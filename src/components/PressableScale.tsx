import type { ReactNode } from 'react';
import { type GestureResponderEvent, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

type Props = Omit<PressableProps, 'children'> & {
  children: ReactNode;
  /** Scale while pressed (cards 0.98, buttons 0.97, small icon buttons ~0.9). */
  scaleTo?: number;
  /**
   * Layout of the animated wrapper (flex, margins, alignSelf…). The visual style (background, border, padding) goes
   * on `style`, which may still be a `({ pressed }) => …` function.
   */
  containerStyle?: StyleProp<ViewStyle>;
};

const SPRING = { damping: 18, stiffness: 420, mass: 0.6 };

/**
 * Pressable with a springy press-in scale on the UI thread (cards, slots, pill buttons).
 * Reduced motion: Reanimated's default `ReduceMotion.System` makes the spring jump, so it stays a plain press.
 */
export function PressableScale({ children, scaleTo = 0.97, containerStyle, onPressIn, onPressOut, disabled, ...rest }: Props) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const pressIn = (e: GestureResponderEvent) => {
    scale.set(withSpring(scaleTo, SPRING));
    onPressIn?.(e);
  };
  const pressOut = (e: GestureResponderEvent) => {
    scale.set(withSpring(1, SPRING));
    onPressOut?.(e);
  };

  return (
    <Animated.View style={[containerStyle, animated]}>
      <Pressable {...rest} disabled={disabled} onPressIn={pressIn} onPressOut={pressOut}>
        {children}
      </Pressable>
    </Animated.View>
  );
}
