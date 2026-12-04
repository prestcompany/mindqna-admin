import { AdminSampleBook, removeSampleBook, reorderSampleBooks } from '@/client/sample-books';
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
import { Sheet } from '@/components/ui/sheet';
import useSampleBooks from '@/hooks/useSampleBooks';
import { toErrorMessage } from '@/lib/error-message';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ImageOff } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import SampleBookForm from './SampleBookForm';
import { moveId } from './services/sample-book-form';

function CoverThumb({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className='flex h-[120px] w-[120px] items-center justify-center rounded-md border border-dashed border-border'>
        <ImageOff className='h-5 w-5 text-slate-400' aria-label='표지 없음' />
      </div>
    );
  }
  return <img src={src} alt={alt} onError={() => setFailed(true)} className='h-[120px] w-[120px] object-contain' />;
}

function hasJson(uri: string | null) {
  return uri ? <Badge variant='dotSuccess'>있음</Badge> : <Badge variant='dotNeutral'>없음</Badge>;
}

function SampleBookList() {
  const { items, isLoading, refetch } = useSampleBooks();
  // undefined: 닫힘, null: 새로 만들기
  const [editing, setEditing] = useState<AdminSampleBook | null | undefined>(undefined);
  const [removing, setRemoving] = useState<AdminSampleBook | null>(null);
  const [moving, setMoving] = useState(false);

  const move = async (id: number, step: -1 | 1) => {
    const ids = items.map((item) => item.id);
    setMoving(true);
    try {
      await reorderSampleBooks(moveId(ids, id, step));
    } catch (err) {
      toast.error(toErrorMessage(err));
    }
    // 실패해도 다시 불러온다. 다른 곳에서 목록이 바뀌어 400 이 났다면 같은 id 목록을 또 보내지 않게.
    await refetch();
    setMoving(false);
  };

  const remove = async () => {
    if (!removing) return;
    const target = removing;
    setRemoving(null);
    try {
      await removeSampleBook(target.id);
      await refetch();
      toast.success('샘플 책을 지웠습니다.');
    } catch (err) {
      toast.error(toErrorMessage(err));
    }
  };

  const columns: ColumnDef<AdminSampleBook>[] = [
    {
      id: 'order',
      header: '순서',
      size: 120,
      cell: ({ row }) => (
        <div className='flex items-center gap-1'>
          <span className='w-6 text-center tabular-nums'>{row.index + 1}</span>
          <Button
            variant='ghost'
            size='icon'
            className='h-8 w-8'
            disabled={moving || row.index === 0}
            onClick={() => void move(row.original.id, -1)}
            aria-label='위로'
          >
            <ArrowUp className='h-4 w-4' />
          </Button>
          <Button
            variant='ghost'
            size='icon'
            className='h-8 w-8'
            disabled={moving || row.index === items.length - 1}
            onClick={() => void move(row.original.id, 1)}
            aria-label='아래로'
          >
            <ArrowDown className='h-4 w-4' />
          </Button>
        </div>
      ),
    },
    {
      id: 'cover',
      header: '표지 이미지',
      size: 152,
      // 주소가 바뀌면 다시 마운트해 이전 로드 실패 상태를 버린다.
      cell: ({ row }) => (
        <CoverThumb
          key={row.original.coverUri ?? ''}
          src={row.original.coverUri}
          alt={`${row.original.label.ko} 표지`}
        />
      ),
    },
    { id: 'labelKo', header: '라벨', size: 200, accessorFn: (row) => row.label.ko },
    { id: 'coverLottie', header: '표지 json', size: 96, cell: ({ row }) => hasJson(row.original.coverLottieUri) },
    { id: 'innerLottie', header: '내지 json', size: 96, cell: ({ row }) => hasJson(row.original.innerLottieUri) },
    {
      id: 'paidInnerLottie',
      header: '유료 내지 json',
      size: 120,
      cell: ({ row }) => hasJson(row.original.paidInnerLottieUri),
    },
    {
      id: 'isVisible',
      header: '노출',
      size: 96,
      cell: ({ row }) =>
        row.original.isVisible ? <Badge variant='dotSuccess'>노출</Badge> : <Badge variant='dotNeutral'>숨김</Badge>,
    },
    {
      id: 'actions',
      header: '관리',
      size: 84,
      cell: ({ row }) => (
        <TableRowActions
          items={[
            { label: '수정', onClick: () => setEditing(row.original) },
            { label: '삭제', onClick: () => setRemoving(row.original), destructive: true },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <FilterBar>
        <div className='flex-1' />
        <Button onClick={() => setEditing(null)} className={FILTER_CONTROL_CLASS}>
          추가
        </Button>
      </FilterBar>

      <DataTable
        columns={columns}
        data={items}
        loading={isLoading}
        emptyState={<span className='text-sm text-muted-foreground'>샘플 책이 없습니다.</span>}
      />

      <Sheet open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)}>
        <AdminSideSheetContent title={editing ? '샘플 책 수정' : '샘플 책 추가'} size='md'>
          {editing !== undefined ? (
            <SampleBookForm
              key={editing?.id ?? 'new'}
              init={editing ?? undefined}
              reload={refetch}
              close={() => setEditing(undefined)}
            />
          ) : null}
        </AdminSideSheetContent>
      </Sheet>

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>샘플 책을 지울까요?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.label.ko}. 지우면 되돌릴 수 없습니다. 잠시 빼려면 노출을 끄세요.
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

export default SampleBookList;
