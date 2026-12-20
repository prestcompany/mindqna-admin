import { uploadSingleFile } from '@/client/assets';
import {
  AdminSpecialQuestion,
  SPECIAL_LOCALES,
  SpecialQuestionBody,
  createSpecialQuestion,
  updateSpecialQuestion,
} from '@/client/special-question';
import { DatePicker } from '@/components/shared/ui/date-picker';
import { DefinitionRow, PanelBand } from '@/components/shared/ui/definition-row';
import { Segmented } from '@/components/shared/ui/segmented';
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
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { toErrorMessage } from '@/lib/error-message';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown, Loader2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import {
  ANSWER_TYPE_LABEL,
  DEFAULT_COLORS,
  LIMITS,
  SERVER_FIELD_LABEL,
  ServerProblem,
  SpecialQuestionFormValues,
  describeFormUnlock,
  serverRuleProblems,
  specialQuestionFormSchema,
  toCopyFormValues,
  toFormValues,
  toSpecialQuestionBody,
  unlockChanged,
} from './services/special-question-form';
import VoteOptionsEditor from './VoteOptionsEditor';

type Props = {
  /** 고칠 질문. 없으면 새로 만든다. */
  init?: AdminSpecialQuestion;
  /** 새로 만들 때 값을 채워 올 질문(복제). */
  copyFrom?: AdminSpecialQuestion;
  reload: () => Promise<unknown>;
  close: () => void;
};

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

