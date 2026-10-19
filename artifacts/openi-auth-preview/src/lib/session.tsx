import type { ReactNode } from 'react';
import { Redirect } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { useGetAccount, getGetAccountQueryKey, useGetCountries, getGetCountriesQueryKey, useGetPlatformConfig, getGetPlatformConfigQueryKey, type Account } from '@workspace/api-client-react';
import { errMsg, errStatus } from './api';
import { ErrorBox, Loading } from './ui';

export function useSession() {
  const q = useGetAccount({ query: { retry: false, staleTime: 10_000, refetchOnWindowFocus: true, refetchInterval: 30_000, queryKey: getGetAccountQueryKey() } });
  const st = q.error ? errStatus(q.error) : undefined;
  const unauth = st === 401 || st === 403;
  return { account: unauth ? undefined : q.data, loading: q.isLoading, unauth, error: q.error && !unauth ? q.error : null, refetch: q.refetch };
}
export function useAccount(): Account {
  return useSession().account as Account;
}
export function useAuthReset() {
  const qc = useQueryClient();
  return (acct?: Account) => { try { Object.keys(sessionStorage).filter((x) => x.startsWith('openi:notify-seen:')).forEach((x) => sessionStorage.removeItem(x)); } catch { /* ignore */ } qc.clear(); if (acct) qc.setQueryData(getGetAccountQueryKey(), acct); };
}
export function useConfig() {
  return useGetPlatformConfig({ query: { staleTime: 300_000, retry: 1, queryKey: getGetPlatformConfigQueryKey() } });
}
export function useCountryInfo() {
  const acct = useSession().account;
  const { data } = useGetCountries({ query: { staleTime: 300_000, queryKey: getGetCountriesQueryKey() } });
  const c = data?.find((x) => x.code === acct?.country);
  const isBenin = !!acct && (/^(\+?229|BJ|BEN)$/i.test(acct.country) || /^\+?229/.test(acct.phone) || /b[ée]nin/i.test(c?.name || ''));
  return { country: c, isBenin };
}
export function RequireAuth({ children }: { children: ReactNode }) {
  const s = useSession();
  if (s.loading) return <Loading label="Vérification de la session" />;
  if (s.unauth) return <Redirect to="/login" />;
  if (s.error || !s.account) return <div style={{ padding: 16 }}><ErrorBox text={`Session indisponible : ${errMsg(s.error)}`} onRetry={() => s.refetch()} /></div>;
  return <>{children}</>;
}
