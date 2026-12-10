import { useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Bug, ChevronRight, Inbox, Lightbulb, Moon, Smartphone, Sun, UserX } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getGetMeQueryKey, updateMe } from '@/api/generated/endpoints/me/me';
import { useListMyTickets } from '@/api/generated/endpoints/support/support';
import type { Locale, Me } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Icon, type IconComponent } from '@/components/Icon';
import { IconTile, type TileHue } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { TextPromptSheet } from '@/components/TextPromptSheet';
import { showToast } from '@/components/Toast';
import { env } from '@/config/env';
import { ApiServerSheet } from '@/features/session/ApiServerSheet';
import { UnreadBadge } from '@/features/support/UnreadBadge';
import { AddWidgetCard } from '@/features/widget/AddWidgetCard';
import { useAlertError } from '@/hooks/useAlertError';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { invalidateAllGroups } from '@/features/settings/avatar';
import { useAvatarEditor } from '@/features/settings/useAvatarEditor';
import { appVersion, saveLanguage } from '@/features/session/auth';
import { useSessionStore } from '@/stores/session';
import {
  linearGradient,
  onGradient,
  saveThemePreference,
  THEME_PREFERENCES,
  type ThemePreference,
  useTheme,
  useThemePreferenceStore,
} from '@/theme';

const DISPLAY_NAME_MAX = 30;
const LANGUAGES: Locale[] = ['en', 'bs'];
const THEME_ICON: Record<ThemePreference, IconComponent> = { system: Smartphone, light: Sun, dark: Moon };

/**
 * Settings (PLAN.md §4.11) — Faza 1 subset.
 * Support (Faza 4): report a problem, idea / question, My tickets (unread badge).
 * TODO(Faza 3): Apple/Google account linking, sign out.
 * Danger zone: Delete account → /delete-account (Faza 6).
 * TODO(Faza 6): global notifications, legal links, rate us, promo code.
 */
