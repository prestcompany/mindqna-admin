import { AdminSpecialQuestion } from '@/client/special-question';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import SpecialQuestionForm from './SpecialQuestionForm';

export type SpecialQuestionEditing =
  | { mode: 'create' }
  | { mode: 'edit'; question: AdminSpecialQuestion }
  | { mode: 'copy'; question: AdminSpecialQuestion };

const TITLE: Record<SpecialQuestionEditing['mode'], string> = {
  create: '스페셜 질문 추가',
  edit: '스페셜 질문 수정',
  copy: '스페셜 질문 복제',
};

type Props = {
  editing: SpecialQuestionEditing | null;
  reload: () => Promise<unknown>;
  close: () => void;
};

/**
 * 추가·수정·복제는 가운데 큰 모달에서 한다(DESIGN.md §Overlays). 7개 언어 문구를 표 한 장으로 펼칠 폭이 필요하다.
 * 조회 패널 위에서 열어도 나중에 열린 층이 위에 오므로 z 를 따로 올리지 않는다(올리면 날짜 고르기 팝오버가 모달 밑에 깔린다).
 * 긴 폼이라 바깥 클릭·Esc 로는 닫지 않는다(취소·X 로 닫는다). 날짜 팝오버가 열린 채 Esc 를 눌러도
 * 모달이 먼저 받아 폼 전체가 닫혔기 때문이기도 하다.
 */
function SpecialQuestionEditorDialog({ editing, reload, close }: Props) {
  return (
    <Dialog open={editing !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent
        className='flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-[1080px] flex-col gap-0 overflow-clip p-0 sm:max-w-[1080px]'
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <DialogHeader className='border-b px-6 py-3 text-left'>
          <DialogTitle className='pr-8 text-lg font-semibold tracking-heading'>
            {editing ? TITLE[editing.mode] : ''}
          </DialogTitle>
          {editing?.mode === 'copy' ? (
            <DialogDescription className='pr-8 text-xs'>
              {editing.question.texts.ko.title} 의 값으로 새 질문을 만듭니다. 비공개로 시작합니다.
            </DialogDescription>
          ) : (
            <DialogDescription className='sr-only'>
              스페셜 질문의 유형, 재화, 겉모습, 문구, 공개를 정합니다.
            </DialogDescription>
          )}
        </DialogHeader>
        <div className='min-h-0 flex-1 overflow-y-auto bg-canvas px-6 pt-4'>
          {editing ? (
            <SpecialQuestionForm
              key={editing.mode === 'create' ? 'new' : `${editing.mode}-${editing.question.id}`}
              init={editing.mode === 'edit' ? editing.question : undefined}
              copyFrom={editing.mode === 'copy' ? editing.question : undefined}
              reload={reload}
              close={close}
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default SpecialQuestionEditorDialog;
