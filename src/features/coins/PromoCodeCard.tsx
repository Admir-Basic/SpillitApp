import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { getErrorCode, useErrorMessage } from '@/api/errors';
import { useRedeemPromoCode } from '@/api/generated/endpoints/coins/coins';
import type { PromoRedeemResult } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { PillButton } from '@/components/PillButton';
import { TextField } from '@/components/TextField';
import { showToast } from '@/components/Toast';
import { invalidatePackViews } from '@/features/packs/invalidate';

import { applyCoinBalance, invalidateCoinViews } from './coinsCache';
import { useFormatCoins } from './format';
import { GroupPickerSheet } from './GroupPickerSheet';

const MODAL_GAP_MS = 420;
const CODE_MAX = 32;

/** Promo code (PLAN.md §7.1). Pack codes need a group: the screen's group, or the user picks one (PROMO_NEEDS_GROUP). */
export function PromoCodeCard({ groupId }: { groupId?: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const format = useFormatCoins();
  const errorMessage = useErrorMessage();
  const [code, setCode] = useState('');
  const [picking, setPicking] = useState(false);
  const redeem = useRedeemPromoCode();

  const onRedeemed = (res: PromoRedeemResult) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCode('');
    applyCoinBalance(qc, res.balance);
    invalidateCoinViews(qc);
    if (res.pack) invalidatePackViews(qc, res.pack.groupId);
    const parts = [
      res.coins > 0 ? t('coins.promo.gotCoins', { amount: format(res.coins) }) : null,
      res.pack ? t('coins.promo.gotPack', { name: res.pack.name }) : null,
      res.premium ? t('coins.promo.gotPremium') : null,
    ].filter(Boolean);
    showToast(parts.length > 0 ? parts.join(' · ') : t('coins.promo.redeemed'));
  };

  const submit = (forGroup?: string) => {
    const trimmed = code.trim();
    if (trimmed.length < 3) return;
    const target = forGroup ?? groupId;
    redeem.mutate(
      { data: { code: trimmed, ...(target ? { groupId: target } : {}) } },
      {
        onSuccess: onRedeemed,
        onError: (err) => {
          if (getErrorCode(err) === 'PROMO_NEEDS_GROUP' && !target) {
            setPicking(true);
            return;
          }
          Alert.alert(t('errors.title'), errorMessage(err));
        },
      },
    );
  };

  return (
    <Card>
      <AppText variant="heading">{t('coins.promo.title')}</AppText>
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            placeholder={t('coins.promo.placeholder')}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={CODE_MAX}
            showCounter={false}
            returnKeyType="done"
            onSubmitEditing={() => submit()}
          />
        </View>
      </View>
      <PillButton
        variant="soft"
        label={t('coins.promo.redeem')}
        loading={redeem.isPending}
        disabled={code.trim().length < 3}
        onPress={() => submit()}
      />
      <GroupPickerSheet
        visible={picking}
        title={t('coins.promo.pickGroup')}
        onClose={() => setPicking(false)}
        onPick={(id) => {
          setPicking(false);
          setTimeout(() => submit(id), MODAL_GAP_MS);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  flex: {
    flex: 1,
  },
});