export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const { colors, radii, gradients } = useTheme();
  const themePreference = useThemePreferenceStore((s) => s.preference);
  const selectedFg = onGradient(gradients.primary);
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const user = useSessionStore((s) => s.user);
  const [editingName, setEditingName] = useState(false);
  const [copied, setCopied] = useState(false);
  const [serverSheet, setServerSheet] = useState(false);
  const tickets = useListMyTickets();
  useRefreshOnFocus(tickets.refetch);
  const unreadTickets = tickets.data?.unreadTotal ?? 0;

  const applyMe = (me: Me) => {
    useSessionStore.getState().setUser(me);
    queryClient.setQueryData(getGetMeQueryKey(), me);
  };

  const changeLanguage = async (locale: Locale) => {
    if (locale === i18n.language) return;
    await saveLanguage(locale);
    try {
      applyMe(await updateMe({ locale }));
      // Backend-localized content (questions, pack names) follows the new language.
      invalidateAllGroups(queryClient);
    } catch (err) {
      alertError(err);
    }
  };

  const avatarEditor = useAvatarEditor();

  const copyId = async () => {
    if (!user) return;
    await Clipboard.setStringAsync(user.id);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const name = user?.displayName ?? '';

  return (
    <Screen edges={['bottom']}>
      {avatarEditor.sheet}
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.profile}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('avatar.title')} onPress={avatarEditor.open}>
            <Avatar uri={user?.avatarUrl} name={name || '?'} size={96} ring="accent" />
          </Pressable>
          <AppText variant="title">{name || t('settings.noName')}</AppText>
          <View style={styles.row}>
            <PillButton
              size="sm"
              variant="primary"
              label={t('settings.changePhoto')}
              loading={avatarEditor.busy}
              onPress={avatarEditor.open}
            />
            <PillButton size="sm" variant="soft" label={t('settings.changeName')} onPress={() => setEditingName(true)} />
          </View>
        </Card>

        <Card>
          <AppText variant="heading">{t('settings.theme')}</AppText>
          <View style={styles.themeRow}>
            {THEME_PREFERENCES.map((pref) => {
              const active = themePreference === pref;
              return (
                <Pressable
                  key={pref}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => void saveThemePreference(pref)}
                  style={({ pressed }) => [
                    styles.themeOption,
                    {
                      borderRadius: radii.input,
                      backgroundColor: active ? colors.primary : colors.surfaceAlt,
                      backgroundImage: active ? linearGradient(gradients.primary) : undefined,
                      borderColor: active ? colors.primary : colors.border,
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                    },
                  ]}
                >
                  <View style={styles.themeIcon}>
                    <Icon icon={THEME_ICON[pref]} size={24} color={active ? selectedFg : colors.text} />
                  </View>
                  <AppText variant="bodyStrong" style={{ color: active ? selectedFg : colors.text }}>
                    {t(`settings.themes.${pref}`)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card>
          <AppText variant="heading">{t('settings.language')}</AppText>
          <View style={styles.row}>
            {LANGUAGES.map((lng) => {
              const active = i18n.language === lng;
              return (
                <Pressable
                  key={lng}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => void changeLanguage(lng)}
                  style={[
                    styles.lang,
                    {
                      borderRadius: radii.pill,
                      backgroundColor: active ? colors.primary : colors.surfaceAlt,
                      backgroundImage: active ? linearGradient(gradients.primary) : undefined,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <AppText variant="bodyStrong" style={{ color: active ? selectedFg : colors.text }}>
                    {t(`settings.languages.${lng}`)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card>
          <AppText variant="heading">{t('settings.account')}</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('invite.copyHint')}
            onPress={() => void copyId()}
            style={[styles.idRow, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderRadius: radii.input }]}
          >
            <View style={styles.flex}>
              <AppText variant="label">{t('settings.userId')}</AppText>
              <AppText variant="caption" color="text" numberOfLines={1}>
                {user?.id}
              </AppText>
            </View>
            <AppText variant="label" color="highlight">
              {copied ? t('common.copied') : t('common.copy')}
            </AppText>
          </Pressable>
        </Card>

        <Card>
          <AppText variant="heading">{t('settings.support')}</AppText>
          <View style={styles.supportList}>
            <SupportRow
              icon={Bug}
              hue="pink"
              label={t('settings.supportReport')}
              onPress={() => router.push({ pathname: '/support/new', params: { category: 'BUG' } })}
            />
            <SupportRow
              icon={Lightbulb}
              hue="sun"
              label={t('settings.supportIdea')}
              onPress={() => router.push({ pathname: '/support/new', params: { category: 'FEEDBACK' } })}
            />
            <SupportRow
              icon={Inbox}
              hue="sky"
              label={t('settings.supportTickets')}
              badge={unreadTickets}
              badgeLabel={t('settings.supportUnread', { count: unreadTickets })}
              onPress={() => router.push('/support')}
            />
          </View>
        </Card>

        {/* Home-screen widget hint + "pin" request (PLAN.md §3.18) — renders nothing unless features.widgets is on. */}
        <AddWidgetCard />

        {/* Danger zone (PLAN.md §14.1): account deletion — consequences + typed confirmation on its own screen. */}
        <Card borderTone="danger">
          <AppText variant="heading" color="danger">
            {t('deleteAccount.dangerZone')}
          </AppText>
          <SupportRow
            icon={UserX}
            hue="danger"
            label={t('deleteAccount.row')}
            hint={t('deleteAccount.rowHint')}
            onPress={() => router.push('/delete-account')}
          />
        </Card>

        <AppText variant="caption" center>
          {t('settings.version', { version: appVersion() ?? '—' })}
        </AppText>
        {!env.isProduction ? (
          <Pressable accessibilityRole="button" onPress={() => setServerSheet(true)}>
            <AppText variant="caption" color="highlight" center>
              {t('devServer.current', { url: env.apiUrl })}
            </AppText>
          </Pressable>
        ) : null}
      </ScrollView>
      <ApiServerSheet visible={serverSheet} onClose={() => setServerSheet(false)} onSaved={() => showToast(t('devServer.restart'))} />

      <TextPromptSheet
        key={editingName ? 'open' : 'closed'}
        visible={editingName}
        title={t('settings.changeName')}
        initialValue={name}
        maxLength={DISPLAY_NAME_MAX}
        placeholder={t('settings.namePlaceholder')}
        onClose={() => setEditingName(false)}
        onSubmit={async (displayName) => applyMe(await updateMe({ displayName }))}
      />
    </Screen>
  );
}

type SupportRowProps = {
  icon: IconComponent;
  hue: TileHue;
  label: string;
  onPress: () => void;
  badge?: number;
  badgeLabel?: string;
  hint?: string;
};

function SupportRow({ icon, hue, label, onPress, badge = 0, badgeLabel = '', hint }: SupportRowProps) {
  const { colors, radii } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.supportRow,
        { backgroundColor: pressed ? colors.surfaceAlt : 'transparent', borderRadius: radii.input },
      ]}
    >
      <IconTile icon={icon} hue={hue} size={40} />
      <AppText variant="bodyStrong" style={styles.flex}>
        {label}
      </AppText>
      <UnreadBadge count={badge} label={badgeLabel} />
      <Icon icon={ChevronRight} size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 18,
  },
  profile: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  lang: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderWidth: 2,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  themeOption: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    borderWidth: 2,
  },
  themeIcon: {
    paddingVertical: 3,
  },
  flex: {
    flex: 1,
  },
  supportList: {
    gap: 2,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
    marginHorizontal: -6,
  },
});
