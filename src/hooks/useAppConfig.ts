import { useGetConfig } from '@/api/generated/endpoints/config/config';

/** GET /v1/config — prices, limits, rewards (never hard-code these in the app). */
export function useAppConfig() {
  const query = useGetConfig({ query: { staleTime: 10 * 60_000 } });
  return { config: query.data, limits: query.data?.limits, ...query };
}
