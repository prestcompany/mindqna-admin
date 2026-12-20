import { AdminSpecialQuestion, removeSpecialQuestion } from '@/client/special-question';
import { formatKstDateTime } from '@/components/page/banner/services/banner-period';
import AdminSideSheetContent from '@/components/shared/ui/admin-side-sheet-content';
import DataTable from '@/components/shared/ui/data-table';
import { FILTER_CONTROL_CLASS, FilterBar } from '@/components/shared/ui/filter-bar';
import TableRowActions from '@/components/shared/ui/table-row-actions';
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
import { Button, buttonVariants } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import useSpecialQuestions from '@/hooks/useSpecialQuestions';
import { toErrorMessage } from '@/lib/error-message';
import type { ColumnDef } from '@tanstack/react-table';
import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  ANSWER_TYPE_LABEL,
  FILTER_LABEL,
  SpecialQuestionFilter,
  describeUnlock,
  filterQuestions,
  missingLocales,
} from './services/special-question-form';
import { purchaseSummary } from './services/special-question-ops';
import SpecialQuestionForm from './SpecialQuestionForm';
import SpecialQuestionReorder from './SpecialQuestionReorder';
import SpecialQuestionStats from './SpecialQuestionStats';

function QuestionThumb({ src, bgColor, alt }: { src: string; bgColor: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className='flex h-16 w-16 items-center justify-center rounded-md border border-dashed border-border'>
        <ImageOff className='h-5 w-5 text-slate-400' aria-label='이미지 없음' />
      </div>
    );
  }
  return (
    <div
      className='flex h-16 w-16 items-center justify-center rounded-md border border-border'
      style={{ backgroundColor: bgColor }}
    >
      <img src={src} alt={alt} onError={() => setFailed(true)} className='max-h-full max-w-full object-contain' />
    </div>
  );
}

type Editing =
  | { mode: 'create' }
  | { mode: 'edit'; question: AdminSpecialQuestion }
  | { mode: 'copy'; question: AdminSpecialQuestion };

const SHEET_TITLE: Record<Editing['mode'], string> = {
  create: '스페셜 질문 추가',
  edit: '스페셜 질문 수정',
  copy: '스페셜 질문 복제',
};

const FILTERS = Object.keys(FILTER_LABEL) as SpecialQuestionFilter[];