/** 색 고르기 + #RRGGBB 입력. */
function ColorInput({ value, onChange, label }: { value: string; onChange: (next: string) => void; label: string }) {
  return (
    <div className='flex items-center gap-2'>
      <input
        type='color'
        aria-label={`${label} 고르기`}
        className='h-9 w-10 shrink-0 cursor-pointer rounded-md border border-border bg-background p-1'
        value={HEX_COLOR.test(value) ? value : '#000000'}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
      />
      <Input
        aria-label={label}
        className='w-32 font-mono'
        maxLength={7}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** 무료 시작·끝. 한국 시간으로 받고 서버에는 UTC 로 보낸다. */
function DateTimeField({
  name,
  label,
  form,
}: {
  name: 'freeFrom' | 'freeUntil';
  label: string;
  form: ReturnType<typeof useForm<SpecialQuestionFormValues>>;
}) {
  // 시작·끝·가격은 같이 판정하고 오류는 끝과 가격 칸에 붙는다.
  const freeFrom = useWatch({ control: form.control, name: 'freeFrom' });
  const recheck = () => {
    if (form.formState.isSubmitted) void form.trigger(['freeUntil', 'priceCurrency']);
  };
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <div className='flex max-w-md items-center gap-2'>
            <FormControl>
              <DatePicker
                withTime
                value={field.value}
                onChange={(next) => {
                  field.onChange(next);
                  recheck();
                }}
                min={name === 'freeUntil' ? freeFrom.slice(0, 10) || undefined : undefined}
                placeholder='없음'
              />
            </FormControl>
            {field.value ? (
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='h-9 w-9 shrink-0'
                onClick={() => {
                  field.onChange('');
                  recheck();
                }}
                aria-label={`${label} 지우기`}
              >
                <X className='h-4 w-4' />
              </Button>
            ) : null}
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** 하트·별 고르기 + 개수. 유료 가격과 무료 기간이 끝난 뒤 가격에 같이 쓴다. */
function PriceFields({
  form,
  currency,
}: {
  form: ReturnType<typeof useForm<SpecialQuestionFormValues>>;
  currency: SpecialQuestionFormValues['priceCurrency'];
}) {
  return (
    <div className='flex flex-wrap items-start gap-2'>
      <FormField
        control={form.control}
        name='priceCurrency'
        render={({ field }) => (
          <FormItem>
            <Segmented
              name='priceCurrency'
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: 'heart', label: '하트' },
                { value: 'star', label: '별' },
              ]}
            />
            <FormMessage />
          </FormItem>
        )}
      />
      {currency !== 'none' ? (
        <FormField
          control={form.control}
          name='priceAmount'
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Input {...field} aria-label='개수' inputMode='numeric' placeholder='개수' className='w-32' />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}
    </div>
  );
}

function SpecialQuestionForm({ init, copyFrom, reload, close }: Props) {
  const [saving, setSaving] = useState(false);
  // 공개 중인 질문의 여는 조건을 바꿀 때 확인을 기다리는 저장 내용
  const [pendingBody, setPendingBody] = useState<SpecialQuestionBody | null>(null);
  const [uploading, setUploading] = useState(false);
  const [serverProblems, setServerProblems] = useState<ServerProblem[]>([]);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const opened = (init?.openedSpaceCount ?? 0) > 0;
  const form = useForm<SpecialQuestionFormValues>({
    resolver: zodResolver(specialQuestionFormSchema),
    defaultValues: init ? toFormValues(init) : copyFrom ? toCopyFormValues(copyFrom) : toFormValues(),
  });

  const values = useWatch({ control: form.control }) as SpecialQuestionFormValues;
  // 기획서에 없는 설정은 접어 둔다. 이미 쓰고 있으면 펼쳐서 시작한다.
  const [showMore, setShowMore] = useState(() => {
    const start = form.getValues();
    return start.condition !== 'none' || start.premiumOnly || start.pointColor !== DEFAULT_COLORS.pointColor;
  });
  const unlockLines = describeFormUnlock(values, new Date());

  const save = async (next: SpecialQuestionFormValues) => {
    const body = toSpecialQuestionBody(next);
    if (init?.isPublished && body.isPublished && unlockChanged(init, body)) {
      setPendingBody(body);
      return;
    }
    await submit(body);
  };

  const submit = async (body: SpecialQuestionBody) => {
    setSaving(true);
    setServerProblems([]);
    try {
      if (init) await updateSpecialQuestion(init.id, body);
      else await createSpecialQuestion(body);
      await reload();
      toast.success(init ? '스페셜 질문을 고쳤습니다.' : '스페셜 질문을 만들었습니다.');
      close();
    } catch (err) {
      const problems = serverRuleProblems(err);
      if (problems) {
        setServerProblems(problems);
        toast.error('서버가 저장을 거절했습니다. 아래 문제를 고쳐 주세요.');
      } else {
        toast.error(toErrorMessage(err));
      }
    }
    setSaving(false);
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const uri: string = await uploadSingleFile(file);
      form.setValue('imgUri', uri, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
    } catch (err) {
      toast.error(toErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const busy = saving || uploading;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(save, (errors) => {
          if (errors.conditionCount || errors.pointColor) setShowMore(true);
        })}
        className='space-y-4 pb-2'
      >
        <div className='-mx-6'>
          {opened ? (
            <div className='border-b border-border px-4 py-2.5'>
              <p className='rounded-md border border-warning/35 bg-warning/15 px-3 py-2 text-sm text-warning-foreground'>
                {init?.openedSpaceCount.toLocaleString()}개 공간에 열린 질문입니다. 유형과 기존 선택지의 key 는 바꿀 수
                없습니다. 선택지 문구 수정·순서 변경·추가는 됩니다.
              </p>
            </div>
          ) : null}

          <PanelBand title='유형' />
          <DefinitionRow
            label='답변 유형'
            required
            hint={
              opened
                ? '열린 질문이라 바꿀 수 없습니다.'
                : '한 공간이라도 열면 바꿀 수 없습니다. 멤버의 사진·음성 답은 올린 뒤 고칠 수 없습니다.'
            }
          >
            <FormField
              control={form.control}
              name='answerType'
              render={({ field }) => (
                <FormItem>
                  <Segmented
                    name='answerType'
                    value={field.value}
                    onChange={field.onChange}
                    disabled={opened}
                    options={(['text', 'photo', 'voice', 'vote'] as const).map((type) => ({
                      value: type,
                      label: type === 'photo' ? '사진 1장' : ANSWER_TYPE_LABEL[type],
                    }))}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </DefinitionRow>
          {values.answerType === 'vote' ? (
            <div className='border-b border-border px-4 py-3'>
              <p className='mb-3 text-xs leading-snug text-muted-foreground'>
                선택지 {LIMITS.minVoteOptions}–{LIMITS.maxVoteOptions}개. key 는 소문자·숫자 1–8자로 겹치지 않게
                넣습니다. 답이 key 로 저장되므로, 한 번 열린 뒤에는 key 를 바꾸거나 뺄 수 없습니다.
              </p>
              <VoteOptionsEditor disabled={busy} />
            </div>
          ) : null}

          <PanelBand title='재화' />
          <DefinitionRow label='재화' required>
            <FormField
              control={form.control}
              name='pricing'
              render={({ field }) => (
                <FormItem>
                  <Segmented
                    name='pricing'
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      if (form.formState.isSubmitted) void form.trigger(['freeUntil', 'priceCurrency', 'priceAmount']);
                    }}
                    options={[
                      { value: 'free', label: '무료' },
                      { value: 'paid', label: '유료' },
                    ]}
                  />
                </FormItem>
              )}
            />
          </DefinitionRow>
          {values.pricing === 'free' ? (
            <>
              <DefinitionRow label='무료 시작' hint='한국 시간. 비우면 공개한 때부터 무료입니다.'>
                <DateTimeField name='freeFrom' label='무료 시작' form={form} />
              </DefinitionRow>
              <DefinitionRow
                label='무료 끝'
                hint='한국 시간. 비우면 계속 무료입니다. 정하면 끝난 뒤에는 아래 가격으로 바뀝니다.'
              >
                <DateTimeField name='freeUntil' label='무료 끝' form={form} />
              </DefinitionRow>
              {values.freeUntil ? (
                <DefinitionRow label='끝난 뒤 가격' required>
                  <PriceFields form={form} currency={values.priceCurrency} />
                </DefinitionRow>
              ) : null}
            </>
          ) : (
            <DefinitionRow label='가격' required>
              <PriceFields form={form} currency={values.priceCurrency} />
            </DefinitionRow>
          )}
          <DefinitionRow label='앱에서'>
            <ul className='space-y-0.5 pt-1.5 text-sm text-foreground'>
              {unlockLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </DefinitionRow>

          <PanelBand title='겉모습' />
          <DefinitionRow label='상단 이미지' required hint='상세 머리 그림과 목록 썸네일에 같이 씁니다.'>
            <FormField
              control={form.control}
              name='imgUri'
              render={({ field }) => (
                <FormItem>
                  <div className='flex gap-2'>
                    <FormControl>
                      <Input placeholder='https://...' className='font-mono' {...field} />
                    </FormControl>
                    <input
                      ref={fileInput}
                      type='file'
                      accept='image/*'
                      className='hidden'
                      onChange={(e) => void upload(e.target.files?.[0])}
                    />
                    <Button
                      type='button'
                      variant='outline'
                      className='shrink-0'
                      disabled={busy}
                      onClick={() => fileInput.current?.click()}
                    >
                      {uploading ? (
                        <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                      ) : (
                        <Upload className='mr-2 h-4 w-4' />
                      )}
                      올리기
                    </Button>
                  </div>
                  <FormMessage />
                  {field.value ? (
                    <div
                      className='mt-2 flex h-[120px] w-[120px] items-center justify-center rounded-md border border-border'
                      style={{ backgroundColor: HEX_COLOR.test(values.bgColor) ? values.bgColor : undefined }}
                    >
                      <img
                        src={field.value}
                        alt='질문 이미지 미리보기'
                        className='max-h-full max-w-full object-contain'
                      />
                    </div>
                  ) : null}
                </FormItem>
              )}
            />
          </DefinitionRow>
          <DefinitionRow label='배경 키컬러' required>
            <FormField
              control={form.control}
              name='bgColor'
              render={({ field }) => (
                <FormItem>
                  <ColorInput label='배경 키컬러' value={field.value} onChange={field.onChange} />
                  <FormMessage />
                </FormItem>
              )}
            />
          </DefinitionRow>

          <PanelBand title='문구' />
          <div className='border-b border-border px-4 py-2.5 text-xs leading-snug text-muted-foreground'>
            ko 는 늘 필요하고, 공개하려면 7개 언어가 모두 있어야 합니다. 제목 {LIMITS.title}자, 태그 {LIMITS.tag}자,
            잠금 안내 {LIMITS.lockGuide}자까지(이모지 1자). 잠금 안내를 비우면 앱이 조건에서 기본 문구를 만듭니다.
          </div>
          <div className='overflow-x-auto border-b border-border'>
            <table className='w-full min-w-[720px] border-collapse text-sm'>
              <thead>
                <tr className='border-b border-border text-left text-xs font-medium text-muted-foreground'>
                  <th scope='col' className='w-16 px-4 py-2 font-medium'>
                    언어
                  </th>
                  <th scope='col' className='px-2 py-2 font-medium'>
                    제목
                  </th>
                  <th scope='col' className='w-[200px] px-2 py-2 font-medium'>
                    태그
                  </th>
                  <th scope='col' className='w-[280px] py-2 pl-2 pr-4 font-medium'>
                    잠금 안내 (선택)
                  </th>
                </tr>
              </thead>
              <tbody>
                {SPECIAL_LOCALES.map((locale) => (
                  <tr key={locale} className='border-b border-border align-top last:border-b-0'>
                    <th scope='row' className='px-4 py-2 pt-4 text-left font-mono text-xs font-medium text-foreground'>
                      {locale}
                      {locale === 'ko' ? (
                        <>
                          <span className='ml-1 text-destructive' aria-hidden>
                            *
                          </span>
                          <span className='sr-only'> (필수)</span>
                        </>
                      ) : null}
                    </th>
                    <td className='px-2 py-2'>
                      <FormField
                        control={form.control}
                        name={`texts.${locale}.title`}
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Input {...field} aria-label={`제목 ${locale}`} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </td>
                    <td className='px-2 py-2'>
                      <FormField
                        control={form.control}
                        name={`texts.${locale}.tag`}
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Input {...field} aria-label={`태그 ${locale}`} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </td>
                    <td className='py-2 pl-2 pr-4'>
                      <FormField
                        control={form.control}
                        name={`texts.${locale}.lockGuide`}
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Input {...field} aria-label={`잠금 안내 ${locale}`} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PanelBand title='공개' />
          <DefinitionRow
            label='앱에 공개'
            hint='끄면 아직 안 연 공간의 목록에서 빠집니다. 이미 연 공간에는 그대로 남습니다.'
          >
            <FormField
              control={form.control}
              name='isPublished'
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} aria-label='앱에 공개' />
                  </FormControl>
                </FormItem>
              )}
            />
          </DefinitionRow>
          <DefinitionRow
            label='순서'
            hint={init ? '작은 수가 먼저 나옵니다.' : '작은 수가 먼저 나옵니다. 비우면 맨 뒤에 붙습니다.'}
          >
            <FormField
              control={form.control}
              name='sortOrder'
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input {...field} aria-label='순서' inputMode='numeric' className='w-28' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </DefinitionRow>

          <button
            type='button'
            className='flex w-full items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            aria-expanded={showMore}
            aria-controls='special-question-more'
            onClick={() => setShowMore((open) => !open)}
          >
            <span>
              추가 설정
              <span className='ml-2 text-xs font-normal text-muted-foreground'>
                무료 조건, 프리미엄 전용, 포인트 색
              </span>
            </span>
            <ChevronDown className={`h-4 w-4 transition-transform ${showMore ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          {showMore ? (
            <div id='special-question-more'>
              <DefinitionRow
                label='무료 조건'
                hint='질문을 공개한 뒤 공간 멤버들이 쓴 답변·일기 수를 합쳐 셉니다. 채우면 무료로 열리고, 유료라면 그 전에는 결제로 열 수 있습니다.'
              >
                <div className='flex flex-wrap items-start gap-2'>
                  <FormField
                    control={form.control}
                    name='condition'
                    render={({ field }) => (
                      <FormItem>
                        <Segmented
                          name='condition'
                          value={field.value}
                          onChange={field.onChange}
                          options={[
                            { value: 'none', label: '없음' },
                            { value: 'replyCount', label: '답변 N개' },
                            { value: 'diaryCount', label: '일기 N개' },
                          ]}
                        />
                      </FormItem>
                    )}
                  />
                  {values.condition !== 'none' ? (
                    <FormField
                      control={form.control}
                      name='conditionCount'
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              {...field}
                              aria-label='조건 개수'
                              inputMode='numeric'
                              placeholder='개수'
                              className='w-28'
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : null}
                </div>
              </DefinitionRow>

              <DefinitionRow
                label='프리미엄 전용'
                hint='켜면 공간에 프리미엄 멤버가 없을 때 무료로도 결제로도 열리지 않습니다.'
              >
                <FormField
                  control={form.control}
                  name='premiumOnly'
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} aria-label='프리미엄 전용' />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </DefinitionRow>
              <DefinitionRow label='포인트 색' required hint='태그와 댓글 버튼에 씁니다.'>
                <FormField
                  control={form.control}
                  name='pointColor'
                  render={({ field }) => (
                    <FormItem>
                      <ColorInput label='포인트 색' value={field.value} onChange={field.onChange} />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </DefinitionRow>
            </div>
          ) : null}
        </div>

        <div className='sticky bottom-0 z-10 -mx-6 border-t bg-background/95 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/80'>
          {serverProblems.length > 0 ? (
            <div role='alert' className='mb-3 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2'>
              <p className='text-sm font-medium text-destructive'>서버가 저장을 거절했습니다</p>
              <ul className='mt-1 space-y-0.5 text-sm text-destructive'>
                {serverProblems.map((problem, index) => (
                  <li key={index}>
                    {SERVER_FIELD_LABEL[problem.field] ? `${SERVER_FIELD_LABEL[problem.field]} — ` : ''}
                    <span className='font-mono'>{problem.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className='flex justify-end gap-2'>
            <Button type='button' variant='outline' onClick={close} disabled={saving}>
              취소
            </Button>
            <Button type='submit' disabled={busy}>
              {saving && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
              저장
            </Button>
          </div>
        </div>
      </form>

      <AlertDialog open={pendingBody !== null} onOpenChange={(open) => !open && setPendingBody(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>공개 중인 질문의 여는 조건을 바꿀까요?</AlertDialogTitle>
            <AlertDialogDescription>
              가격, 무료 기간, 무료 조건, 프리미엄 전용 중 하나가 바뀝니다. 앱에서 예전 조건을 보고 있던 멤버가 있을 수
              있고, 바뀐 조건은 앱 목록에 조금 늦게 반영됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const body = pendingBody;
                setPendingBody(null);
                if (body) void submit(body);
              }}
            >
              바꾸고 저장
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  );
}

export default SpecialQuestionForm;
