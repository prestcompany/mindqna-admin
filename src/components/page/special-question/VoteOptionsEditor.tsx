import { SPECIAL_LOCALES } from '@/client/special-question';
import { Button } from '@/components/ui/button';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { LIMITS, SpecialQuestionFormValues, emptyVoteOption } from './services/special-question-form';

/**
 * 투표 선택지 2–6개. 열린 질문에 있던 선택지는 key 를 바꾸거나 뺄 수 없다(답이 key 로 붙어 있다).
 * 문구 수정, 순서 바꾸기, 새 선택지 추가는 된다.
 */
function VoteOptionsEditor({ disabled }: { disabled: boolean }) {
  const form = useFormContext<SpecialQuestionFormValues>();
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: 'voteOptions' });
  const rootError = form.formState.errors.voteOptions?.root?.message ?? form.formState.errors.voteOptions?.message;

  return (
    <div className='space-y-3'>
      {fields.map((field, index) => (
        <div key={field.id} className='rounded-lg border border-border'>
          <div className='flex items-start gap-2 border-b border-border bg-muted/40 px-3 py-2'>
            <span className='pt-2 text-sm font-medium tabular-nums text-muted-foreground'>{index + 1}</span>
            <FormField
              control={form.control}
              name={`voteOptions.${index}.key`}
              render={({ field: keyField }) => (
                <FormItem className='w-40'>
                  <FormControl>
                    <Input
                      {...keyField}
                      aria-label={`선택지 ${index + 1} key`}
                      placeholder='key (예: a1)'
                      maxLength={8}
                      className='font-mono'
                      readOnly={field.locked}
                      disabled={disabled}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {field.locked ? <span className='pt-2 text-xs text-muted-foreground'>열린 질문이라 key 고정</span> : null}
            <div className='ml-auto flex gap-1'>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='h-9 w-9'
                disabled={disabled || index === 0}
                onClick={() => move(index, index - 1)}
                aria-label={`선택지 ${index + 1} 위로`}
              >
                <ArrowUp className='h-4 w-4' />
              </Button>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='h-9 w-9'
                disabled={disabled || index === fields.length - 1}
                onClick={() => move(index, index + 1)}
                aria-label={`선택지 ${index + 1} 아래로`}
              >
                <ArrowDown className='h-4 w-4' />
              </Button>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='h-9 w-9'
                disabled={disabled || field.locked}
                onClick={() => remove(index)}
                aria-label={`선택지 ${index + 1} 빼기`}
              >
                <Trash2 className='h-4 w-4' />
              </Button>
            </div>
          </div>
          <div className='grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 lg:grid-cols-4'>
            {SPECIAL_LOCALES.map((locale) => (
              <FormField
                key={locale}
                control={form.control}
                name={`voteOptions.${index}.label.${locale}`}
                render={({ field: labelField }) => (
                  <FormItem>
                    <div className='flex items-center gap-2'>
                      <span className='w-10 shrink-0 font-mono text-xs text-muted-foreground'>{locale}</span>
                      <FormControl>
                        <Input
                          {...labelField}
                          aria-label={`선택지 ${index + 1} 문구 ${locale}`}
                          maxLength={LIMITS.voteLabel * 2}
                          disabled={disabled}
                        />
                      </FormControl>
                    </div>
                    <FormMessage className='pl-12' />
                  </FormItem>
                )}
              />
            ))}
          </div>
        </div>
      ))}

      {rootError ? <p className='text-sm font-medium text-destructive'>{rootError}</p> : null}

      <Button
        type='button'
        variant='outline'
        disabled={disabled || fields.length >= LIMITS.maxVoteOptions}
        onClick={() => append(emptyVoteOption())}
      >
        <Plus className='mr-2 h-4 w-4' />
        선택지 추가
      </Button>
    </div>
  );
}

export default VoteOptionsEditor;
