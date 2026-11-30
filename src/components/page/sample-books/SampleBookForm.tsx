import { AdminSampleBook, createSampleBook, updateSampleBook } from '@/client/sample-books';
import { DefinitionRow, PanelBand } from '@/components/shared/ui/definition-row';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { toErrorMessage } from '@/lib/error-message';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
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

const URI_ROWS = [
  { name: 'coverUri', label: '표지 이미지' },
  { name: 'coverLottieUri', label: '표지 json' },
  { name: 'innerLottieUri', label: '내지 json' },
  { name: 'paidInnerLottieUri', label: '유료 내지 json' },
] as const;

function SampleBookForm({ init, reload, close }: Props) {
  const [saving, setSaving] = useState(false);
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
              이미지 관리(파일 올리기)에서 파일을 지우면 이 주소가 깨집니다.
            </p>
          </div>
          {URI_ROWS.map((row) => (
            <DefinitionRow key={row.name} label={row.label}>
              <FormField
                control={form.control}
                name={row.name}
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input placeholder='https://...' className='font-mono' {...field} />
                    </FormControl>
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
            <Button type='submit' disabled={saving}>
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
