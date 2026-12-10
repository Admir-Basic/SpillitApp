import {
  Bug,
  CreditCard,
  Flag,
  Lightbulb,
  Mail,
  PackageX,
  Trash,
  UserRoundX,
} from 'lucide-react-native';

import type { SupportTicketCategory, SupportTicketStatus } from '@/api/generated/model';
import type { IconComponent } from '@/components/Icon';
import type { TileHue } from '@/components/IconTile';
import type { Hue } from '@/theme';

/** Icon + tile colour per ticket category (list rows, category picker). */
export const CATEGORY_VISUALS: Record<SupportTicketCategory, { icon: IconComponent; hue: TileHue }> = {
  BUG: { icon: Bug, hue: 'pink' },
  FEEDBACK: { icon: Lightbulb, hue: 'sun' },
  CONTACT: { icon: Mail, hue: 'sky' },
  PACK_PROBLEM: { icon: PackageX, hue: 'primary' },
  REPORT_USER: { icon: UserRoundX, hue: 'pink' },
  REPORT_QUESTION: { icon: Flag, hue: 'pink' },
  PAYMENT: { icon: CreditCard, hue: 'accent' },
  DELETE_ACCOUNT: { icon: Trash, hue: 'danger' },
};

/**
 * Status chip look (same language as the group slots): waiting for me = pink solid,
 * waiting for support = sun, resolved = sky, closed = neutral.
 */
export const STATUS_CHIP: Record<SupportTicketStatus, { hue: Hue; tone: 'solid' | 'soft' | 'neutral' }> = {
  PENDING_USER: { hue: 'pink', tone: 'solid' },
  OPEN: { hue: 'sun', tone: 'soft' },
  RESOLVED: { hue: 'sky', tone: 'soft' },
  CLOSED: { hue: 'primary', tone: 'neutral' },
};

/** Loose client-side check; the backend validates the address properly. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

/** "3 Dec, 14:05" in the app language. */
export function formatDateTime(iso: string, locale: string): string {
  try {
    return new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}
