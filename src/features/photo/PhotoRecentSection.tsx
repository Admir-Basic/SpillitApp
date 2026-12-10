import { Image } from 'expo-image';
import { Camera, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useGetPhotoOverview } from '@/api/generated/endpoints/photo/photo';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { InlineError } from '@/components/StateView';
import { Section } from '@/features/info/Section';
import { formatDay } from '@/lib/time';
import { useTheme } from '@/theme';

import { openPhotoChallenge, usePhotoEnabled } from './photo';

const THUMB = 48;

/**
 * Info tab: the group's recent photo challenges (PLAN §3.13) — prompt, date, winner thumbnail — each opening the
 * challenge screen in its closed state. Hidden while the feature is off or there is nothing to show yet.
 */
export function PhotoRecentSection({ group }: { group: GroupDetail }) {
  const { t, i18n } = useTranslation();
  const { colors, radii } = useTheme();
  const enabled = usePhotoEnabled();
  const overview = useGetPhotoOverview(group.id, { query: { enabled } });
  if (!enabled) return null;
  const items = overview.data?.recent ?? [];
  if (items.length === 0 && !overview.isError) return null;

  return (
    <Section title={t('photo.recent.title')} hue="pink">
      {items.length === 0 ? (
        <InlineError error={overview.error} onRetry={() => void overview.refetch()} />
      ) : (
        <View style={styles.list}>
          {items.map((item) => {
            const date = formatDay(item.forDate, i18n.language);
            const result = item.winner ? t('photo.recent.winner', { name: item.winner.member.nickname }) : t('photo.recent.noWinner');
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.prompt}. ${date}. ${result}`}
                accessibilityHint={t('photo.recent.openHint')}
                onPress={() => openPhotoChallenge(group.id, item.id)}
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: pressed ? colors.surfaceAlt : colors.bg, borderColor: colors.border, borderRadius: radii.input },
                ]}
              >
                {item.winner ? (
                  <Image
                    source={{ uri: item.winner.imageUrl }}
                    style={[styles.thumb, { backgroundColor: colors.surfaceAlt, borderRadius: radii.input / 2 }]}
                    contentFit="cover"
                    transition={150}
                    accessibilityLabel={t('photo.photoBy', { name: item.winner.member.nickname })}
                  />
                ) : (
                  <IconTile icon={Camera} hue="pink" size={THUMB} />
                )}
                <View style={styles.texts}>
                  <AppText variant="bodyStrong" numberOfLines={2}>
                    {item.prompt}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1}>
                    {`${date} · ${result}`}
                  </AppText>
                </View>
                <Icon icon={ChevronRight} size={20} color={colors.textMuted} />
              </Pressable>
            );
          })}
        </View>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
