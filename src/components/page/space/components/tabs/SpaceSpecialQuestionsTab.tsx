import { SpaceSpecialRow } from '@/client/special-question';
import { formatKstDateTime } from '@/components/page/banner/services/banner-period';
import { ANSWER_TYPE_LABEL } from '@/components/page/special-question/services/special-question-form';
import {
  OPEN_VIA_LABEL,
  canRefund,
  formatAmount,
  spaceSpecialTitle,
} from '@/components/page/special-question/services/special-question-ops';
import TableRowActions from '@/components/shared/ui/table-row-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useSpaceSpecialQuestions } from '@/hooks/useSpecialQuestionOps';
import { toErrorMessage } from '@/lib/error-message';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import SpaceSpecialRefundDialog from './SpaceSpecialRefundDialog';

/** 이 공간에 열린 스페셜 질문. 결제로 연 질문은 환불할 수 있다. */
function SpaceSpecialQuestionsTab({ spaceId, active }: { spaceId: string; active: boolean }) {
  const { data, isPending, isError, error, refetch } = useSpaceSpecialQuestions(spaceId, active);
  const [refunding, setRefunding] = useState<SpaceSpecialRow | null>(null);
  const items = data?.items ?? [];

  if (isError) {
    return (
      <div
        role='alert'
        className='flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-3'
      >
        <span className='text-sm text-destructive'>{toErrorMessage(error)}</span>
        <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
          다시 시도
        </Button>
      </div>
    );
  }
  if (isPending) {
    return (
      <div className='flex min-h-[200px] items-center justify-center'>
        <Loader2 className='h-5 w-5 animate-spin text-muted-foreground' aria-label='불러오는 중' />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <Card className='bg-card'>
        <CardContent className='py-8 text-center text-sm text-muted-foreground'>
          열린 스페셜 질문이 없습니다.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className='space-y-3'>
      {items.map((row) => (
        <div
          key={row.spaceQuestionId}
          className='flex items-start gap-3 rounded-lg border border-border bg-white px-3 py-2.5'
        >
          <Badge
            variant={row.openedVia === 'purchase' ? 'softInfo' : 'softNeutral'}
            className='mt-0.5 w-11 shrink-0 justify-center'
          >
            {OPEN_VIA_LABEL[row.openedVia]}
          </Badge>
          <div className='min-w-0 flex-1'>
            <div className='flex min-w-0 items-baseline gap-2'>
              <span className='truncate text-sm font-medium text-foreground'>{spaceSpecialTitle(row)}</span>
              <span className='shrink-0 text-xs text-muted-foreground'>{ANSWER_TYPE_LABEL[row.answerType]}</span>
            </div>
            <div className='truncate text-xs tabular-nums text-muted-foreground'>
              {formatKstDateTime(row.openedAt)} · {row.openedBy?.nickname ?? '연 사람 없음'} · 답변{' '}
              {row.answerCount.toLocaleString('ko-KR')} · 댓글 {row.commentCount.toLocaleString('ko-KR')}
            </div>
            {row.refundedAt ? (
              <div className='mt-1 text-xs text-muted-foreground'>
                <span className='tabular-nums'>환불 {formatKstDateTime(row.refundedAt)}</span>
                {row.refundReason ? ` · ${row.refundReason}` : ''}
              </div>
            ) : null}
          </div>
          <div className='shrink-0 text-right'>
            {row.paidCurrency && row.paidAmount !== null ? (
              <div className='text-sm tabular-nums text-foreground'>
                {formatAmount(row.paidCurrency, row.paidAmount)}
              </div>
            ) : (
              <div className='text-sm text-muted-foreground'>-</div>
            )}
            {row.refundedAt ? (
              <Badge variant='dotWarning' className='mt-1'>
                환불됨
              </Badge>
            ) : null}
          </div>
          <div className='w-8 shrink-0'>
            {canRefund(row) ? (
              <TableRowActions
                triggerLabel={`${spaceSpecialTitle(row)} 작업 열기`}
                items={[{ label: '환불', onClick: () => setRefunding(row) }]}
              />
            ) : null}
          </div>
        </div>
      ))}
      <div className='px-1 text-sm text-muted-foreground'>총 {items.length.toLocaleString('ko-KR')}건</div>

      <SpaceSpecialRefundDialog spaceId={spaceId} row={refunding} close={() => setRefunding(null)} />
    </div>
  );
}

export default SpaceSpecialQuestionsTab;
