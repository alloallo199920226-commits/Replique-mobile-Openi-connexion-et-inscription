import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { errMsg, fcfa, uuid } from '../lib/api';
import { useAccount, useConfig } from '../lib/session';
import { writeDraft } from '../lib/idem';
import { useCheckIn, useGetAttendance, getGetAttendanceQueryKey } from '@workspace/api-client-react';
import { useRefreshAll } from '../lib/idem';
import AthlonRecharge from './AthlonRecharge';
import AthlonPresence from './AthlonPresence';
export { Team } from './focusedTeam';

export { My } from './My';
export function Recharge() {
  const [amt, setAmt] = useState(''); const [dErr, setDErr] = useState('');
  const cfg = useConfig();
  const acct = useAccount(); const [, nav] = useLocation();
  const min = cfg.data?.min_deposit ?? 3000; const max = cfg.data?.max_deposit ?? 500_000_000;
  const n = Number(amt); const valid = Number.isInteger(n) && n >= min && n <= max;
  const continueToOperator = (manual = false) => {
    if (!valid) return;
    setDErr('');
    try {
      writeDraft(acct.id, { amount: n, created_at: Date.now(), direct_request_id: uuid() });
    } catch (e) {
      setDErr((e as Error).message);
      return;
    }
    nav(manual ? '/choisir-operateur?mode=manual' : '/choisir-operateur');
  };
  return <AthlonRecharge
    amount={amt}
    onAmountChange={(value) => setAmt(value.replace(/\D/g, '').slice(0, 9))}
    min={min}
    max={max}
    valid={valid}
    country={acct.country}
    draftError={dErr}
    configError={cfg.isError ? errMsg(cfg.error) : undefined}
    retryConfig={() => cfg.refetch()}
    onContinue={() => continueToOperator()}
    onManual={() => continueToOperator(true)}
  />;
}
export function Attendance() {
  const q = useGetAttendance({ query: { queryKey: getGetAttendanceQueryKey(), staleTime: 0, refetchOnMount: 'always' } });
  const queryClient = useQueryClient();
  const submitting = useRef(false);
  const refresh = useRefreshAll(); const mut = useCheckIn(); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const d = q.data;
  const go = () => {
    if (submitting.current || mut.isPending || q.isError || !d || d.checked_in) return;
    submitting.current = true;
    setErr(''); setOk('');
    mut.mutate(undefined, {
      onSuccess: (r) => {
        queryClient.setQueryData(getGetAttendanceQueryKey(), r);
        if (r.checked_in) setOk(`Présence enregistrée : ${fcfa(r.daily_amount)} crédités.`);
        else setErr('Le serveur n’a pas confirmé le pointage. Veuillez réessayer.');
        refresh();
      },
      onError: (e) => { setErr(errMsg(e)); q.refetch(); },
      onSettled: () => { submitting.current = false; },
    });
  };
  return <AthlonPresence
    dailyAmount={d?.daily_amount}
    total={d?.total}
    days={d?.days}
    checkedIn={!!d?.checked_in}
    loading={q.isLoading}
    pending={mut.isPending}
    queryError={q.isError ? errMsg(q.error) : undefined}
    mutationError={err || undefined}
    successMessage={ok || undefined}
    onCheckIn={go}
    onRetry={() => q.refetch()}
  />;
}
