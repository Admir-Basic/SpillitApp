import { Headset } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { SupportMessage } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { alpha, onColor, useTheme } from '@/theme';

import { formatDateTime } from './supportVisuals';

const AVATAR = 32;

type Props = {
  message: SupportMessage;
  /** First support message of a run → avatar + "Spillit support" label. */
  showAuthor: boolean;
};

/**
 * One support thread message: mine on the right in deep violet (foreground via onColor), support on
 * a bordered surface with a headset tile, system notes centered and muted.
 */
function SupportBubbleBase({ message, showAuthor }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radii } = useTheme();
  const time = formatDateTime(message.createdAt, i18n.language);

  if (message.authorType === 'SYSTEM') {
    return (
      <View style={styles.system}>
        <AppText variant="caption" center>
          {message.text}
        </AppText>
        <AppText variant="caption" center>
          {time}
        </AppText>
      </View>
    );
  }

  const mine = message.authorType === 'USER';
  const bubbleBg = mine ? colors.primaryDeep : colors.surface;
  const textColor = mine ? onColor(bubbleBg) : colors.text;
  const metaColor = mine ? alpha(textColor, 0.8) : colors.textMuted;

  return (
    <View style={[styles.row, mine ? styles.rowMine : null, showAuthor ? styles.rowFirst : null]}>
      {!mine ? (
        <View style={styles.avatarCol}>
          {showAuthor ? <IconTile icon={Headset} hue="sky" size={AVATAR} /> : null}
        </View>
      ) : null}
      <View style={[styles.col, mine ? styles.colMine : null]}>
        {showAuthor && !mine ? (
          <AppText variant="label" color="skyText" numberOfLines={1} style={styles.author}>
            {t('support.supportName')}
          </AppText>
        ) : null}
        <View
          style={[
            styles.bubble,
            mine ? styles.bubbleMine : styles.bubbleOther,
            { backgroundColor: bubbleBg, borderColor: mine ? bubbleBg : colors.border, borderRadius: radii.input },
          ]}
        >
          <AppText selectable style={[styles.text, { color: textColor }]}>
            {message.text}
          </AppText>
          <AppText variant="caption" style={[styles.time, mine ? styles.timeMine : null, { color: metaColor }]}>
            {time}
          </AppText>
        </View>
      </View>
    </View>
  );
}

export const SupportBubble = memo(SupportBubbleBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  rowMine: {
    justifyContent: 'flex-end',
  },
  rowFirst: {
    marginTop: 14,
  },
  avatarCol: {
    width: AVATAR,
  },
  col: {
    maxWidth: '80%',
    gap: 4,
  },
  colMine: {
    alignItems: 'flex-end',
  },
  author: {
    marginLeft: 4,
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    gap: 4,
  },
  bubbleMine: {
    borderBottomRightRadius: 6,
  },
  bubbleOther: {
    borderBottomLeftRadius: 6,
  },
  text: {
    fontSize: 16,
    lineHeight: 22,
  },
  time: {
    fontSize: 11,
  },
  timeMine: {
    textAlign: 'right',
  },
  system: {
    alignItems: 'center',
    gap: 2,
    marginVertical: 12,
    paddingHorizontal: 24,
  },
});
