import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useListMyGroups } from '@/api/generated/endpoints/groups/groups';
import { AppText } from '@/components/AppText';
import { Sheet } from '@/components/Sheet';
import { hueFromKey, useTheme } from '@/theme';

type Props = {
  visible: boolean;
  title: string;
  onClose: () => void;
  onPick: (groupId: string, groupName: string) => void;
};

/** Pick one of my groups (premium group purchase / sharing an invite link from the coins screen). */
export function GroupPickerSheet({ visible, title, onClose, onPick }: Props) {
  const { t } = useTranslation();
  const { colors, radii, hue, fonts } = useTheme();
  const groups = useListMyGroups({ query: { enabled: visible } });
  const items = groups.data?.items ?? [];

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {groups.isPending ? (
        <ActivityIndicator color={colors.highlight} />
      ) : items.length === 0 ? (
        <AppText color="textMuted">{t('coins.noGroups')}</AppText>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {items.map((g) => {
            const h = hue(hueFromKey(g.id));
            return (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                onPress={() => onPick(g.id, g.name)}
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
                    borderColor: colors.border,
                    borderRadius: radii.input,
                  },
                ]}
              >
                <View style={[styles.tile, { backgroundColor: h.fill, borderRadius: radii.input }]}>
                  <AppText style={{ color: h.on, fontFamily: fonts.displayExtraBold }}>
                    {[...g.name.trim()][0]?.toUpperCase() ?? '?'}
                  </AppText>
                </View>
                <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
                  {g.name}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  tile: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
});
