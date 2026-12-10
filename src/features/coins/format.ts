import { useTranslation } from 'react-i18next';

/** Locale-aware integer formatting for coin amounts ("5,000" / "5.000"). */
export function useFormatCoins(): (amount: number) => string {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  return (amount) => {
    try {
      return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount);
    } catch {
      return String(amount);
    }
  };
}