function SpecialQuestionList() {
  const { items, isLoading, refetch } = useSpecialQuestions();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<AdminSpecialQuestion | null>(null);
  const [filter, setFilter] = useState<SpecialQuestionFilter>('all');
  const [reordering, setReordering] = useState(false);
  const [sheetTab, setSheetTab] = useState<'form' | 'stats'>('form');
  const now = new Date();
  const shown = filterQuestions(items, filter);

  const remove = async () => {
    if (!removing) return;
    const target = removing;
    setRemoving(null);
    try {
      const { removed } = await removeSpecialQuestion(target.id);
      await refetch();
      if (removed) toast.success('스페셜 질문을 지웠습니다.');
      else toast.info('이미 지워진 질문입니다.');
    } catch (err) {
      toast.error(toErrorMessage(err));
    }
  };

  const columns: ColumnDef<AdminSpecialQuestion>[] = [
    {
      id: 'sortOrder',
      header: '순서',
      size: 64,
      cell: ({ row }) => <span className='tabular-nums'>{row.original.sortOrder}</span>,
    },
    {
      id: 'img',
      header: '이미지',
      size: 96,
      cell: ({ row }) => (
        <QuestionThumb
          key={row.original.imgUri}
          src={row.original.imgUri}
          bgColor={row.original.bgColor}
          alt={`${row.original.texts.ko.title} 이미지`}
        />
      ),
    },
    {
      id: 'title',
      header: '제목',
      size: 260,
      cell: ({ row }) => {
        const missing = missingLocales(row.original);
        return (
          <div className='min-w-0'>
            <div className='truncate font-medium text-foreground'>{row.original.texts.ko.title}</div>
            <div className='truncate text-xs text-muted-foreground'>{row.original.texts.ko.tag}</div>
            {missing.length > 0 ? (
              <div className='truncate text-xs text-muted-foreground'>번역 없음: {missing.join(', ')}</div>
            ) : null}
          </div>
        );
      },
    },
    {
      id: 'answerType',
      header: '답변',
      size: 72,
      cell: ({ row }) => <Badge variant='softNeutral'>{ANSWER_TYPE_LABEL[row.original.answerType]}</Badge>,
    },
    {
      id: 'unlock',
      header: '여는 조건',
      size: 240,
      cell: ({ row }) => (
        <ul className='space-y-0.5 text-sm'>
          {describeUnlock(row.original, now).map((line) => (
            <li key={line} className='truncate'>
              {line}
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'isPublished',
      header: '공개',
      size: 140,
      cell: ({ row }) => (
        <div>
          {row.original.isPublished ? (
            <Badge variant='dotSuccess'>공개</Badge>
          ) : (
            <Badge variant='dotNeutral'>비공개</Badge>
          )}
          {row.original.publishedAt ? (
            <div className='mt-1 text-xs tabular-nums text-muted-foreground'>
              첫 공개 {formatKstDateTime(row.original.publishedAt)}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      id: 'openedSpaceCount',
      header: '연 공간',
      size: 80,
      cell: ({ row }) => <span className='tabular-nums'>{row.original.openedSpaceCount.toLocaleString()}</span>,
    },
    {
      id: 'purchase',
      header: '결제',
      size: 160,
      cell: ({ row }) => {
        const summary = purchaseSummary(row.original);
        if (!summary) return <span className='text-muted-foreground'>-</span>;
        return (
          <div className='min-w-0 tabular-nums'>
            <div>{summary.count}</div>
            {summary.paid ? <div className='truncate text-xs text-muted-foreground'>{summary.paid}</div> : null}
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: '관리',
      size: 64,
      cell: ({ row }) => (
        <TableRowActions
          items={[
            { label: '수정', onClick: () => openSheet({ mode: 'edit', question: row.original }) },
            { label: '복제', onClick: () => openSheet({ mode: 'copy', question: row.original }) },
            {
              label: row.original.openedSpaceCount > 0 ? '삭제 (열린 질문은 비공개로)' : '삭제',
              onClick: () => setRemoving(row.original),
              destructive: true,
              disabled: row.original.openedSpaceCount > 0,
            },
          ]}
        />
      ),
    },
  ];

  const openSheet = (next: Editing) => {
    setSheetTab('form');
    setEditing(next);
  };

  const form = editing ? (
    <SpecialQuestionForm
      key={editing.mode === 'create' ? 'new' : `${editing.mode}-${editing.question.id}`}
      init={editing.mode === 'edit' ? editing.question : undefined}
      copyFrom={editing.mode === 'copy' ? editing.question : undefined}
      reload={refetch}
      close={() => setEditing(null)}
    />
  ) : null;

  if (reordering) {
    return <SpecialQuestionReorder items={items} reload={refetch} close={() => setReordering(false)} />;
  }

  return (
    <>
      <FilterBar>
        <Select value={filter} onValueChange={(v: string) => setFilter(v as SpecialQuestionFilter)}>
          <SelectTrigger className={`w-[140px] ${FILTER_CONTROL_CLASS}`} aria-label='보기'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((value) => (
              <SelectItem key={value} value={value}>
                {FILTER_LABEL[value]} {filterQuestions(items, value).length}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className='flex-1' />
        <Button
          variant='outline'
          onClick={() => setReordering(true)}
          className={FILTER_CONTROL_CLASS}
          disabled={isLoading || items.length < 2}
        >
          순서 바꾸기
        </Button>
        <Button onClick={() => openSheet({ mode: 'create' })} className={FILTER_CONTROL_CLASS}>
          추가
        </Button>
      </FilterBar>

      <DataTable
        columns={columns}
        data={shown}
        loading={isLoading}
        emptyState={
          <span className='text-sm text-muted-foreground'>
            {items.length === 0 ? '스페셜 질문이 없습니다.' : '조건에 맞는 질문이 없습니다.'}
          </span>
        }
      />

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <AdminSideSheetContent title={editing ? SHEET_TITLE[editing.mode] : ''} size='lg'>
          {editing?.mode === 'edit' ? (
            <Tabs value={sheetTab} onValueChange={(v) => setSheetTab(v as 'form' | 'stats')} className='w-full'>
              <TabsList className='mb-4'>
                <TabsTrigger value='form'>설정</TabsTrigger>
                <TabsTrigger value='stats'>현황</TabsTrigger>
              </TabsList>
              {/* 현황을 보고 와도 고치던 값이 남도록 설정 탭은 늘 붙여 둔다. */}
              <TabsContent value='form' forceMount className='mt-0 data-[state=inactive]:hidden'>
                {form}
              </TabsContent>
              <TabsContent value='stats' className='mt-0'>
                <SpecialQuestionStats question={editing.question} active={sheetTab === 'stats'} />
              </TabsContent>
            </Tabs>
          ) : (
            form
          )}
        </AdminSideSheetContent>
      </Sheet>

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>스페셜 질문을 지울까요?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.texts.ko.title}. 지우면 되돌릴 수 없습니다. 잠시 빼려면 비공개로 돌리세요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction className={buttonVariants({ variant: 'destructive' })} onClick={() => void remove()}>
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default SpecialQuestionList;
