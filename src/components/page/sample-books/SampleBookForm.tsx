import { uploadViaPresign } from '@/client/assets';
import { AdminSampleBook, createSampleBook, updateSampleBook } from '@/client/sample-books';
import { DefinitionRow, PanelBand } from '@/components/shared/ui/definition-row';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { toErrorMessage } from '@/lib/error-message';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  LABEL_LOCALES,
  LABEL_MAX,
  SampleBookFormValues,
  sampleBookFormSchema,
  toFormValues,
  toSampleBookBody,
} from './services/sample-book-form';

type Props = {
  init?: AdminSampleBook;
  reload: () => Promise<unknown>;
  close: () => void;
};

// json 은 이미지 관리(파일 올리기)가 받지 않는다(이미지 메타데이터를 읽다 실패). 그래서 칸마다 올리기 버튼을 둔다.
// 브라우저가 S3 로 바로 올린다(운영 서버 본문 한도 1MB 를 피한다). 파일 이름은 서버가 무작위로 정하므로 덮어쓰지 않는다.
const URI_ROWS = [
  { name: 'coverUri', label: '표지 이미지', accept: 'image/png,image/jpeg,image/webp,image/gif' },
  { name: 'coverLottieUri', label: '표지 json', accept: 'application/json,.json' },
  { name: 'innerLottieUri', label: '내지 json', accept: 'application/json,.json' },
  { name: 'paidInnerLottieUri', label: '유료 내지 json', accept: 'application/json,.json' },
] as const;

type UriName = (typeof URI_ROWS)[number]['name'];

/** 올릴 수 없는 json 파일이면 이유를, 괜찮으면 null. */
async function jsonFileProblem(file: File): Promise<string | null> {
  if (!file.name.toLowerCase().endsWith('.json')) return 'JSON 파일만 올릴 수 있습니다.';
  try {
    JSON.parse(await file.text());
    return null;
  } catch {
    return 'JSON 으로 읽을 수 없는 파일입니다.';
  }
}

/** 서버 presign 이 받지 않는 이미지 형식이면 이유를, 괜찮으면 null. */
function coverImageProblem(file: File): string | null {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  return allowed.includes(file.type) ? null : 'PNG·JPEG·WEBP·GIF 이미지만 올릴 수 있습니다.';
}

function SampleBookForm({ init, reload, close }: Props) {
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<UriName | null>(null);
  const fileInputs = useRef<Partial<Record<UriName, HTMLInputElement | null>>>({});
  const form = useForm<SampleBookFormValues>({
    resolver: zodResolver(sampleBookFormSchema),
    defaultValues: toFormValues(init),
  });

  const save = async (values: SampleBookFormValues) => {
    const body = toSampleBookBody(values);
    setSaving(true);
    try {
      if (init) await updateSampleBook(init.id, body);
      else await createSampleBook(body);
      await reload();
      toast.success(init ? '샘플 책을 고쳤습니다.' : '샘플 책을 만들었습니다.');
      close();
    } catch (err) {
      toast.error(toErrorMessage(err));
    }
    setSaving(false);
  };

  const upload = async (name: UriName, file: File | undefined) => {
    if (!file) return;
    const isCover = name === 'coverUri';
    // 커스텀 애니메이션 화면(useAnimationFile)과 같게, json 칸은 .json 이고 JSON 으로 읽히는 파일만 올린다.
    const problem = isCover ? coverImageProblem(file) : await jsonFileProblem(file);
    if (problem) {
      toast.error(problem);
      const input = fileInputs.current[name];
      if (input) input.value = '';
      return;
    }
    setUploading(name);
    try {
      const uri = await uploadViaPresign(file, isCover ? file.type : 'application/json');
      form.setValue(name, uri, { shouldDirty: true, shouldValidate: true });
    } catch (err) {
      toast.error(toErrorMessage(err));
    } finally {
      setUploading(null);
      const input = fileInputs.current[name];
      if (input) input.value = '';
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(save)} className='space-y-4 pb-2'>
        <div className='-mx-6'>
          <PanelBand title='라벨' />
          {LABEL_LOCALES.map((locale) => (
            <DefinitionRow
              key={locale}
              label={locale}
              required={locale === 'ko'}
              hint={locale === 'ko' ? '다른 언어를 비우면 앱이 en, 그다음 ko 를 대신 씁니다.' : undefined}
            >
              <FormField
                control={form.control}
                name={`label.${locale}`}
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input maxLength={LABEL_MAX} placeholder={locale === 'ko' ? '예: 가족' : undefined} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </DefinitionRow>
          ))}

          <PanelBand title='주소' />
          <div className='border-b border-border px-4 py-2.5'>
            <p className='rounded-md border border-warning/35 bg-warning/15 px-3 py-2 text-sm text-warning-foreground'>
              올리기 버튼으로 올리면 주소가 채워집니다. json 은 이미지 관리(파일 올리기)에서 올릴 수 없어 이 버튼을
              씁니다. 이미지 관리에서 받은 주소를 붙여 넣었다면, 그 파일을 지우면 이 주소가 깨집니다.
            </p>
          </div>
          {URI_ROWS.map((row) => (
            <DefinitionRow key={row.name} label={row.label}>
              <FormField
                control={form.control}
                name={row.name}
                render={({ field }) => (
                  <FormItem>
                    <div className='flex gap-2'>
                      <FormControl>
                        <Input placeholder='https://...' className='font-mono' {...field} />
                      </FormControl>
                      <input
                        ref={(el) => {
                          fileInputs.current[row.name] = el;
                        }}
                        type='file'
                        accept={row.accept}
                        className='hidden'
                        onChange={(e) => void upload(row.name, e.target.files?.[0])}
                      />
                      <Button
                        type='button'
                        variant='outline'
                        className='shrink-0'
                        disabled={saving || uploading !== null}
                        onClick={() => fileInputs.current[row.name]?.click()}
                      >
                        {uploading === row.name ? (
                          <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                        ) : (
                          <Upload className='mr-2 h-4 w-4' />
                        )}
                        올리기
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </DefinitionRow>
          ))}

          <PanelBand title='노출' />
          <DefinitionRow label='앱에 노출' hint='끄면 앱 목록에서 빠집니다.'>
            <FormField
              control={form.control}
              name='isVisible'
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} aria-label='앱에 노출' />
                  </FormControl>
                </FormItem>
              )}
            />
          </DefinitionRow>
        </div>

        <div className='sticky bottom-0 z-10 -mx-6 border-t bg-background/95 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/80'>
          <div className='flex justify-end gap-2'>
            <Button type='button' variant='outline' onClick={close} disabled={saving}>
              취소
            </Button>
            <Button type='submit' disabled={saving || uploading !== null}>
              {saving && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
              저장
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}

export default SampleBookForm;
