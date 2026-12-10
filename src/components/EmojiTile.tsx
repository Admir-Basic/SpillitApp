import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { type Hue, useTheme } from '@/theme';

type Props = {
  emoji: string;
  hue?: Hue;
  size?: number;
  /** `soft` tinted tile (default) or `solid` hue fill. Overrides with a raw background (e.g. pack color). */
  tone?: 'soft' | 'solid';
  background?: string;
  /** Image shown instead of the emoji (pack icon uploaded in the dashboard). */
  imageUri?: string | null;
};

/** Rounded square with an emoji on a colored tile — the app's main "color accent" element. */
export function EmojiTile({ emoji, hue = 'primary', size = 48, tone = 'soft', background, imageUri }: Props) {
  const { hue: getHue } = useTheme();
  const h = getHue(hue);
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: background ?? (tone === 'solid' ? h.fill : h.soft),
        },
      ]}
    >
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={{ width: size * 0.7, height: size * 0.7 }} contentFit="contain" accessible={false} />
      ) : (
        <Text style={{ fontSize: Math.round(size * 0.5), lineHeight: Math.round(size * 0.62) }}>{emoji}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
