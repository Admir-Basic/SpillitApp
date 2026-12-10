import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useErrorMessage } from '@/api/errors';
import { useCreateReport } from '@/api/generated/endpoints/reports/reports';
import { type CreateReportRequestTargetType, ReportReason } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { TextField } from '@/components/TextField';
import { showToast } from '@/components/Toast';
import { onColor, useTheme } from '@/theme';

export type ReportTarget = {
  type: CreateReportRequestTargetType;
  id: string;
  /** Shown in the title ("Report Mirza"). */
  name?: string;
};

type Props = {
  groupId: string;
  /** null = hidden. Remount (key) per target to reset the form. */
  target: ReportTarget | null;
  onClose: () => void;
};

const DETAILS_MAX = 500;
const REASONS = Object.values(ReportReason);

/** Report a member / message / question (PLAN.md §10.7): reason + optional details → thank-you toast. */
export function ReportSheet({ groupId, target, onClose }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const errorMessage = useErrorMessage();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');

  const report = useCreateReport({
    mutation: {
      onSuccess: () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onClose();
        showToast(t('report.thanks'));
      },
    },
  });

  const title =
    target?.type === 'USER'
      ? t('report.titleUser', { name: target.name ?? '' })
      : target?.type === 'MESSAGE'
        ? t('report.titleMessage')
        : target?.type === 'PHOTO'
          ? t('report.titlePhoto')
          : target?.type === 'ANSWER'
            ? t('write.reportTitle')
            : t('report.titleQuestion');

  const submit = () => {
    if (!target || !reason) return;
    const trimmed = details.trim();
    report.mutate({
      data: { groupId, targetType: target.type, targetId: target.id, reason, details: trimmed || undefined },
    });
  };

  return (
    <Sheet visible={target !== null} onClose={onClose} title={title}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText variant="label">{t('report.reasonLabel')}</AppText>
        <View style={styles.reasons}>
          {REASONS.map((r) => {
            const selected = reason === r;
            return (
              <Pressable
                key={r}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setReason(r)}
                style={({ pressed }) => [
                  styles.reason,
                  {
                    borderRadius: radii.pill,
                    backgroundColor: selected ? colors.primary : colors.surfaceAlt,
                    borderColor: selected ? colors.primary : colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <AppText variant="bodyStrong" style={{ color: selected ? onColor(colors.primary) : colors.text }}>
                  {t(`report.reasons.${r}`)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <TextField
          label={t('report.detailsLabel')}
          placeholder={t('report.detailsPlaceholder')}
          value={details}
          onChangeText={setDetails}
          maxLength={DETAILS_MAX}
          multiline
        />
        <AppText variant="caption">{t('report.note')}</AppText>
        {report.error ? <AppText color="danger">{errorMessage(report.error)}</AppText> : null}
        <PillButton label={t('report.submit')} disabled={!reason} loading={report.isPending} onPress={submit} />
        <PillButton variant="ghost" label={t('common.cancel')} onPress={onClose} />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
  },
  reasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reason: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 2,
  },
});
