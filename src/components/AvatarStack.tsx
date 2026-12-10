import { StyleSheet, View } from 'react-native';

import type { MemberLite } from '@/api/generated/model';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

type Props = {
  members: MemberLite[];
  max?: number;
  size?: number;
  /** Total count, to show "+N" when more members exist than are shown. */
  total?: number;
  ring?: 'bg' | 'surface';
};

/** Overlapping avatars (PLAN.md §4.2). */
export function AvatarStack({ members, max = 4, size = 32, total, ring = 'surface' }: Props) {
  const { colors, radii } = useTheme();
  const shown = members.slice(0, max);
  const extra = (total ?? members.length) - shown.length;

  return (
    <View style={styles.row}>
      {shown.map((m, i) => (
        <View key={m.userId} style={{ marginLeft: i === 0 ? 0 : -size * 0.35, zIndex: shown.length - i }}>
          <Avatar uri={m.avatarUrl} name={m.nickname} size={size} ring={ring} />
        </View>
      ))}
      {extra > 0 ? (
        <View style={[styles.extra, { backgroundColor: colors.surfaceAlt, borderRadius: radii.pill }]}>
          <AppText variant="label" color="text">
            +{extra}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  extra: {
    marginLeft: 6,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
});
