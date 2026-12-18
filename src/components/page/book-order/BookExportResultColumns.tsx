import type { BookOrderRow } from './services/book-order-rows';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ColumnDef } from '@tanstack/react-table';
import { Eye } from 'lucide-react';
import BookExportStatusBadge from './BookExportStatusBadge';
import { isSelectableOrder } from './services/book-export-download';
import { describeIncluded } from './services/order-ranges';

export interface BookExportColumnActions {
  selected: Set<string>;
  /** Whether every currently visible, selectable row is selected. */
  allVisibleSelected: boolean;
  /** Whether at least one currently visible row is selectable. */
  hasVisibleSelectable: boolean;
  onToggle: (rowKey: string, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
  onPreview: (order: BookOrderRow) => void;
  isDownloading: boolean;
  /** The admin's pick for a multi-selected question count, if any. */
  paidChoice: (rowKey: string) => number | undefined;
  onChoosePaidCount: (rowKey: string, value: number | null) => void;
}

export const createBookExportResultColumns = (selection: BookExportColumnActions): ColumnDef<BookOrderRow>[] => [
  {
    id: 'select',
    size: 40,
    header: () => (
      <Checkbox
        aria-label='추출 가능한 주문 전체 선택'
        checked={selection.allVisibleSelected}
        disabled={!selection.hasVisibleSelectable}
        onCheckedChange={(checked) => selection.onToggleAll(checked === true)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={`${row.original.orderNo} 항목 ${Number(row.original.rowKey) + 1} 선택`}
        checked={selection.selected.has(row.original.rowKey)}
        disabled={!isSelectableOrder(row.original)}
        onCheckedChange={(checked) => selection.onToggle(row.original.rowKey, checked === true)}
      />
    ),
  },
  {
    id: 'order',
    header: '주문',
    size: 170,
    cell: ({ row }) => (
      <div className='min-w-0'>
        <div className='truncate font-mono text-sm text-foreground'>{row.original.orderNo}</div>
        <div className='truncate text-xs text-muted-foreground'>{row.original.orderedAt}</div>
      </div>
    ),
  },
  {
    id: 'quantity',
    header: '수량',
    size: 80,
    cell: ({ row }) => <span className='tabular-nums'>{row.original.quantity ?? 1}개</span>,
  },
  {
    id: 'space',
    header: '공간',
    size: 170,
    cell: ({ row }) => (
      <div className='min-w-0'>
        <div className='truncate font-medium text-foreground'>{row.original.spaceName || '-'}</div>
        <div className='truncate font-mono text-xs text-muted-foreground'>{row.original.spaceId || '(비어 있음)'}</div>
      </div>
    ),
  },
  {
    id: 'range',
    header: '범위',
    size: 130,
    cell: ({ row }) => {
      const included = describeIncluded(row.original);
      return (
        <div className='tabular-nums'>
          <div className='text-foreground'>{row.original.rangeRaw || '-'}</div>
          {included !== null ? <div className='text-xs text-muted-foreground'>수록 {included}</div> : null}
        </div>
      );
    },
  },
  {
    id: 'count',
    header: '질문 수',
    size: 120,
    cell: ({ row }) => (
      <div className='text-sm tabular-nums'>
        <div className='text-foreground'>결제 {row.original.paidQuestionCount ?? '-'}</div>
        <div className='text-xs text-muted-foreground'>수록 {row.original.answeredCount}</div>
      </div>
    ),
  },
  {
    id: 'options',
    header: '표지 · 내지 · 패키지',
    size: 220,
    cell: ({ row }) => (
      <div className='min-w-0 text-sm'>
        <div className='truncate text-foreground'>{row.original.coverColor || '-'}</div>
        <div className='truncate text-xs text-muted-foreground'>{row.original.paidInner || '-'}</div>
        <div className='truncate text-xs text-muted-foreground'>{row.original.recordPackage || '-'}</div>
      </div>
    ),
  },
  {
    id: 'status',
    header: '상태',
    size: 240,
    cell: ({ row }) => {
      // Rollback guard: an older backend may omit paidQuestionCandidates entirely.
      const candidates = row.original.paidQuestionCandidates ?? [];
      return (
        <div className='space-y-1'>
          <BookExportStatusBadge level={row.original.level} />
          {row.original.issues.map((issue) => (
            <p key={issue.code} className='text-xs text-muted-foreground'>
              {issue.message}
            </p>
          ))}
          {candidates.length > 1 ? (
            <div className='flex flex-wrap items-center gap-1 pt-1'>
              <span className='text-xs text-muted-foreground'>결제 질문 수 선택</span>
              {candidates.map((value) => (
                <Button
                  key={value}
                  type='button'
                  size='sm'
                  variant={selection.paidChoice(row.original.rowKey) === value ? 'secondary' : 'outline'}
                  className='h-6 px-2 text-xs tabular-nums'
                  disabled={selection.isDownloading}
                  onClick={(event) => {
                    event.stopPropagation();
                    selection.onChoosePaidCount(row.original.rowKey, value);
                  }}
                >
                  {value}
                </Button>
              ))}
              {selection.paidChoice(row.original.rowKey) !== undefined ? (
                <Button
                  type='button'
                  size='sm'
                  variant='ghost'
                  className='h-6 px-2 text-xs'
                  disabled={selection.isDownloading}
                  onClick={(event) => {
                    event.stopPropagation();
                    selection.onChoosePaidCount(row.original.rowKey, null);
                  }}
                >
                  다시 고르기
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      );
    },
  },
  {
    id: 'preview',
    header: '미리보기',
    size: 96,
    cell: ({ row }) => (
      <Button
        type='button'
        variant='outline'
        size='sm'
        disabled={!isSelectableOrder(row.original) || selection.isDownloading}
        onClick={(event) => {
          event.stopPropagation();
          selection.onPreview(row.original);
        }}
      >
        <Eye className='h-4 w-4' />
        미리보기
      </Button>
    ),
  },
];
