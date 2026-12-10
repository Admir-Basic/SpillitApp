import { type RefObject, useEffect, useState } from 'react';
import { Keyboard, Platform, type ScrollViewInstance } from 'react-native';

/**
 * Android keyboard inset for a scrolling screen. With edge-to-edge (RN 0.8x) the window is no longer resized for the
 * keyboard and `KeyboardAvoidingView` doesn't help, so content under the keyboard can't be reached. This returns the
 * keyboard height (0 while hidden, always 0 on iOS — use `KeyboardAvoidingView` there) to add as bottom padding, and
 * scrolls `scrollRef` to the end when the keyboard opens so the field + its button sit right above the keyboard.
 */
export function useAndroidKeyboardInset(scrollRef: RefObject<ScrollViewInstance | null>): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setInset(e.endCoordinates.height);
      // After the padding is laid out.
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [scrollRef]);

  return inset;
}
