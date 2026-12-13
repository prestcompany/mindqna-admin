import { forceCreateCard, getSpaceCardEligibility } from '@/client/space';
import type { CardEligibilityStatus, SpaceDetail } from '@/client/types';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toErrorMessage } from '@/lib/error-message';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Check, Loader2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import { FORCE_CARD_MAX_COUNT, forceCreateCardsUntil, parseForceCardTarget } from '../../services/force-card-batch';

const FORCE_ISSUABLE_STATUSES = ['waitingSchedule', 'waitingParticipation', 'needsMembers'];

type StatusVariant = 'softSuccess' | 'softInfo' | 'softWarning' | 'softDanger';

const STATUS_META: Record<CardEligibilityStatus, { label: string; variant: StatusVariant; desc: string }> = {
  issuable: { label: '발급 가능', variant: 'softSuccess', desc: '모든 조건을 충족해 다음 주기에 발급됩니다.' },
  waitingSchedule: { label: '발급 대기', variant: 'softInfo', desc: '예정 시각이 되면 자동 발급됩니다. (정상 대기)' },
  waitingParticipation: {
    label: '참여 대기',
    variant: 'softWarning',
    desc: '직전 카드 참여가 부족해 멤버 답변을 기다리는 중입니다.',
  },
  inactive: { label: '비활성', variant: 'softWarning', desc: 'owner 첫 답변 전이라 공간이 비활성 상태입니다.' },
  needsMembers: {
    label: '멤버 부족',
    variant: 'softWarning',
    desc: '그룹 공간은 활성 멤버 2명 이상이어야 발급됩니다.',
  },
  noTemplate: { label: '템플릿 소진', variant: 'softDanger', desc: '발급할 다음 카드 템플릿이 없습니다. (조치 필요)' },
  scheduledRemoval: { label: '삭제 예정', variant: 'softDanger', desc: '삭제 예정 공간이라 발급되지 않습니다.' },
  error: { label: '공간 정보 없음', variant: 'softDanger', desc: '공간 정보가 없어 발급 판정이 불가합니다.' },
};

function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className='min-w-0'>
      <div className='text-xs text-muted-foreground'>{label}</div>
      <div className='mt-0.5 truncate text-sm font-medium tabular-nums text-foreground'>{value}</div>
    </div>
  );
}

