import { Hourglass } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import type { QuickGameState } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Pulse } from '@/components/Pulse';
import { useSessionStore } from '@/stores/session';
import { useTheme } from '@/theme';

import { HotSeatBanner } from './HotSeatBanner';
import { QuickGuestsCard } from './QuickGuestsCard';
import { QuickPackHero } from './QuickPackHero';
import { QuickPlayerGrid } from './QuickPlayerGrid';
import type { QuickControls } from './useQuickControls';
import type { QuickGuestControls } from './useQuickGuests';

type Props = {
  game: QuickGameState;
  controls: QuickControls;
  /** Guest link switch + guest removal (host); also drives the "guests allowed" note for everyone else. */
  guests: QuickGuestControls;
  /** From the overview (`minPlayers`); undefined while it loads — the API checks it anyway. */
  minPlayers: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
  onCancel: () => void;
};

/**
 * LOBBY: pack hero, who is in the hot seat (hot-seat mode), players popping in as they join (guests tagged, the host
 * can remove them), "Invite guests" (link + QR), Join / Start (admin) / waiting for the admin.
 */
export function QuickLobby({ game, controls, guests, minPlayers, refreshing, onRefresh, onCancel }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const myId = useSessionStore((s) => s.user?.id);
  const missing = minPlayers !== undefined ? Math.max(0, minPlayers - game.playersCount) : 0;

  return (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.highlight} colors={[colors.primary]} />
        }
      >
        <QuickPackHero
          pack={game.pack}
          subtitle={t('quick.lobby.subtitle', { count: game.questionCount })}
        />
        <AppText variant="caption" center>
          {t('quick.lobby.host', { name: game.host.nickname })}
        </AppText>

        {game.mode === 'HOT_SEAT' && game.target ? (
          <HotSeatBanner target={game.target} isMe={game.target.userId === myId} variant="lobby" />
        ) : null}

        <Card>
          <AppText variant="heading" accessibilityLiveRegion="polite">
            {t('quick.lobby.players', { count: game.playersCount })}
          </AppText>
          <QuickPlayerGrid game={game} onRemoveGuest={game.canControl ? guests.confirmRemove : undefined} />
          {game.players.length === 0 ? <AppText variant="caption">{t('quick.lobby.empty')}</AppText> : null}
        </Card>

        <QuickGuestsCard game={game} guests={guests} />
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        {!game.meJoined ? (
          <PillButton label={t('quick.lobby.join')} loading={controls.joining} onPress={controls.join} />
        ) : null}
        {game.canControl ? (
          <>
            {missing > 0 ? (
              <AppText variant="caption" center>
                {t('quick.lobby.needPlayers', { count: missing })}
              </AppText>
            ) : null}
            <PillButton
              variant={game.meJoined ? 'accent' : 'primary'}
              label={t('quick.lobby.start')}
              disabled={missing > 0}
              loading={controls.starting}
              onPress={controls.start}
            />
            <PillButton variant="ghost" size="sm" label={t('quick.lobby.cancel')} loading={controls.ending} onPress={onCancel} />
          </>
        ) : game.meJoined ? (
          <View style={styles.waiting} accessibilityLiveRegion="polite">
            <Pulse active scaleTo={1.08}>
              <IconTile icon={Hourglass} hue="sun" size={40} />
            </Pulse>
            <AppText variant="bodyStrong" style={styles.flex}>
              {t('quick.lobby.waitingAdmin')}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
});
