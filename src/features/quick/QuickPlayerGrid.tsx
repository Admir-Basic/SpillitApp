import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition, ZoomIn } from 'react-native-reanimated';

import type { MemberLite, QuickGameState } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { onColor, useTheme } from '@/theme';

import { GuestChip } from './GuestChip';

type Props = {
  game: Pick<QuickGameState, 'players' | 'host' | 'guestIds' | 'target'>;
  /** Host only: called for a guest's remove button (the caller confirms). */
  onRemoveGuest?: (guest: MemberLite) => void;
};

/**
 * Players of a quick game as avatar tiles popping in as they join: host = sun ring, person in the hot seat = pink
 * ring, guests (web, no avatar → initial) carry a "Guest" chip and — for the host — a remove button.
 */
export function QuickPlayerGrid({ game, onRemoveGuest }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const guests = new Set(game.guestIds ?? []);

  return (
    <View style={styles.players}>
      {game.players.map((p) => {
        const guest = guests.has(p.userId);
        const ring = p.userId === game.target?.userId ? 'pink' : p.userId === game.host.userId ? 'sun' : 'surface';
        return (
          <Animated.View
            key={p.userId}
            entering={ZoomIn.springify().damping(14)}
            layout={LinearTransition.duration(200)}
            style={styles.player}
          >
            <View
              accessible
              accessibilityLabel={guest ? `${p.nickname}, ${t('quick.guests.chip')}` : p.nickname}
              style={styles.identity}
            >
              <Avatar uri={p.avatarUrl} name={p.nickname} size={60} ring={ring} />
              <AppText variant="label" color="text" numberOfLines={1} center>
                {p.nickname}
              </AppText>
              {guest ? <GuestChip centered /> : null}
            </View>
            {guest && onRemoveGuest ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('quick.guests.removeLabel', { name: p.nickname })}
                hitSlop={10}
                onPress={() => onRemoveGuest(p)}
                style={[styles.remove, { backgroundColor: colors.danger, borderColor: colors.surface, borderRadius: radii.pill }]}
              >
                <Icon icon={X} size={14} color={onColor(colors.danger)} strokeWidth={3} />
              </Pressable>
            ) : null}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  players: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  player: {
    width: 72,
  },
  identity: {
    alignItems: 'center',
    gap: 6,
  },
  remove: {
    position: 'absolute',
    top: -4,
    right: 0,
    width: 26,
    height: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
