import { AdminSpecialQuestion, SPECIAL_LOCALES } from '@/client/special-question';
import { formatKstDateTime } from '@/components/page/banner/services/banner-period';
import { DefinitionRow, PanelBand } from '@/components/shared/ui/definition-row';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type React from 'react';
import { ANSWER_TYPE_LABEL, describeUnlock, missingLocales } from './services/special-question-form';
import SpecialQuestionStats from './SpecialQuestionStats';

type Props = {
  question: AdminSpecialQuestion;
  now: Date;
  onEdit: () => void;
  onCopy: () => void;
  onRemove: () => void;
};

function Swatch({ color }: { color: string }) {
  return (
    <span className='inline-flex items-center gap-2 font-mono text-sm'>
      <span className='h-4 w-4 rounded border border-border' style={{ backgroundColor: color }} aria-hidden />
      {color}
    </span>
  );
}

/** 읽기 전용 값. 라벨(pt-1.5)과 첫 줄을 맞춘다. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <DefinitionRow label={label}>
      <div className='pt-1.5'>{children}</div>
    </DefinitionRow>
  );
}

const muted = <span className='text-muted-foreground'>없음</span>;

/** 행을 누르면 오른쪽 패널에 뜨는 읽기 전용 상세. 고치기는 가운데 모달에서 한다. */
function SpecialQuestionDetail({ question, now, onEdit, onCopy, onRemove }: Props) {
  const [tab, setTab] = useState<'info' | 'stats'>('info');
  const opened = question.openedSpaceCount > 0;
  const missing = missingLocales(question);
  const options = question.answerType === 'vote' ? (question.answerConfig?.options ?? []) : [];

  return (
    <div className='-mx-6 -mt-4'>
      <div className='flex flex-wrap gap-2 border-b border-border px-4 py-3'>
        <Button size='sm' onClick={onEdit}>
          <Pencil className='mr-1.5 h-4 w-4' />
          수정
        </Button>
        <Button size='sm' variant='outline' onClick={onCopy}>
          <Copy className='mr-1.5 h-4 w-4' />
          복제
        </Button>
        <Button
          size='sm'
          variant='outline'
          className='ml-auto text-destructive hover:text-destructive'
          onClick={onRemove}
          disabled={opened}
          title={opened ? '열린 질문은 지울 수 없습니다. 비공개로 돌리세요.' : undefined}
        >
          <Trash2 className='mr-1.5 h-4 w-4' />
          삭제
        </Button>
      </div>

      <div className='flex gap-4 border-b border-border px-4 py-4'>
        <div
          className='flex h-28 w-28 shrink-0 items-center justify-center rounded-md border border-border'
          style={{ backgroundColor: question.bgColor }}
        >
          {question.imgUri ? (
            <img
              src={question.imgUri}
              alt={`${question.texts.ko.title} 이미지`}
              className='max-h-full max-w-full object-contain'
            />
          ) : null}
        </div>
        <div className='min-w-0 space-y-1.5'>
          <div className='flex flex-wrap gap-1.5'>
            <Badge variant='softNeutral'>{ANSWER_TYPE_LABEL[question.answerType]}</Badge>
            {question.isPublished ? (
              <Badge variant='dotSuccess'>공개</Badge>
            ) : (
              <Badge variant='dotNeutral'>비공개</Badge>
            )}
          </div>
          <p className='break-words text-lg font-semibold text-foreground'>{question.texts.ko.title}</p>
          <p className='break-words text-sm text-muted-foreground'>{question.texts.ko.tag}</p>
          {missing.length > 0 ? <p className='text-xs text-muted-foreground'>번역 없음: {missing.join(', ')}</p> : null}
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'info' | 'stats')} className='w-full'>
        <div className='border-b border-border px-4 py-2'>
          <TabsList>
            <TabsTrigger value='info'>정보</TabsTrigger>
            <TabsTrigger value='stats'>현황</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value='stats' className='mt-0 px-6 py-4'>
          <SpecialQuestionStats question={question} active={tab === 'stats'} />
        </TabsContent>
        <TabsContent value='info' className='mt-0'>
          <PanelBand title='재화' />
          <Row label='여는 조건'>
            <ul className='space-y-0.5'>
              {describeUnlock(question, now).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Row>

          <PanelBand title='겉모습' />
          <Row label='배경 키컬러'>
            <Swatch color={question.bgColor} />
          </Row>
          <Row label='포인트 색'>
            <Swatch color={question.pointColor} />
          </Row>

          <PanelBand title='문구' />
          <div className='overflow-x-auto border-b border-border'>
            <table className='w-full min-w-[560px] text-sm'>
              <thead>
                <tr className='border-b border-border text-left text-xs text-muted-foreground'>
                  <th scope='col' className='w-14 px-4 py-2 font-medium'>
                    언어
                  </th>
                  <th scope='col' className='px-2 py-2 font-medium'>
                    제목
                  </th>
                  <th scope='col' className='px-2 py-2 font-medium'>
                    태그
                  </th>
                  <th scope='col' className='py-2 pl-2 pr-4 font-medium'>
                    잠금 안내
                  </th>
                </tr>
              </thead>
              <tbody>
                {SPECIAL_LOCALES.map((locale) => {
                  const text = question.texts[locale];
                  return (
                    <tr key={locale} className='border-b border-border align-top last:border-b-0'>
                      <th scope='row' className='px-4 py-2 text-left font-mono text-xs font-medium'>
                        {locale}
                      </th>
                      <td className='break-words px-2 py-2'>{text?.title ?? muted}</td>
                      <td className='break-words px-2 py-2'>{text?.tag ?? muted}</td>
                      <td className='break-words py-2 pl-2 pr-4'>
                        {text ? (text.lockGuide ?? <span className='text-muted-foreground'>기본 문구</span>) : muted}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {options.length > 0 ? (
            <>
              <PanelBand title='선택지' />
              {options.map((option) => {
                const lacking = SPECIAL_LOCALES.filter((locale) => !option.label[locale]);
                return (
                  <Row key={option.key} label={option.key}>
                    <div>{option.label.ko}</div>
                    {lacking.length > 0 ? (
                      <div className='text-xs text-muted-foreground'>번역 없음: {lacking.join(', ')}</div>
                    ) : null}
                  </Row>
                );
              })}
            </>
          ) : null}

          <PanelBand title='공개' />
          <Row label='첫 공개'>
            <span className='tabular-nums'>
              {question.publishedAt ? formatKstDateTime(question.publishedAt) : muted}
            </span>
          </Row>
          <Row label='순서'>
            <span className='tabular-nums'>{question.sortOrder}</span>
          </Row>
          <Row label='연 공간'>
            <span className='tabular-nums'>{question.openedSpaceCount.toLocaleString()}</span>
          </Row>
          <Row label='만든 때'>
            <span className='tabular-nums'>{formatKstDateTime(question.createdAt)}</span>
          </Row>
          <Row label='고친 때'>
            <span className='tabular-nums'>{formatKstDateTime(question.updatedAt)}</span>
          </Row>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default SpecialQuestionDetail;
