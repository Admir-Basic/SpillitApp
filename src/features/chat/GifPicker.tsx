import { keepPreviousData } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { useSearchGifs } from '@/api/generated/endpoints/chat/chat';
import type { GifItem } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Sheet } from '@/components/Sheet';
import { useDebounced } from '@/hooks/useDebounced';
import { useTheme } from '@/theme';

export const GIF_PAGE = 24;
const QUERY_MAX = 50;

export type PickedGif = { url: string; provider: string; width?: number; height?: number };

type Props = {
  visible: boolean;
  onClose: () => void;
  onPick: (gif: PickedGif) => void;
};

/** Backend validates 0 < size <= 4000; anything else is simply left out. */
function dimension(value: number | null): number | undefined {
  return value && value > 0 && value <= 4000 ? Math.round(value) : undefined;
}

/** GIF bottom sheet: debounced search, trending when empty, provider attribution in the footer. */
export function GifPicker({ visible, onClose, onPick }: Props) {
  const { t } = useTranslation();
  const { colors, radii, fonts } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim(), 350);
  const gifs = useSearchGifs(
    { q: q || undefined, limit: GIF_PAGE },
    { query: { enabled: visible, staleTime: 5 * 60_000, placeholderData: keepPreviousData } },
  );
  const items = gifs.data?.items ?? [];

  const pick = (item: GifItem) => {
    if (!gifs.data) return;
    onPick({
      url: item.url,
      provider: gifs.data.provider,
      width: dimension(item.width),
      height: dimension(item.height),
    });
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('chat.gifs.title')}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('chat.gifs.search')}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        maxLength={QUERY_MAX}
        returnKeyType="search"
        autoCorrect={false}
        style={[
          styles.search,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: colors.border,
            color: colors.text,
            borderRadius: radii.input,
            fontFamily: fonts.bodySemiBold,
          },
        ]}
      />
      <View style={{ height: Math.round(windowHeight * 0.45) }}>
        {gifs.isPending ? (
          <ActivityIndicator style={styles.center} color={colors.highlight} />
        ) : items.length === 0 ? (
          <AppText color="textMuted" center style={styles.empty}>
            {t('chat.gifs.empty')}
          </AppText>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(it) => it.id}
            numColumns={2}
            keyboardShouldPersistTaps="handled"
            columnWrapperStyle={styles.gridRow}
            contentContainerStyle={styles.grid}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chat.gifPreview')}
                onPress={() => pick(item)}
                style={({ pressed }) => [
                  styles.cell,
                  { backgroundColor: colors.surfaceAlt, borderRadius: radii.input - 4, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Image source={{ uri: item.previewUrl }} style={StyleSheet.absoluteFill} contentFit="cover" autoplay />
              </Pressable>
            )}
          />
        )}
      </View>
      {gifs.data?.attribution ? (
        <AppText variant="caption" center>
          {gifs.data.attribution}
        </AppText>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: 48,
    paddingHorizontal: 16,
    fontSize: 16,
    borderWidth: 1,
  },
  center: {
    flex: 1,
  },
  empty: {
    paddingTop: 40,
  },
  grid: {
    gap: 8,
  },
  gridRow: {
    gap: 8,
  },
  cell: {
    flex: 1,
    aspectRatio: 1.2,
    overflow: 'hidden',
  },
});
