import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { requestPinWidget } from 'react-native-android-widget';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { PillButton } from '@/components/PillButton';
import { showToast } from '@/components/Toast';

import { WIDGET_MEDIUM, WIDGET_SMALL } from './store';
import { useWidgetsEnabled } from './useWidgetSync';

/**
 * Settings → "Add the widget" (PLAN.md §3.18). Android 8+: asks the launcher to pin the widget
 * (`requestPinWidget` resolves `false` when the launcher can't do it → the manual steps as a toast).
 * iOS has no such API — only the manual steps are shown. Hidden unless `features.widgets === true`.
 */
export function AddWidgetCard() {
  const { t } = useTranslation();
  const enabled = useWidgetsEnabled();
  const [busy, setBusy] = useState<string | null>(null);
  if (!enabled) return null;

  const pin = async (widgetName: string) => {
    setBusy(widgetName);
    try {
      const accepted = await requestPinWidget({ widgetName });
      showToast(t(accepted ? 'widget.hint.requested' : 'widget.hint.manual'));
    } catch (err) {
      console.warn('[widget] pin request failed', err);
      showToast(t('widget.hint.manual'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <AppText variant="heading">{t('widget.hint.title')}</AppText>
      <AppText variant="body">{t('widget.hint.body')}</AppText>
      {Platform.OS === 'android' ? (
        <View style={styles.row}>
          <PillButton
            size="sm"
            variant="soft"
            label={t('widget.picker.smallName')}
            accessibilityHint={t('widget.hint.add')}
            loading={busy === WIDGET_SMALL}
            disabled={busy !== null}
            onPress={() => void pin(WIDGET_SMALL)}
          />
          <PillButton
            size="sm"
            variant="soft"
            label={t('widget.picker.mediumName')}
            accessibilityHint={t('widget.hint.add')}
            loading={busy === WIDGET_MEDIUM}
            disabled={busy !== null}
            onPress={() => void pin(WIDGET_MEDIUM)}
          />
        </View>
      ) : null}
      <AppText variant="caption">{t('widget.hint.manual')}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});
