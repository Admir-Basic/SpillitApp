import { router } from 'expo-router';
import { Camera, Flame, Handshake, MessagesSquare, Star, Target, Trophy } from 'lucide-react-native';

import type { MemberTitleKey } from '@/api/generated/model';
import type { IconComponent } from '@/components/Icon';
import { useAppConfig } from '@/hooks/useAppConfig';
import type { Hue } from '@/theme';

/** Icon + hue per title (PLAN §3.11). Keys the app doesn't know yet (newer backend) are skipped. */
export const TITLE_VISUALS: Record<MemberTitleKey, { icon: IconComponent; hue: Hue }> = {
  star: { icon: Star, hue: 'sun' },
  oracle: { icon: Target, hue: 'sky' },
  loyal: { icon: Flame, hue: 'pink' },
  inSync: { icon: Handshake, hue: 'accent' },
  chatterbox: { icon: MessagesSquare, hue: 'primary' },
  photographer: { icon: Camera, hue: 'sky' },
  weeklyChamp: { icon: Trophy, hue: 'sun' },
};

/** `features.memberCard` from GET /v1/config — every entry point to the member card is hidden when it's `false`. */
export function useMemberCardEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.memberCard !== false;
}

export function openMemberCard(groupId: string, userId: string): void {
  router.push({ pathname: '/group/[id]/member/[userId]', params: { id: groupId, userId } });
}

export function knownTitles(titles: MemberTitleKey[]): MemberTitleKey[] {
  return titles.filter((key) => key in TITLE_VISUALS);
}
