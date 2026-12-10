import * as Haptics from 'expo-haptics';
import { Dices } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { MemberLite } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme';

/** Picked member id, or "random" = one of the members is drawn when the game starts. */
export type HotSeatTarget = string | 'random' | null;

export const RANDOM_TARGET = 'random';

/** Draws the member for "Random" — called from the Start handler, never during render. */
export function drawRandomMember(members: MemberLite[]): string | undefined {
  return members[Math.floor(Math.random() * members.length)]?.userId;
}

type Props = {
  /** Current group members (me included). */
  members: MemberLite[];
  myId: string | undefined;
  value: HotSeatTarget;
  onChange: (target: string) => void;
};

const AVATAR = 52;

/** Who sits in the hot seat: "Random" + an avatar tile per member (radio group). */
export function HotSeatTargetPicker({ members, myId, value, onChange }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();

  const tile = (key: string, label: string, a11y: string, visual: ReactNode) => {
    const selected = value === key;
    return (
      <PressableScale
        key={key}
        scaleTo={0.95}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, selected }}
        accessibilityLabel={a11y}
        onPress={() => {
          if (selected) return;
          void Haptics.selectionAsync();
          onChange(key);
        }}
        style={[
          styles.tile,
          {
            backgroundColor: selected ? colors.primarySoft : colors.surface,
            borderColor: selected ? colors.primary : colors.border,
            borderRadius: radii.input,
          },
        ]}
      >
        {visual}
        <AppText variant="label" color={selected ? 'primaryText' : 'text'} numberOfLines={1} center>
          {label}
        </AppText>
      </PressableScale>
    );
  };

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('quick.hotSeat.pickTarget')} style={styles.grid}>
      {tile(
        RANDOM_TARGET,
        t('quick.hotSeat.random'),
        `${t('quick.hotSeat.random')}. ${t('quick.hotSeat.randomHint')}`,
        <View style={[styles.random, { backgroundColor: colors.sunSoft, borderRadius: radii.pill }]}>
          <Icon icon={Dices} size={26} color={colors.sunText} />
        </View>,
      )}
      {members.map((m) =>
        tile(
          m.userId,
          m.userId === myId ? t('quick.hotSeat.me') : m.nickname,
          m.nickname,
          <Avatar uri={m.avatarUrl} name={m.nickname} size={AVATAR} ring={value === m.userId ? 'primary' : 'surface'} />,
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: 78,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderWidth: 2,
  },
  random: {
    width: AVATAR,
    height: AVATAR,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
