import type { TFunction } from 'i18next';
import { router } from 'expo-router';
import { CalendarCheck, Camera, Handshake, MessagesSquare, Star, Target } from 'lucide-react-native';

import type { RecapMember, WeeklyAwardEntry, WeeklyAwardKey } from '@/api/generated/model';
import type { IconComponent } from '@/components/Icon';
import { useAppConfig } from '@/hooks/useAppConfig';
import type { Hue } from '@/theme';

/** The "awards are in" card stays on the Voting tab for this many days after the awards were created. */
export const AWARDS_FRESH_DAYS = 7;

/** Icon + hue per award (PLAN §3.10). Keys the app doesn't know yet (newer backend) are skipped. */
export const AWARD_VISUALS: Record<WeeklyAwardKey, { icon: IconComponent; hue: Hue }> = {
  star: { icon: Star, hue: 'sun' },
  inSync: { icon: Handshake, hue: 'accent' },
  oracle: { icon: Target, hue: 'sky' },
  alwaysThere: { icon: CalendarCheck, hue: 'primary' },
  chatterbox: { icon: MessagesSquare, hue: 'pink' },
  photo: { icon: Camera, hue: 'sky' },
};

/** `features.weeklyAwards` from GET /v1/config — everything about weekly awards is hidden when it's `false`. */
export function useAwardsEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.weeklyAwards !== false;
}

export function isAwardsFresh(createdAt: string, now: number): boolean {
  const age = now - Date.parse(createdAt);
  // A little slack for a device clock that runs behind the server.
  return age >= -3_600_000 && age <= AWARDS_FRESH_DAYS * 86_400_000;
}

export function openAwards(groupId: string, awardId: string): void {
  router.push({ pathname: '/group/[id]/awards/[awardId]', params: { id: groupId, awardId } });
}

/** Only the awards this app version can draw. */
export function knownAwards(awards: WeeklyAwardEntry[]): WeeklyAwardEntry[] {
  return awards.filter((a) => a.key in AWARD_VISUALS);
}

/** Nickname, or "Former member" for someone who left / deleted their account. */
export function awardMemberName(member: RecapMember, t: TFunction): string {
  return member.nickname ?? t('recap.formerMember');
}
