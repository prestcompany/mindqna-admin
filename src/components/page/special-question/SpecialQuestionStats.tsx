import { AdminSpecialQuestion, SpecialPriceCurrency, SpecialQuestionStats as Stats } from '@/client/special-question';
import DataTable from '@/components/shared/ui/data-table';
import { Button } from '@/components/ui/button';
import { useSpecialQuestionStats } from '@/hooks/useSpecialQuestionOps';
import { toErrorMessage } from '@/lib/error-message';
import type { ColumnDef } from '@tanstack/react-table';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  ChartData,
  ChartOptions,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Loader2 } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { CURRENCY_LABEL } from './services/special-question-form';
import { dailyChartSeries, formatCurrencyTotal, voteBars } from './services/special-question-ops';
import SpecialQuestionOpens from './SpecialQuestionOpens';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

// Chart series colors from the token layer (globals.css --link / --violet); DESIGN.md keeps
// the chromatic family for charts.
const FREE_COLOR = '#0070f3';
const PURCHASE_COLOR = '#7928ca';

const formatCount = (value: number) => value.toLocaleString('ko-KR');

type CurrencyRow = { currency: SpecialPriceCurrency; paid: string; refunded: string };

const currencyColumns: ColumnDef<CurrencyRow>[] = [
  {
    id: 'currency',
    header: '재화',
    size: 96,
    cell: ({ row }) => CURRENCY_LABEL[row.original.currency],
  },
  {
    id: 'paid',
    header: '결제 (환불 포함)',
    size: 200,
    cell: ({ row }) => <div className='text-right tabular-nums'>{row.original.paid}</div>,
  },
  {
    id: 'refunded',
    header: '환불',
    size: 200,
    cell: ({ row }) => <div className='text-right tabular-nums'>{row.original.refunded}</div>,
  },
];

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className='rounded-lg border border-border bg-card px-4 py-3'>
      <div className='text-sm font-medium text-muted-foreground'>{label}</div>
      <div className='mt-1 text-2xl font-semibold tracking-display tabular-nums text-foreground'>
        {formatCount(value)}
      </div>
    </div>
  );
}

function DailyChart({ daily }: { daily: Stats['daily'] }) {
  const series = dailyChartSeries(daily);
  const data: ChartData<'bar', number[], string> = {
    labels: series.labels,
    datasets: [
      { label: '무료', data: series.free, backgroundColor: FREE_COLOR, maxBarThickness: 16 },
      { label: '결제', data: series.purchase, backgroundColor: PURCHASE_COLOR, maxBarThickness: 16 },
    ],
  };
  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'top',
        align: 'start',
        labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8, color: '#4d4d4d' },
      },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label}: ${Number(context.raw || 0).toLocaleString('ko-KR')}`,
        },
      },
    },
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { color: '#737373', maxTicksLimit: 10 } },
      y: {
        stacked: true,
        beginAtZero: true,
        grid: { color: '#ebebeb' },
        ticks: { color: '#737373', precision: 0, callback: (value) => Number(value).toLocaleString('ko-KR') },
      },
    },
  };

  return (
    <section className='rounded-lg border border-border bg-card p-4' aria-label='최근 30일 열림'>
      <h3 className='text-base font-semibold text-foreground'>최근 30일 열림</h3>
      <div className='mt-3 h-[220px]'>
        {series.total > 0 ? (
          <Bar data={data} options={options} />
        ) : (
          <div className='flex h-full items-center justify-center text-sm text-muted-foreground'>
            최근 30일 동안 연 공간이 없습니다.
          </div>
        )}
      </div>
    </section>
  );
}

function VoteResult({ stats, question }: { stats: Stats; question: AdminSpecialQuestion }) {
  const bars = voteBars(stats.vote, question.answerConfig);
  if (bars.length === 0) return null;
  return (
    <section className='rounded-lg border border-border bg-card p-4' aria-label='투표 결과'>
      <h3 className='text-base font-semibold text-foreground'>투표 결과</h3>
      <ul className='mt-3 space-y-3'>
        {bars.map((bar) => (
          <li key={bar.key}>
            <div className='flex items-baseline justify-between gap-3 text-sm'>
              <span className='min-w-0 truncate text-foreground'>{bar.label}</span>
              <span className='shrink-0 tabular-nums text-muted-foreground'>
                {formatCount(bar.count)}표 · {bar.share}%
              </span>
            </div>
            <div className='mt-1 h-2 overflow-hidden rounded-sm bg-muted' aria-hidden>
              <div className='h-full rounded-sm' style={{ width: `${bar.share}%`, backgroundColor: FREE_COLOR }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 수정 시트의 현황 탭. */
function SpecialQuestionStats({ question, active }: { question: AdminSpecialQuestion; active: boolean }) {
  const { data: stats, isPending, isError, error, refetch } = useSpecialQuestionStats(question.id, active);

  const currencyRows: CurrencyRow[] = stats
    ? (['heart', 'star'] as const).map((currency) => ({
        currency,
        paid: formatCurrencyTotal(stats.paid[currency]),
        refunded: formatCurrencyTotal(stats.refunded[currency]),
      }))
    : [];

  return (
    <div className='space-y-4 pb-4'>
      {isPending ? (
        <div className='flex min-h-[200px] items-center justify-center'>
          <Loader2 className='h-5 w-5 animate-spin text-muted-foreground' aria-label='불러오는 중' />
        </div>
      ) : isError || !stats ? (
        <div
          role='alert'
          className='flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-3'
        >
          <span className='text-sm text-destructive'>
            {isError ? toErrorMessage(error) : '현황을 불러오지 못했습니다.'}
          </span>
          <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <>
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
            <Tile label='무료로 열림' value={stats.opened.free} />
            <Tile label='결제로 열림' value={stats.opened.purchase} />
            <Tile label='답변한 공간' value={stats.answeredSpaceCount} />
            <Tile label='답변' value={stats.answerCount} />
            <Tile label='댓글' value={stats.commentCount} />
          </div>
          <DataTable columns={currencyColumns} data={currencyRows} rowKey='currency' />
          <VoteResult stats={stats} question={question} />
          <DailyChart daily={stats.daily} />
        </>
      )}
      <SpecialQuestionOpens questionId={question.id} active={active} />
    </div>
  );
}

export default SpecialQuestionStats;
