import { router } from 'expo-router';
import { Hourglass } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';

type Props = {
  groupName?: string;
};

/** "Request sent" state after a join request that needs admin approval (PLAN.md §4.4). */
export function RequestSent({ groupName }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}>
        <IconTile icon={Hourglass} hue="sun" size={88} />
      </View>
      <AppText variant="hero" center>
        {t('join.requested.title')}
      </AppText>
      <AppText color="textMuted" center>
        {groupName ? t('join.requested.bodyNamed', { name: groupName }) : t('join.requested.body')}
      </AppText>
      <PillButton label={t('join.requested.home')} onPress={() => router.dismissTo('/')} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
    gap: 16,
    padding: 24,
  },
  icon: {
    alignItems: 'center',
  },
});
