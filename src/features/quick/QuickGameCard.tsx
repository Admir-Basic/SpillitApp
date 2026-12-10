import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useJoinQuickGame } from '@/api/generated/endpoints/quick/quick';
import type { QuickGameState, QuickOverview } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { AvatarStack } from '@/components/AvatarStack';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PressableScale } from '@/components/PressableScale';
import { Pulse } from '@/components/Pulse';
import { QUICK_ICON } from '@/features/packs/packVisuals';
import { useAlertError } from '@/hooks/useAlertError';
import { alpha, linearGradient, onGradient, useTheme } from '@/theme';

import { applyQuickState, openQuickGame, openQuickSetup } from './quick';

type Props = {
  groupId: string;
  overview: QuickOverview;
};

/**
 * Voting tab entry to the quick game (PLAN §3.7): a live banner while a game runs (join / open), otherwise
 * "Start a quick game" for the admin or a short explanation for everyone else. Deliberately not a slot:
 * warm sun → pink gradient + Zap, while READY slots are violet → pink.
 */
export function QuickGameCard({ groupId, overview }: Props) {
  const game = overview.activeGame;
  if (game) return <LiveBanner game={game} />;
  return <StartCard groupId={groupId} canHost={overview.canHost} />;
}

function LiveBanner({ game }: { game: QuickGameState }) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const qc = useQueryClient();
  const alertError = useAlertError();
  const join = useJoinQuickGame({
    mutation: {
      onSuccess: (state) => {
        applyQuickState(qc, state);
        openQuickGame(state.groupId, state.id);
      },
      onError: alertError,
    },
  });

  const stops = [colors.sun, colors.pink];
  const fg = onGradient(stops);
  const lobby = game.status === 'LOBBY';
  const title = lobby ? t('quick.card.lobbyTitle', { name: game.host.nickname }) : t('quick.card.liveTitle');
  const status = lobby
    ? t('quick.card.players', { count: game.playersCount })
    : t('quick.card.progress', {
        current: game.currentIndex + 1,
        total: game.questionCount,
        count: game.playersCount,
      });
  const cta = game.meJoined ? t('quick.card.open') : t('quick.card.join');

  const press = () => {
    if (game.meJoined) openQuickGame(game.groupId, game.id);
    else join.mutate({ id: game.groupId, gameId: game.id });
  };

  return (
    <Pulse active={!game.meJoined} scaleTo={1.02}>
      <PressableScale
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${game.pack.name}. ${status}. ${cta}`}
        accessibilityState={{ busy: join.isPending }}
        disabled={join.isPending}
        onPress={press}
        style={[
          styles.card,
          {
            backgroundColor: colors.sun,
            backgroundImage: linearGradient(stops, 110),
            borderColor: colors.sun,
            borderRadius: radii.card,
            boxShadow: shadows.glow(colors.sun),
          },
        ]}
      >
        <View style={styles.row}>
          <IconTile icon={QUICK_ICON} size={52} background={alpha(fg, 0.18)} color={fg} />
          <View style={styles.texts}>
            <AppText variant="heading" numberOfLines={2} style={{ color: fg }}>
              {title}
            </AppText>
            <AppText variant="bodyStrong" numberOfLines={1} style={{ color: fg }}>
              {`${game.pack.emoji ?? ''} ${game.pack.name}`.trim()}
            </AppText>
          </View>
        </View>
        <View style={styles.row}>
          <AvatarStack members={game.players} total={game.playersCount} max={5} size={28} ring="surface" />
          <AppText variant="label" numberOfLines={1} style={[styles.flex, { color: fg }]}>
            {status}
          </AppText>
          <View style={[styles.cta, { backgroundColor: colors.surface, borderRadius: radii.pill }]}>
            {join.isPending ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <AppText variant="label" color="text">
                {cta}
              </AppText>
            )}
          </View>
        </View>
      </PressableScale>
    </Pulse>
  );
}

function StartCard({ groupId, canHost }: { groupId: string; canHost: boolean }) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();

  const content = (
    <View style={styles.row}>
      <IconTile icon={QUICK_ICON} hue="sun" size={52} />
      <View style={styles.texts}>
        <AppText variant="heading">{canHost ? t('quick.card.startTitle') : t('quick.title')}</AppText>
        <AppText variant="caption">{canHost ? t('quick.card.startBody') : t('quick.card.memberBody')}</AppText>
      </View>
      {canHost ? <Icon icon={ChevronRight} size={22} color={colors.sunText} /> : null}
    </View>
  );

  const look = {
    backgroundColor: colors.surface,
    borderColor: canHost ? colors.sun : colors.border,
    borderRadius: radii.card,
    boxShadow: shadows.card,
  };

  if (!canHost) return <View style={[styles.card, look]}>{content}</View>;
  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${t('quick.card.startTitle')}. ${t('quick.card.startBody')}`}
      onPress={() => openQuickSetup(groupId)}
      style={[styles.card, look]}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
    padding: 16,
    borderWidth: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  flex: {
    flex: 1,
  },
  cta: {
    minWidth: 84,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
});
