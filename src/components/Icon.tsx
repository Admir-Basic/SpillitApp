import type { LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/theme';

/** A lucide icon component (e.g. `import { Gift } from 'lucide-react-native'`). */
export type IconComponent = LucideIcon;

type Props = {
  icon: IconComponent;
  size?: number;
  /** Defaults to `colors.text`. Always a theme token / `hue()` / `onColor()` value — never a raw hex. */
  color?: string;
  strokeWidth?: number;
};

/**
 * UI icon (lucide-react-native). An icon must say what's happening or what to do;
 * emoji are only content (packs, answer options), never UI chrome.
 */
export function Icon({ icon: Component, size = 22, color, strokeWidth = 2.2 }: Props) {
  const { colors } = useTheme();
  return <Component size={size} color={color ?? colors.text} strokeWidth={strokeWidth} />;
}
