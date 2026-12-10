import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import type { ColorToken, Hue } from '@/theme';

type Props = {
  icon: IconComponent;
  hue: Hue;
  title: string;
  subtitle?: string;
  /** "+100" / "300 🪙" on the right. */
  amount?: string;
  amountColor?: ColorToken;
  right?: ReactNode;
};

/** One line of the Earn / Spend lists on the coins screen. */
export function CoinRow({ icon, hue, title, subtitle, amount, amountColor = 'accentText', right }: Props) {
  return (
    <View style={styles.row}>
      <IconTile icon={icon} hue={hue} size={44} />
      <View style={styles.body}>
        <AppText variant="bodyStrong">{title}</AppText>
        {subtitle ? <AppText variant="caption">{subtitle}</AppText> : null}
      </View>
      {amount ? (
        <AppText variant="heading" color={amountColor}>
          {amount}
        </AppText>
      ) : null}
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  body: {
    flex: 1,
    gap: 2,
  },
});
