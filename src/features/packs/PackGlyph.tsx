import { Image } from 'expo-image';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

type Props = {
  emoji: string;
  /** Icon image uploaded in the dashboard — shown instead of the emoji when set. */
  iconUrl?: string | null;
  /** Edge of the image box in dp (≈ the emoji's font size × 1.2). */
  size: number;
  emojiStyle?: StyleProp<TextStyle>;
};

/** A pack's picture: the uploaded icon if there is one, otherwise its emoji. Decorative (the name is next to it). */
export function PackGlyph({ emoji, iconUrl, size, emojiStyle }: Props) {
  if (iconUrl) {
    return (
      <Image
        source={{ uri: iconUrl }}
        style={[styles.image, { width: size, height: size }]}
        contentFit="contain"
        transition={150}
        accessible={false}
      />
    );
  }
  return <Text style={emojiStyle}>{emoji}</Text>;
}

const styles = StyleSheet.create({
  image: { borderRadius: 6 },
});
