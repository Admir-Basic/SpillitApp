import { useTranslation } from 'react-i18next';

import type { GroupDetail } from '@/api/generated/model';
import { Section } from '@/features/info/Section';

import { DEFAULT_TONE, TonePicker, useToneEnabled } from './TonePicker';

/** Info tab, non-admins: the group's current tone, read-only (the admin changes it in the group settings). */
export function ToneSection({ group }: { group: GroupDetail }) {
  const { t } = useTranslation();
  const enabled = useToneEnabled();
  if (!enabled) return null;
  return (
    <Section title={t('tone.title')} hue="sky">
      <TonePicker value={group.tone ?? DEFAULT_TONE} />
    </Section>
  );
}
