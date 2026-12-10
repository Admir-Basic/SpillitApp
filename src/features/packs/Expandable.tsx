import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Icon, type IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { type Hue, useTheme } from '@/theme';

type Props = {
  title: string;
  icon: IconComponent;
  hue?: Hue;
  initiallyOpen?: boolean;
  children: ReactNode;
};

/** Accordion card for the pack detail ("What is this?", "Examples", "How packs work"). */
export function Expandable({ title, icon, hue = 'primary', initiallyOpen = false, children }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.header}
        hitSlop={6}
      >
        <IconTile icon={icon} hue={hue} size={36} />
        <AppText variant="heading" style={styles.flex}>
          {title}
        </AppText>
        <Icon icon={open ? ChevronUp : ChevronDown} size={22} color={colors.highlight} />
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  body: {
    gap: 10,
  },
});
