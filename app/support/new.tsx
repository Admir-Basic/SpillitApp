import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CircleCheck, Info } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useGetGroupPack } from '@/api/generated/endpoints/packs/packs';
import {
  getGetMyTicketQueryKey,
  getListMyTicketsQueryKey,
  useCreateTicket,
} from '@/api/generated/endpoints/support/support';
import { type SupportCreateTicketRequest, SupportTicketCategory } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { showToast } from '@/components/Toast';
import { collectDeviceInfo } from '@/features/support/deviceInfo';
import { CATEGORY_VISUALS, looksLikeEmail } from '@/features/support/supportVisuals';
import { useAlertError } from '@/hooks/useAlertError';
import { useTheme } from '@/theme';

const SUBJECT_MAX = 120;
const TEXT_MAX = 4000;
const EMAIL_MAX = 200;

const CATEGORIES = Object.values(SupportTicketCategory) as string[];

function isCategory(value: string | undefined): value is SupportTicketCategory {
  return !!value && CATEGORIES.includes(value);
}

/** Order shown to the user; PACK_PROBLEM only when opened from a pack. */
function categoryChoices(preset: SupportTicketCategory | null, fromPack: boolean): SupportTicketCategory[] {
  const list: SupportTicketCategory[] = ['BUG', 'FEEDBACK', 'PAYMENT'];
  if (fromPack) list.push('PACK_PROBLEM');
  list.push('CONTACT', 'DELETE_ACCOUNT');
  // Other entry points (e.g. a report) can preselect a category that isn't in the default list.
  if (preset && !list.includes(preset)) list.unshift(preset);
  return list;
}

type Params = { category?: string; groupId?: string; packSlug?: string };

/**
 * New support ticket (PLAN.md §4.11, §10.6). Params preselect `category`, attach `groupId` and — for a
 * pack problem — `packSlug` (refType 'pack'). Device info is attached automatically. Success → the thread.
 */
export default function NewTicketScreen() {
  const params = useLocalSearchParams<Params>();
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const queryClient = useQueryClient();
  const alertError = useAlertError();

  const packSlug = params.packSlug || undefined;
  const groupId = params.groupId || undefined;
  const preset = isCategory(params.category) ? params.category : null;
  const choices = categoryChoices(preset, !!packSlug);

  const [category, setCategory] = useState<SupportTicketCategory>(preset ?? (packSlug ? 'PACK_PROBLEM' : 'BUG'));
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);

  // Pack name for the context line (the slug alone means nothing to the user).
  const pack = useGetGroupPack(groupId ?? '', packSlug ?? '', { query: { enabled: !!groupId && !!packSlug } });
  const packName = pack.data?.pack.name ?? packSlug;
  const aboutPack = category === 'PACK_PROBLEM' && !!packSlug;

  const trimmedEmail = email.trim();
  const emailInvalid = trimmedEmail.length > 0 && !looksLikeEmail(trimmedEmail);
  const valid = text.trim().length > 0 && !emailInvalid;

  const create = useCreateTicket({
    mutation: {
      onSuccess: (detail) => {
        queryClient.setQueryData(getGetMyTicketQueryKey(detail.ticket.id), detail);
        void queryClient.invalidateQueries({ queryKey: getListMyTicketsQueryKey() });
        showToast(t('support.new.sent'));
        router.replace({ pathname: '/support/[id]', params: { id: detail.ticket.id } });
      },
      onError: (err) => alertError(err),
    },
  });

  const submit = () => {
    if (!valid || create.isPending) return;
    const label = t(`support.categories.${category}`);
    const fallbackSubject = aboutPack && packName ? `${label}: ${packName}` : label;
    const data: SupportCreateTicketRequest = {
      category,
      subject: (subject.trim() || fallbackSubject).slice(0, SUBJECT_MAX),
      text: text.trim(),
      deviceInfo: collectDeviceInfo(),
      ...(groupId ? { groupId } : {}),
      ...(aboutPack ? { refType: 'pack', refId: packSlug } : {}),
      ...(trimmedEmail ? { contactEmail: trimmedEmail } : {}),
    };
    create.mutate({ data });
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: t('support.new.title') }} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AppText variant="heading">{t('support.new.categoryTitle')}</AppText>
          <View style={styles.categories} accessibilityRole="radiogroup">
            {choices.map((c) => {
              const selected = c === category;
              const visual = CATEGORY_VISUALS[c];
              return (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setCategory(c)}
                  style={({ pressed }) => [
                    styles.category,
                    {
                      backgroundColor: selected ? colors.primarySoft : colors.surface,
                      borderColor: selected ? colors.primary : colors.border,
                      borderRadius: radii.card,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    },
                  ]}
                >
                  <IconTile icon={visual.icon} hue={visual.hue} size={40} background={selected ? colors.surface : undefined} />
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong">{t(`support.categories.${c}`)}</AppText>
                    <AppText variant="caption" color={selected ? 'text' : 'textMuted'}>
                      {t(`support.categoryHints.${c}`)}
                    </AppText>
                  </View>
                  {selected ? <Icon icon={CircleCheck} size={22} color={colors.highlight} /> : null}
                </Pressable>
              );
            })}
          </View>

          {aboutPack && packName ? (
            <AppText variant="label" color="primaryText">
              {t('support.new.packAbout', { name: packName })}
            </AppText>
          ) : null}
          {category === 'DELETE_ACCOUNT' ? (
            <Card tone="sunSoft" borderTone="sun">
              <AppText>{t('support.new.deleteNote')}</AppText>
            </Card>
          ) : null}

          <TextField
            label={t('support.new.subject')}
            value={subject}
            onChangeText={setSubject}
            placeholder={t('support.new.subjectPlaceholder')}
            maxLength={SUBJECT_MAX}
            showCounter={false}
            returnKeyType="next"
          />
          <TextField
            label={t('support.new.message')}
            value={text}
            onChangeText={setText}
            placeholder={t('support.new.messagePlaceholder')}
            maxLength={TEXT_MAX}
            multiline
          />
          <View style={styles.field}>
            <TextField
              label={t('support.new.email')}
              value={email}
              onChangeText={setEmail}
              onBlur={() => setEmailTouched(true)}
              placeholder={t('support.new.emailPlaceholder')}
              maxLength={EMAIL_MAX}
              showCounter={false}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
            />
            {emailInvalid && emailTouched ? (
              <AppText variant="caption" color="danger">
                {t('support.new.emailInvalid')}
              </AppText>
            ) : (
              <AppText variant="caption">{t('support.new.emailHint')}</AppText>
            )}
          </View>

          <View style={[styles.note, { backgroundColor: colors.surfaceAlt, borderRadius: radii.input }]}>
            <Icon icon={Info} size={18} color={colors.textMuted} />
            <AppText variant="caption" style={styles.flex}>
              {t('support.new.deviceNote')}
            </AppText>
          </View>

          <PillButton label={t('support.new.send')} disabled={!valid} loading={create.isPending} onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 18,
  },
  categories: {
    gap: 10,
  },
  category: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 2,
  },
  field: {
    gap: 6,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
});
