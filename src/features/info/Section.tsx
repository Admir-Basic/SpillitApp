import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { type Hue, useTheme } from '@/theme';

type Props = {
  title: string;
  /** Small colored bar before the title — helps scanning the Info tab. */
  hue?: Hue;
  right?: ReactNode;
  children: ReactNode;
};

export function Section({ title, hue = 'primary', right, children }: Props) {
  const { radii, hue: getHue } = useTheme();
  return (
    <Card>
      <View style={styles.header}>
        <View style={[styles.bar, { backgroundColor: getHue(hue).fill, borderRadius: radii.pill }]} />
        <AppText variant="heading" style={styles.flex}>
          {title}
        </AppText>
        {right}
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bar: {
    width: 5,
    height: 20,
  },
  flex: {
    flex: 1,
  },
});
