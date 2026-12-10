import { router } from 'expo-router';
import { Gift, Layers } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useListGroupPacks } from '@/api/generated/endpoints/packs/packs';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateView';
import { CoinChip } from '@/features/coins/CoinChip';
import { useLivePollInterval } from '@/features/realtime/hooks';
import { useAppConfig } from '@/hooks/useAppConfig';
import { linearGradient, onGradient, useTheme } from '@/theme';

import { PackCardView } from './PackCardView';
import { PlayedPackRow } from './PlayedPackRow';

type Props = {
  group: GroupDetail;
  bottomInset: number;
};

/** Packs tab (PLAN.md §4.6): banner, coin chip, "already played / active", catalog sections. */
export function PacksTab({ group, bottomInset }: Props) {
  const { t } = useTranslation();
  const { colors, radii, gradients, shadows } = useTheme();
  const { config } = useAppConfig();
  // Live via `pack:unlocked` (invalidates this list); slow poll only while the socket is down.
  const refetchInterval = useLivePollInterval(60_000);
  const packs = useListGroupPacks(group.id, { query: { refetchInterval } });

  const openPack = (slug: string) =>
    router.push({ pathname: '/group/[id]/pack/[slug]', params: { id: group.id, slug } });

  const bannerFg = onGradient(gradients.hot);
  const packsEnabled = config?.features.packs !== false;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
      refreshControl={
        <RefreshControl
          refreshing={packs.isRefetching}
          onRefresh={() => void packs.refetch()}
          tintColor={colors.highlight}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.topRow}>
        <AppText variant="title" style={styles.flex}>
          {t('packs.title')}
        </AppText>
        <CoinChip groupId={group.id} />
      </View>

      <View
        style={[
          styles.banner,
          {
            backgroundColor: colors.primary,
            backgroundImage: linearGradient(gradients.hot),
            borderRadius: radii.card,
            boxShadow: shadows.glow(colors.pink),
          },
        ]}
      >
        <Icon icon={Gift} size={40} color={bannerFg} />
        <View style={styles.flex}>
          <AppText variant="heading" style={{ color: bannerFg }}>
            {t('packs.bannerTitle')}
          </AppText>
          <AppText style={{ color: bannerFg }}>{t('packs.bannerBody')}</AppText>
        </View>
      </View>

      {!packsEnabled ? (
        <View style={styles.empty}>
          <IconTile icon={Gift} hue="sun" size={72} />
          <AppText variant="heading" center>
            {t('common.comingSoon')}
          </AppText>
        </View>
      ) : packs.isPending ? (
        <LoadingView />
      ) : !packs.data ? (
        <ErrorView error={packs.error} onRetry={() => void packs.refetch()} />
      ) : (
        <>
          {packs.data.played.length > 0 ? (
            <Card>
              <AppText variant="heading">{t('packs.playedTitle')}</AppText>
              <View style={styles.played}>
                {packs.data.played.map((item) => (
                  <PlayedPackRow key={item.groupPackId} item={item} onPress={() => openPack(item.pack.slug)} />
                ))}
              </View>
            </Card>
          ) : null}

          {packs.data.sections.map((section) => (
            <View key={section.key} style={styles.section}>
              <AppText variant="heading">
                {section.emoji ? `${section.emoji} ${section.name}` : section.name}
              </AppText>
              {section.packs.map((pack) => (
                <PackCardView key={pack.slug} pack={pack} onPress={() => openPack(pack.slug)} />
              ))}
            </View>
          ))}

          {packs.data.sections.length === 0 ? (
            <EmptyView compact icon={Layers} hue="primary" title={t('packs.emptyCatalog')} />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
  },
  empty: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  played: {
    gap: 16,
  },
  section: {
    gap: 12,
  },
});
