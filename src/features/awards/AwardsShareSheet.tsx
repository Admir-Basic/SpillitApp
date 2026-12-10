import { Trophy } from 'lucide-react-native';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { WeeklyAwards } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { formatPeriod } from '@/features/recap/format';
import { ShareWordmark } from '@/features/share/ShareWordmark';
import { type ShareTarget, useShareImage } from '@/features/share/shareImage';
import { alpha, linearGradient, onGradient, useTheme } from '@/theme';

import { AwardRow } from './AwardRow';
import { knownAwards } from './awards';
import { knownPairs, PairRow } from './PairRow';

type Props = {
  visible: boolean;
  onClose: () => void;
  awards: WeeklyAwards;
  groupName: string;
};

/** Preview of the awards as one image (names only — no profile pictures) + "Share" → system share sheet. */
export function AwardsShareSheet({ visible, onClose, awards, groupName }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radii, gradients } = useTheme();
  const cardRef = useRef<ShareTarget>(null);
  const { share, sharing } = useShareImage();
  const fg = onGradient(gradients.hot);
  const dialogTitle = groupName ? t('awards.shareTitle', { group: groupName }) : t('awards.title');

  return (
    <Sheet visible={visible} onClose={onClose} title={t('awards.share')}>
      <ScrollView style={styles.preview} contentContainerStyle={styles.previewContent}>
        <View ref={cardRef} collapsable={false} style={[styles.capture, { backgroundColor: colors.bg }]}>
          <View
            style={[
              styles.hero,
              { backgroundColor: colors.primary, backgroundImage: linearGradient(gradients.hot), borderRadius: radii.card },
            ]}
          >
            <IconTile icon={Trophy} size={44} background={alpha(fg, 0.18)} color={fg} />
            <View style={styles.flex}>
              {groupName ? (
                <AppText variant="label" numberOfLines={1} style={{ color: fg }}>
                  {groupName}
                </AppText>
              ) : null}
              <AppText variant="title" style={{ color: fg }}>
                {t('awards.title')}
              </AppText>
              <AppText variant="caption" style={{ color: fg }}>
                {formatPeriod(awards.weekStart, awards.weekEnd, i18n.language)}
              </AppText>
            </View>
          </View>
          {knownAwards(awards.awards).map((a) => (
            <AwardRow key={a.key} award={a} namesOnly />
          ))}
          {knownPairs(awards.pairs).map((p) => (
            <PairRow key={p.key} pair={p} namesOnly />
          ))}
          <View style={styles.footer}>
            <ShareWordmark color={colors.highlight} />
          </View>
        </View>
      </ScrollView>
      <PillButton label={t('share.cta')} loading={sharing} onPress={() => void share(cardRef, dialogTitle)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  preview: {
    maxHeight: 460,
  },
  previewContent: {
    flexGrow: 0,
  },
  capture: {
    padding: 14,
    gap: 10,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
  },
  flex: {
    flex: 1,
  },
  footer: {
    alignItems: 'center',
    paddingTop: 6,
  },
});
