import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { QuickGameState } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';

import { QuickGuestsCard } from './QuickGuestsCard';
import { QuickPlayerGrid } from './QuickPlayerGrid';
import type { QuickGuestControls } from './useQuickGuests';

type Props = {
  visible: boolean;
  onClose: () => void;
  game: QuickGameState;
  guests: QuickGuestControls;
  /** "End the game" / "Cancel the game" — the caller closes the sheet first, then confirms. */
  onEnd: () => void;
};

/** Host menu (⋮) of a running quick game: invite guests (link + QR), players with guest removal, end the game. */
export function QuickHostSheet({ visible, onClose, game, guests, onEnd }: Props) {
  const { t } = useTranslation();

  return (
    <Sheet visible={visible} onClose={onClose} title={t('quick.guests.menuTitle')}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <QuickGuestsCard game={game} guests={guests} bare />
        <View style={styles.section}>
          <AppText variant="heading">{t('quick.lobby.players', { count: game.playersCount })}</AppText>
          <QuickPlayerGrid game={game} onRemoveGuest={guests.confirmRemove} />
        </View>
      </ScrollView>
      <PillButton
        variant="danger"
        size="sm"
        label={game.status === 'LOBBY' ? t('quick.lobby.cancel') : t('quick.end.menu')}
        onPress={onEnd}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    gap: 20,
    paddingTop: 6,
    paddingBottom: 4,
  },
  section: {
    gap: 12,
  },
});
