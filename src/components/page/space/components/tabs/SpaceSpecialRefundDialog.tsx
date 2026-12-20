import { SpaceSpecialRow, refundSpaceSpecialQuestion } from '@/client/special-question';
import { refreshSpaceCoinMutationCaches } from '@/components/page/space/services/space-coin-cache';
import {
  ServerProblem,
  codePointLength,
  serverRuleProblems,
} from '@/components/page/special-question/services/special-question-form';
import {
  REFUND_REASON_MAX,
  formatAmount,
  refundReasonError,
  spaceSpecialTitle,
} from '@/components/page/special-question/services/special-question-ops';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { spaceSpecialQuestionsKey } from '@/hooks/useSpecialQuestionOps';
import { toErrorMessage } from '@/lib/error-message';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

type Props = {
  spaceId: string;
  /** 환불할 행. null 이면 닫힌다. */
  row: SpaceSpecialRow | null;
  close: () => void;
};

/** 결제로 연 스페셜 질문을 환불한다. 재화만 돌려주고 열림·답변·댓글은 그대로 둔다. */
function SpaceSpecialRefundDialog({ spaceId, row, close }: Props) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<ServerProblem[]>([]);

  const reasonError = refundReasonError(reason);
  const amount = row?.paidCurrency && row.paidAmount !== null ? formatAmount(row.paidCurrency, row.paidAmount) : '-';

  const reset = () => {
    setReason('');
    setTouched(false);
    setProblems([]);
  };

  const refreshCaches = () =>
    refreshSpaceCoinMutationCaches({
      spaceId,
      queryClient,
      reload: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: spaceSpecialQuestionsKey(spaceId) }),
          queryClient.invalidateQueries({ queryKey: ['space-coins', spaceId] }),
          queryClient.invalidateQueries({ queryKey: ['space-coin-stats', spaceId] }),
          queryClient.invalidateQueries({ queryKey: ['special-questions'] }),
        ]),
    });

  const submit = async () => {
    setTouched(true);
    if (!row || reasonError) return;
    setSaving(true);
    setProblems([]);
    try {
      await refundSpaceSpecialQuestion(spaceId, row.spaceQuestionId, reason.trim());
      toast.success(`${amount} 환불했습니다.`);
      reset();
      close();
      await refreshCaches();
    } catch (err) {
      const ruleProblems = serverRuleProblems(err);
      if (ruleProblems) {
        setProblems(ruleProblems);
        // 이미 환불된 경우 등 목록이 낡았을 수 있다.
        void queryClient.invalidateQueries({ queryKey: spaceSpecialQuestionsKey(spaceId) });
      } else {
        toast.error(toErrorMessage(err));
      }
    }
    setSaving(false);
  };

  const showError = touched && reasonError;

  return (
    <AlertDialog
      open={row !== null}
      onOpenChange={(open) => {
        if (open || saving) return;
        reset();
        close();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>스페셜 질문 결제를 환불할까요?</AlertDialogTitle>
          <AlertDialogDescription>
            재화만 이 공간에 돌려줍니다. 질문 열림, 답변, 댓글은 그대로 남습니다. 환불은 되돌릴 수 없습니다.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <dl className='grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-md border border-border px-3 py-2.5 text-sm'>
          <dt className='text-muted-foreground'>질문</dt>
          <dd className='min-w-0 break-words text-foreground'>{row ? spaceSpecialTitle(row) : ''}</dd>
          <dt className='text-muted-foreground'>돌려줄 재화</dt>
          <dd className='tabular-nums text-foreground'>{amount}</dd>
        </dl>

        <div className='space-y-1.5'>
          <Label htmlFor='special-refund-reason'>사유</Label>
          <Textarea
            id='special-refund-reason'
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={showError ? true : undefined}
            aria-describedby='special-refund-reason-help'
            disabled={saving}
          />
          <div id='special-refund-reason-help' className='flex justify-between gap-3 text-xs'>
            <span className='text-destructive'>{showError ? reasonError : ''}</span>
            <span className='shrink-0 tabular-nums text-muted-foreground'>
              {codePointLength(reason.trim())}/{REFUND_REASON_MAX}
            </span>
          </div>
        </div>

        {problems.length > 0 ? (
          <div role='alert' className='rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2'>
            <p className='text-sm font-medium text-destructive'>서버가 환불을 거절했습니다</p>
            <ul className='mt-1 space-y-0.5 text-sm text-destructive'>
              {problems.map((problem, index) => (
                <li key={index}>{problem.text}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>취소</AlertDialogCancel>
          <Button type='button' variant='destructive' onClick={() => void submit()} disabled={saving}>
            {saving && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
            환불
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default SpaceSpecialRefundDialog;
