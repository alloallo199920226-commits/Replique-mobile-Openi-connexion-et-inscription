import { getGetPaymentChannelsQueryKey, useGetPaymentChannels, type Resource } from '@workspace/api-client-react';
import { str } from './api';

export const useChannels = () => {
  const q = useGetPaymentChannels({ query: { staleTime: 30_000, refetchOnMount: 'always', queryKey: getGetPaymentChannelsQueryKey() } });
  const list = [...(q.data || [])].filter((r) => r.active !== false).sort((a, b) => Number(a.data.order ?? 0) - Number(b.data.order ?? 0));
  return { q, list };
};
export const ussdFor = (r: Resource, amount: number) => str(r.data.ussd_template).replace(/\{amount\}/g, String(amount)).replace(/\{account\}/g, str(r.data.merchant_account));
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export const dialCode = (code?: string) => { const c = (code || '').replace(/\D/g, ''); return c ? `+${c}` : ''; };
