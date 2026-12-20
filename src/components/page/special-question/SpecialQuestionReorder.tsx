import { AdminSpecialQuestion, reorderSpecialQuestions } from '@/client/special-question';
import DataTable from '@/components/shared/ui/data-table';
import { FILTER_CONTROL_CLASS, FilterBar } from '@/components/shared/ui/filter-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toErrorMessage } from '@/lib/error-message';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ServerProblem, serverRuleProblems } from './services/special-question-form';
import { moveItem, orderChanged, sortForReorder } from './services/special-question-order';

type Props = {
  /** 필터와 상관없이 전체 질문 */
  items: AdminSpecialQuestion[];
  reload: () => Promise<unknown>;
  close: () => void;
};

type Row = { question: AdminSpecialQuestion; index: number };

/** 목록의 순서 바꾸기 모드. 전체 질문을 위·아래로 옮기고 한 번에 저장한다. */
function SpecialQuestionReorder({ items, reload, close }: Props) {
  const initial = useMemo(() => sortForReorder(items).map((q) => q.id), [items]);
  const [ids, setIds] = useState<number[]>(initial);
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<ServerProblem[]>([]);
  const [announce, setAnnounce] = useState('');
  // 옮긴 뒤 같은 행의 버튼으로 포커스를 돌려 키보드로 이어서 옮길 수 있게 한다.
  const [focusTarget, setFocusTarget] = useState<{ id: number; dir: 'up' | 'down' } | null>(null);
  const tableRef = useRef<HTMLDivElement | null>(null);

  const byId = useMemo(() => new Map(items.map((q) => [q.id, q])), [items]);
  const rows: Row[] = ids.flatMap((id, index) => {
    const question = byId.get(id);
    return question ? [{ question, index }] : [];
  });
  const changed = orderChanged(initial, ids);

  useEffect(() => {
    if (!focusTarget || !tableRef.current) return;
    const find = (dir: 'up' | 'down') =>
      tableRef.current?.querySelector<HTMLButtonElement>(`[data-reorder='${focusTarget.id}-${dir}']`);
    const button = find(focusTarget.dir);
    if (button && !button.disabled) button.focus();
    else find(focusTarget.dir === 'up' ? 'down' : 'up')?.focus();
  }, [focusTarget, ids]);

  const move = (index: number, delta: -1 | 1) => {
    const next = moveItem(ids, index, delta);
    if (next === ids) return;
    const id = ids[index];
    setIds(next);
    setFocusTarget({ id, dir: delta < 0 ? 'up' : 'down' });
    setAnnounce(`${byId.get(id)?.texts.ko.title ?? id}, ${index + delta + 1}번째로 옮김`);
  };

  const save = async () => {
    setSaving(true);
    setProblems([]);
    try {
      await reorderSpecialQuestions(ids);
      await reload();
      toast.success('순서를 저장했습니다.');
      close();
    } catch (err) {
      const ruleProblems = serverRuleProblems(err);
      if (ruleProblems) {
        setProblems(ruleProblems);
        toast.error('서버가 순서 저장을 거절했습니다.');
      } else {
        toast.error(toErrorMessage(err));
      }
    }
    setSaving(false);
  };

  const columns: ColumnDef<Row>[] = [
    {
      id: 'position',
      header: '순서',
      size: 96,
      cell: ({ row }) => {
        const { question, index } = row.original;
        return (
          <div className='tabular-nums'>
            <span>{index}</span>
            {question.sortOrder !== index ? (
              <span className='ml-1.5 text-xs text-muted-foreground'>원래 {question.sortOrder}</span>
            ) : null}
          </div>
        );
      },
    },
    {
      id: 'title',
      header: '제목',
      size: 360,
      cell: ({ row }) => (
        <div className='min-w-0'>
          <div className='truncate font-medium text-foreground'>{row.original.question.texts.ko.title}</div>
          <div className='truncate text-xs text-muted-foreground'>{row.original.question.texts.ko.tag}</div>
        </div>
      ),
    },
    {
      id: 'isPublished',
      header: '공개',
      size: 96,
      cell: ({ row }) =>
        row.original.question.isPublished ? (
          <Badge variant='dotSuccess'>공개</Badge>
        ) : (
          <Badge variant='dotNeutral'>비공개</Badge>
        ),
    },
    {
      id: 'move',
      header: '옮기기',
      size: 96,
      cell: ({ row }) => {
        const { question, index } = row.original;
        const title = question.texts.ko.title;
        return (
          <div className='flex gap-1'>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='h-8 w-8'
              data-reorder={`${question.id}-up`}
              aria-label={`${title} 위로`}
              disabled={saving || index === 0}
              onClick={() => move(index, -1)}
            >
              <ArrowUp className='h-4 w-4' />
            </Button>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='h-8 w-8'
              data-reorder={`${question.id}-down`}
              aria-label={`${title} 아래로`}
              disabled={saving || index === ids.length - 1}
              onClick={() => move(index, 1)}
            >
              <ArrowDown className='h-4 w-4' />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <FilterBar>
        <span className='text-sm text-muted-foreground'>
          필터와 상관없이 전체 {ids.length.toLocaleString('ko-KR')}개 질문의 순서를 바꿉니다. 위에 있을수록 앞에
          보입니다.
        </span>
        <div className='flex-1' />
        <Button type='button' variant='outline' className={FILTER_CONTROL_CLASS} onClick={close} disabled={saving}>
          취소
        </Button>
        <Button
          type='button'
          className={FILTER_CONTROL_CLASS}
          onClick={() => void save()}
          disabled={!changed || saving}
        >
          {saving && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
          저장
        </Button>
      </FilterBar>

      {problems.length > 0 ? (
        <div role='alert' className='mb-3 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2'>
          <p className='text-sm font-medium text-destructive'>서버가 순서 저장을 거절했습니다</p>
          <ul className='mt-1 space-y-0.5 text-sm text-destructive'>
            {problems.map((problem, index) => (
              <li key={index} className='font-mono'>
                {problem.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div ref={tableRef}>
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(row) => String(row.question.id)}
          emptyState={<span className='text-sm text-muted-foreground'>스페셜 질문이 없습니다.</span>}
        />
      </div>
      <div className='sr-only' aria-live='polite'>
        {announce}
      </div>
    </>
  );
}

export default SpecialQuestionReorder;
