import { Gift, Users, Vote } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconComponent } from '@/components/Icon';
import { linearGradient, onColor, onGradient, useTheme } from '@/theme';

export type GroupTab = 'voting' | 'packs' | 'info';

type Props = {
  value: GroupTab;
  onChange: (tab: GroupTab) => void;
  bottom: number;
  infoBadge?: number;
};

const TABS: { key: GroupTab; icon: IconComponent }[] = [
  { key: 'voting', icon: Vote },
  { key: 'packs', icon: Gift },
  { key: 'info', icon: Users },
];

/**
 * Floating pill tab bar (PLAN.md §12.4): Voting · Packs · Info. Coins live on their own screen (/coins),
 * opened from the coin chip (Home header, Packs tab).
 */
export function GroupTabBar({ value, onChange, bottom, infoBadge }: Props) {
  const { t } = useTranslation();
  const { colors, radii, gradients, shadows } = useTheme();
  const activeFg = onGradient(gradients.primary);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <View
        accessibilityRole="tablist"
        style={[
          styles.bar,
          {
            backgroundColor: colors.surface,
            borderRadius: radii.pill,
            borderColor: colors.border,
            boxShadow: shadows.glow(colors.primary),
          },
        ]}
      >
        {TABS.map((tab) => {
          const active = tab.key === value;
          const fg = active ? activeFg : colors.textMuted;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(tab.key)}
              style={[
                styles.tab,
                {
                  borderRadius: radii.pill,
                  backgroundColor: active ? colors.primary : 'transparent',
                  backgroundImage: active ? linearGradient(gradients.primary) : undefined,
                },
              ]}
            >
              <Icon icon={tab.icon} size={18} color={fg} />
              <AppText variant="bodyStrong" style={{ color: fg }}>
                {tab.key === 'packs' ? t('packs.tab') : t(`group.tabs.${tab.key}`)}
              </AppText>
              {tab.key === 'info' && infoBadge ? (
                <View style={[styles.badge, { backgroundColor: colors.pink, borderRadius: radii.pill }]}>
                  <AppText variant="label" style={{ color: onColor(colors.pink) }}>
                    {infoBadge}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    padding: 6,
    gap: 6,
    borderWidth: 2,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  badge: {
    minWidth: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
});