function SpaceCardEligibilityPanel({
  spaceId,
  active,
  detail,
}: {
  spaceId: string;
  active: boolean;
  detail: SpaceDetail;
}) {
  const { data, isFetching } = useQuery({
    queryKey: ['space-card-eligibility', spaceId],
    queryFn: () => getSpaceCardEligibility(spaceId),
    enabled: active && !!spaceId,
  });

  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [targetInput, setTargetInput] = useState('');
  const [progressOrder, setProgressOrder] = useState(0);
  const currentOrder = data?.cardOrder ?? 0;
  const target = parseForceCardTarget(targetInput, currentOrder);
  // 목표 번호까지 한 장씩 차례로 발급하고, 실패하면 멈춘다. 중간에 멈춰도 이미 나간 카드가 있으니 결과는 늘 화면에 반영한다.
  const mutation = useMutation({
    mutationFn: async (targetOrder: number) => {
      setProgressOrder(currentOrder);
      // 창을 연 뒤에 자동 발급이 끼어들었을 수 있으니 시작 직전 번호로 다시 판단한다.
      const fresh = await getSpaceCardEligibility(spaceId);
      if (fresh.cardOrder >= targetOrder) {
        throw new Error(`이미 카드 #${fresh.cardOrder}까지 발급돼 있어 #${targetOrder}는 지정할 수 없습니다.`);
      }
      setProgressOrder(fresh.cardOrder);
      return forceCreateCardsUntil(targetOrder, fresh.cardOrder, () => forceCreateCard(spaceId), setProgressOrder);
    },
    onSuccess: async ({ issued, error }, targetOrder) => {
      await refreshCardState();
      const first = issued[0];
      const last = issued[issued.length - 1];
      const range =
        !first || !last
          ? '0장'
          : first === last
            ? `#${first.order}`
            : `#${first.order} ~ #${last.order} (${issued.length}장)`;
      if (error) {
        toast.error(`#${targetOrder}까지 발급하다 멈췄습니다. 발급된 카드 ${range}: ${toErrorMessage(error)}`);
      } else {
        toast.success(`카드 ${range}를 강제 발급했습니다.`);
      }
      setConfirmOpen(false);
    },
    onError: async (err) => {
      await refreshCardState();
      toast.error(toErrorMessage(err));
    },
  });

  function refreshCardState() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: ['space-card-eligibility', spaceId] }),
      queryClient.invalidateQueries({ queryKey: ['space-detail', spaceId] }),
    ]);
  }

  if (isFetching && !data) {
    return (
      <div className='flex min-h-[120px] items-center justify-center rounded-lg border border-border bg-white'>
        <Loader2 className='h-5 w-5 animate-spin text-muted-foreground' />
      </div>
    );
  }
  if (!data) return null;

  const meta = STATUS_META[data.status] ?? STATUS_META.error;
  const blockedReasons = data.checks.filter((c) => !c.passed);
  const latestText = detail.latestCardIssuedAt
    ? dayjs(detail.latestCardIssuedAt).format('YY.MM.DD HH:mm')
    : '발급 없음';
  const participationText = data.lastCard ? `${data.lastCard.replyCount}/${data.activeMembers} 답변` : '첫 카드';

  return (
    <section className='space-y-3'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1'>
          <h3 className='text-base font-semibold text-foreground'>카드 발급 상태</h3>
          <Badge variant={meta.variant}>{meta.label}</Badge>
          <span className='text-xs text-muted-foreground'>{meta.desc}</span>
        </div>
        {FORCE_ISSUABLE_STATUSES.includes(data.status) ? (
          <Button
            type='button'
            variant='outline'
            size='default'
            className='shrink-0'
            onClick={() => {
              setTargetInput(String(data.cardOrder + 1));
              setConfirmOpen(true);
            }}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? <Loader2 className='mr-1 h-4 w-4 animate-spin' /> : null}
            강제 발급
          </Button>
        ) : null}
      </div>

      {/* 발급 중에는 닫지 않는다 — 닫혀도 발급은 계속되는데 진행 상황이 안 보인다. */}
      <AlertDialog open={confirmOpen} onOpenChange={(open) => !mutation.isPending && setConfirmOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>카드 강제 발급</AlertDialogTitle>
            <AlertDialogDescription>
              게이트(시간·참여·멤버)를 우회해 지정한 번호까지 카드를 즉시 발급합니다. 한 장마다 멤버 전원에게 푸시
              알림이 전송되며 이 작업은 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className='space-y-1.5'>
            <div className='flex items-baseline justify-between gap-3'>
              <Label htmlFor='force-card-target'>목표 카드 번호</Label>
              <span className='text-xs text-muted-foreground tabular-nums'>현재 카드 #{currentOrder}</span>
            </div>
            <div className='relative'>
              <span className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground'>
                #
              </span>
              <Input
                id='force-card-target'
                type='number'
                inputMode='numeric'
                className='pl-7 tabular-nums'
                min={currentOrder + 1}
                max={currentOrder + FORCE_CARD_MAX_COUNT}
                step={1}
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                disabled={mutation.isPending}
                aria-invalid={target === null}
                aria-describedby='force-card-target-help'
              />
            </div>
            <p
              id='force-card-target-help'
              className={target === null ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}
            >
              {target === null
                ? `#${currentOrder + 1} ~ #${currentOrder + FORCE_CARD_MAX_COUNT} 사이 번호를 입력하세요. 이미 발급된 #${currentOrder} 이하는 지정할 수 없습니다.`
                : `#${currentOrder + 1}부터 #${target}까지 ${target - currentOrder}장을 한 장씩 발급합니다. 실패하면 그 자리에서 멈춥니다.`}
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>취소</AlertDialogCancel>
            <AlertDialogAction
              className='bg-destructive text-white hover:bg-destructive'
              onClick={(e) => {
                // 기본 동작은 누르자마자 닫는다. 끝날 때까지 열어 두고 onSuccess 에서 닫는다.
                e.preventDefault();
                if (target !== null) mutation.mutate(target);
              }}
              disabled={mutation.isPending || target === null}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className='mr-1 h-4 w-4 animate-spin' />
                  발급 중 #{progressOrder} / #{mutation.variables}
                </>
              ) : target === null ? (
                '강제 발급'
              ) : (
                `#${target}까지 강제 발급`
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className='grid gap-4 lg:grid-cols-2'>
        {/* 카드 현황 — 상세 정보에 흩어져 있던 카드 항목을 취합 */}
        <div className='rounded-lg border border-border bg-white p-4'>
          <div className='mb-3 text-xs font-medium text-muted-foreground'>카드 현황</div>
          <div className='grid grid-cols-2 gap-x-4 gap-y-3'>
            <Metric label='현재 카드' value={`#${data.cardOrder}`} />
            <Metric label='활성 멤버' value={`${data.activeMembers}명`} />
            <Metric label='발급 시각' value={detail.spaceInfo?.noticeTime || '-'} />
            <Metric label='다음 생성 기준' value={data.nextGenAt ?? '-'} />
            <Metric label='최근 발급' value={latestText} />
            <Metric label='직전 카드 참여' value={participationText} />
          </div>
        </div>

        {/* 발급 조건 — 차단 사유 + 게이트 체크리스트 */}
        <div className='rounded-lg border border-border bg-white'>
          <div className='px-4 pt-3 text-xs font-medium text-muted-foreground'>발급 조건</div>
          {blockedReasons.length ? (
            <div className='mx-4 mt-2 rounded-lg border border-warning/35 bg-warning/15 px-3 py-2'>
              <ul className='space-y-0.5'>
                {blockedReasons.map((c) => (
                  <li key={c.key} className='text-sm font-medium text-warning-foreground'>
                    {c.detail ?? c.label}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className='mt-1 divide-y divide-border px-4'>
            {data.checks.map((check) => (
              <div key={check.key} className='flex items-start gap-3 py-2.5'>
                <span
                  className={
                    check.passed
                      ? 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success/10 text-success'
                      : 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive'
                  }
                >
                  {check.passed ? <Check className='h-3 w-3' /> : <X className='h-3 w-3' />}
                </span>
                <div className='min-w-0'>
                  <div className='text-sm font-medium text-foreground'>{check.label}</div>
                  {!check.passed && check.detail ? (
                    <div className='text-xs text-muted-foreground'>{check.detail}</div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default SpaceCardEligibilityPanel;
