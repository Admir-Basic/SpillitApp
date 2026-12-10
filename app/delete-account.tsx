import { router } from 'expo-router';
import { Coins, CreditCard, LogOut, RefreshCw, UserRoundX, UserX } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { deleteMe } from '@/api/generated/endpoints/me/me';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Icon, type IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { showToast } from '@/components/Toast';
import { syncPushTokenIfGranted } from '@/features/push/push';
import { startOverAfterAccountDeletion } from '@/features/session/auth';
import { openSubscriptionManagement } from '@/features/update/store';
import { clearWidget } from '@/features/widget/sync';
import { useAlertError } from '@/hooks/useAlertError';
import { useTheme } from '@/theme';

/** Upper-case without diacritics, so "obrisi" matches "OBRIŠI". */
function normalizeWord(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleUpperCase();
}

/**
 * Delete account (PLAN.md §4.11, §14.1; Google Play requirement): consequences, store subscription note + link,
 * typed confirmation word → `DELETE /v1/me` → Home with a brand-new anonymous account (age gate again).
 */
export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const alertError = useAlertError();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const word = t('deleteAccount.confirmWord');
  const confirmed = normalizeWord(typed) === normalizeWord(word);

  const consequences: { icon: IconComponent; text: string }[] = [
    { icon: LogOut, text: t('deleteAccount.groups') },
    { icon: UserRoundX, text: t('deleteAccount.messages') },
    { icon: Coins, text: t('deleteAccount.coins') },
    { icon: RefreshCw, text: t('deleteAccount.fresh') },
  ];

  const submit = async () => {
    if (!confirmed || busy) return;
    setBusy(true);
    try {
      await deleteMe();
    } catch (err) {
      setBusy(false);
      alertError(err);
      return;
    }
    router.dismissTo('/');
    showToast(t('deleteAccount.done'));
    // Home-screen widgets must not keep the deleted account's groups (the new account syncs again by itself).
    await clearWidget({ keepEnabled: true });
    await startOverAfterAccountDeletion();
    void syncPushTokenIfGranted();
  };

  return (
    <Screen edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <IconTile icon={UserX} hue="danger" size={72} />
          <AppText variant="title" center accessibilityRole="header">
            {t('deleteAccount.heading')}
          </AppText>
          <AppText variant="bodyStrong" color="danger" center>
            {t('deleteAccount.intro')}
          </AppText>
        </View>

        <Card>
          {consequences.map((c) => (
            <View key={c.text} style={styles.point}>
              <Icon icon={c.icon} size={20} color={colors.textMuted} />
              <AppText style={styles.flex}>{c.text}</AppText>
            </View>
          ))}
        </Card>

        <Card tone="sunSoft" borderTone="sun">
          <View style={styles.point}>
            <IconTile icon={CreditCard} hue="sun" tone="solid" size={40} />
            <View style={styles.flex}>
              <AppText variant="heading">{t('deleteAccount.subscriptionTitle')}</AppText>
              <AppText>{t('deleteAccount.subscriptionBody')}</AppText>
            </View>
          </View>
          <PillButton
            variant="ghost"
            size="sm"
            label={t('deleteAccount.manageSubscriptions')}
            onPress={() => void openSubscriptionManagement()}
          />
        </Card>

        <TextField
          label={t('deleteAccount.confirmLabel', { word })}
          value={typed}
          onChangeText={setTyped}
          placeholder={word}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          editable={!busy}
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
          accessibilityHint={t('deleteAccount.confirmLabel', { word })}
        />
        <PillButton
          variant="danger"
          label={t('deleteAccount.submit')}
          disabled={!confirmed}
          loading={busy}
          onPress={() => void submit()}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 18,
    paddingBottom: 40,
  },
  hero: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
  },
  point: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
});
