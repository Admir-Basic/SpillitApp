import { Camera, ImagePlus, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { MemberLite, PhotoChallenge } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { PressableScale } from '@/components/PressableScale';
import { type Hue, useTheme } from '@/theme';

import { LockedPhotoGrid } from './PhotoGrid';
import { PhotoMembersRow } from './PhotoHeader';
import type { PhotoUpload } from './usePhotoUpload';

type Props = {
  challenge: PhotoChallenge;
  /** Group members who already sent a photo (group members minus `notSubmitted`). */
  sent: MemberLite[];
  upload: PhotoUpload;
};

/**
 * OPEN and my photo is missing: why the others' photos are hidden, the two ways to add mine, locked placeholders
 * for the photos already sent, and who has / has not sent one.
 */
export function PhotoSubmitPanel({ challenge, sent, upload }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();

  return (
    <View style={styles.panel}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.pinkSoft, borderColor: colors.pink, borderRadius: radii.card, boxShadow: shadows.card },
        ]}
      >
        <AppText variant="heading">{t('photo.submit.title')}</AppText>
        <AppText color="text">{t('photo.submit.body')}</AppText>
        <View style={styles.sources}>
          <SourceButton
            icon={Camera}
            hue="pink"
            label={t('photo.source.camera')}
            disabled={upload.busy}
            onPress={() => upload.pick('camera')}
          />
          <SourceButton
            icon={ImagePlus}
            hue="sky"
            label={t('photo.source.library')}
            disabled={upload.busy}
            onPress={() => upload.pick('library')}
          />
        </View>
      </View>

      {challenge.submissionsCount > 0 ? (
        <View style={styles.section}>
          <AppText variant="label">{t('photo.locked.title', { count: challenge.submissionsCount })}</AppText>
          <LockedPhotoGrid count={challenge.submissionsCount} />
        </View>
      ) : (
        <AppText variant="caption" center>
          {t('photo.submit.beFirst')}
        </AppText>
      )}

      <PhotoMembersRow title={t('photo.members.sent')} members={sent} />
      <PhotoMembersRow title={t('photo.members.waiting')} members={challenge.notSubmitted} />
    </View>
  );
}

type SourceProps = {
  icon: LucideIcon;
  hue: Hue;
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function SourceButton({ icon, hue, label, disabled, onPress }: SourceProps) {
  const { colors, radii } = useTheme();
  return (
    <PressableScale
      scaleTo={0.96}
      containerStyle={styles.flex}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.source, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.input }]}
    >
      <IconTile icon={icon} hue={hue} tone="solid" size={48} />
      <AppText variant="bodyStrong" center>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: 20,
  },
  card: {
    padding: 18,
    gap: 10,
    borderWidth: 2,
  },
  sources: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  flex: {
    flex: 1,
  },
  source: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  section: {
    gap: 10,
  },
});
