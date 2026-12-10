import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { onColor, useTheme } from '@/theme';

type Props = {
  uri: string | null | undefined;
  name: string;
  size?: number;
  /** Border color token (defaults to the background so stacked avatars get a cut-out ring). */
  ring?: 'bg' | 'surface' | 'accent' | 'pink' | 'primary' | 'sky' | 'sun';
};

/** Round avatar with an initial on a tinted bubble when there's no picture. */
export function Avatar({ uri, name, size = 40, ring = 'bg' }: Props) {
  const { colors, resultBarColors, fonts } = useTheme();
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  // Stable color per name, picked from the theme's result palette.
  const hash = [...name].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const tint = resultBarColors[hash % resultBarColors.length];
  const borderWidth = Math.max(2, Math.round(size / 20));

  return (
    <View
      accessibilityLabel={name}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth,
          borderColor: colors[ring],
          backgroundColor: tint,
        },
      ]}
    >
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <Text style={{ fontSize: size * 0.42, color: onColor(tint), fontFamily: fonts.displayExtraBold }}>
          {initial}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
