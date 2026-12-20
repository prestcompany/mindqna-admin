import { formatKstDateTime } from '@/components/page/banner/services/banner-period';
import SpaceTabList from '@/components/page/space/components/tabs/SpaceTabList';
import { Segmented } from '@/components/shared/ui/segmented';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSpecialQuestionOpens } from '@/hooks/useSpecialQuestionOps';
import { toErrorMessage } from '@/lib/error-message';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { OPEN_VIA_FILTERS, OPEN_VIA_LABEL, OpenViaFilter, formatAmount } from './services/special-question-ops';

/** 질문을 연 공간. 20개씩, 최근 것부터. */
function SpecialQuestionOpens({ questionId, active }: { questionId: number; active: boolean }) {
  const [via, setVia] = useState<OpenViaFilter>('all');
  const [page, setPage] = useState(1);
  const { data, isFetching, isError, error, isPlaceholderData, refetch } = useSpecialQuestionOpens(
    questionId,
    page,
    via === 'all' ? undefined : via,
    active,
  );
  const items = data?.items ?? [];

  return (
    <section className='space-y-3' aria-label='연 공간'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='text-base font-semibold text-foreground'>연 공간</h3>
        <Segmented
          name='special-open-via'
          value={via}
          onChange={(next) => {
            setVia(next);
            setPage(1);
          }}
          options={OPEN_VIA_FILTERS}
        />
      </div>

      {isError ? (
        <div
          role='alert'
          className='flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-3'
        >
          <span className='text-sm text-destructive'>{toErrorMessage(error)}</span>
          <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <SpaceTabList
          isLoading={isFetching && !data}
          isEmpty={!!data && items.length === 0}
          emptyText={via === 'all' ? '아직 연 공간이 없습니다.' : `${OPEN_VIA_LABEL[via]}로 연 공간이 없습니다.`}
          page={page}
          totalPage={data?.pageInfo.totalPage ?? 1}
          totalCount={data?.totalCount ?? 0}
          onPageChange={setPage}
        >
          <div className={cn('space-y-2', isPlaceholderData && 'opacity-60')}>
            {items.map((row) => (
              <div
                key={row.spaceQuestionId}
                className='flex items-start gap-3 rounded-lg border border-border bg-card px-3 py-2.5'
              >
                <Badge
                  variant={row.openedVia === 'purchase' ? 'softInfo' : 'softNeutral'}
                  className='mt-0.5 w-11 shrink-0 justify-center'
                >
                  {OPEN_VIA_LABEL[row.openedVia]}
                </Badge>
                <div className='min-w-0 flex-1'>
                  <div className='flex min-w-0 items-baseline gap-2'>
                    <span className='truncate text-sm font-medium text-foreground'>{row.spaceName || '이름 없음'}</span>
                    <span className='truncate font-mono text-xs text-muted-foreground'>{row.spaceId}</span>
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
              </div>
            ))}
          </div>
        </SpaceTabList>
      )}
    </section>
  );
}

export default SpecialQuestionOpens;
