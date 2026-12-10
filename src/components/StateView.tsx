import { CloudOff, TriangleExclamationPoint, WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { isNetworkError, useErrorMessage } from '@/api/errors';
import { useIsOnline } from '@/features/offline/useIsOnline';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconComponent } from './Icon';
import { IconTile, type TileHue } from './IconTile';
import { PillButton } from './PillButton';

/**
 * Loading / error / empty states — every list or screen that loads data uses these:
 * `LoadingView` (offline → "waiting for connection" instead of an endless spinner), `ErrorView` (always with Retry
 * when it can be retried; network errors get a friendly offline message + icon), `EmptyView` (lucide tile, title,
 * body, optional action), `InlineError` (small retry row inside a card / list).
 */
export function LoadingView({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const online = useIsOnline();
  return (
    <View style={compact ? styles.compact : styles.center} accessibilityLiveRegion="polite">
      <ActivityIndicator size={compact ? 'small' : 'large'} color={colors.highlight} />
      {!online ? (
        <View style={styles.waiting}>
          <Icon icon={WifiOff} size={16} color={colors.textMuted} />
          <AppText variant="caption">{t('offline.waiting')}</AppText>
        </View>
      ) : null}
    </View>
  );
}

type ErrorProps = {
  error: unknown;
  onRetry?: () => void;
};

export function ErrorView({ error, onRetry }: ErrorProps) {
  const { t } = useTranslation();
  const message = useErrorMessage();
  const online = useIsOnline();
  const network = isNetworkError(error);
  return (
    <View style={styles.center}>
      {network ? (
        <IconTile icon={online ? CloudOff : WifiOff} hue="sun" size={64} />
      ) : (
        <IconTile icon={TriangleExclamationPoint} hue="danger" size={64} />
      )}
      <AppText variant="heading" center accessibilityLiveRegion="polite">
        {message(error)}
      </AppText>
      {onRetry ? <PillButton variant="primary" size="sm" label={t('common.retry')} onPress={onRetry} /> : null}
    </View>
  );
}

/** Small "couldn't load · Try again" row for errors inside a card or a list. */
export function InlineError({ error, onRetry }: ErrorProps) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const message = useErrorMessage();
  const network = isNetworkError(error);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('common.retry')}
      disabled={!onRetry}
      onPress={onRetry}
      style={({ pressed }) => [
        styles.inline,
        { backgroundColor: pressed ? colors.surfaceAlt : 'transparent', borderRadius: radii.input },
      ]}
    >
      <Icon icon={network ? WifiOff : TriangleExclamationPoint} size={18} color={network ? colors.sunText : colors.danger} />
      <AppText variant="bodyStrong" style={styles.flex}>
        {message(error)}
      </AppText>
      {onRetry ? (
        <AppText variant="label" color="highlight">
          {t('common.retry')}
        </AppText>
      ) : null}
    </Pressable>
  );
}

type EmptyProps = {
  icon: IconComponent;
  hue?: TileHue;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
  /** Smaller tile, no flex fill — for an empty section inside a card or list. */
  compact?: boolean;
};

export function EmptyView({ icon, hue = 'primary', title, body, action, compact = false }: EmptyProps) {
  return (
    <View style={compact ? styles.compact : styles.center}>
      <IconTile icon={icon} hue={hue} size={compact ? 48 : 72} />
      <AppText variant={compact ? 'bodyStrong' : 'heading'} center>
        {title}
      </AppText>
      {body ? (
        <AppText color="textMuted" center>
          {body}
        </AppText>
      ) : null}
      {action ? <PillButton variant="soft" size="sm" label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 32,
  },
  compact: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    marginHorizontal: -6,
  },
  flex: {
    flex: 1,
  },
});
