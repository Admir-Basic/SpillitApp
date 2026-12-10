import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme';

type Props = {
  count: number;
  /** Screen-reader text, e.g. "2 new replies". */
  label: string;
};

/** Pink "waiting for you" counter (support replies not read yet); renders nothing at 0. */
export function UnreadBadge({ count, label }: Props) {
  const { radii, hue } = useTheme();
  if (count <= 0) return null;
  const pink = hue('pink');
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[styles.badge, { backgroundColor: pink.fill, borderRadius: radii.pill }]}
    >
      <AppText variant="label" style={{ color: pink.on }}>
        {count > 99 ? '99+' : count}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
