import { createLocale, getLocaleRowsContaining, updateLocale } from '@/client/locale';
import type { Locale, LocaleWord } from '@/client/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import { copyText } from '@/lib/clipboard';
import {
  emptyTranslations,
  keyFormatProblem,
  LOCALE_NAME,
  planTranslationWrites,
  rowsForKey,
  rowsWithKey,
  TRANSLATION_LOCALES,
  translationsFrom,
  type Translations,
} from '@/lib/locale-key';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

export type KeyStatus = 'empty' | 'invalid' | 'checking' | 'free' | 'taken' | 'tooMany' | 'unknown';

const TAKEN_MESSAGE = '이미 다국어에 있는 키예요. 다른 키를 쓰거나 다국어 메뉴에서 확인해 주세요.';
const TOO_MANY_MESSAGE = '비슷한 키가 너무 많아 겹치는지 확인할 수 없어요. 더 구체적인 키를 써 주세요.';
const UNKNOWN_MESSAGE = '키가 겹치는지 확인하지 못했어요. 잠시 뒤 다시 저장해 주세요.';

/** 서버 검색이 "포함"이라 짧은 키는 비슷한 키가 많다. 겹침 확인은 30쪽(300줄)까지 본다. */
const CHECK_MAX_PAGES = 30;

type TakenResult = 'taken' | 'free' | 'tooMany' | 'unknown';

async function keyTaken(key: string): Promise<TakenResult> {
  try {
    const { rows, complete } = await getLocaleRowsContaining(key, CHECK_MAX_PAGES);
    if (rowsWithKey(rows, key, { ignoreCase: true }).length) return 'taken';
    return complete ? 'free' : 'tooMany';
  } catch {
    return 'unknown';
  }
}

/** 새로 만들 때: 입력을 잠깐 멈추면 다국어에 같은 키가 있는지 본다. */
export function useNewKeyStatus(key: string, enabled: boolean): KeyStatus {
  const trimmed = key.trim();
  const debounced = useDebouncedValue(trimmed, 400);
  const formatProblem = keyFormatProblem(trimmed);
  const { data, isFetching } = useQuery({
    queryKey: ['locale-key-taken', debounced],
    queryFn: () => keyTaken(debounced),
    enabled: enabled && !!debounced && !keyFormatProblem(debounced),
    staleTime: 10_000,
  });

  if (!trimmed) return 'empty';
  if (formatProblem) return 'invalid';
  if (debounced !== trimmed || isFetching) return 'checking';
  return data ?? 'unknown';
}

/** 저장 직전 확인. 입력 중 확인은 늦을 수 있어 저장할 때 한 번 더 본다. 문제가 없으면 null. */
export async function newKeyProblem(key: string): Promise<string | null> {
  const trimmed = key.trim();
  if (!trimmed) return '키를 입력해 주세요.';
  const formatProblem = keyFormatProblem(trimmed);
  if (formatProblem) return `키: ${formatProblem}`;
  const taken = await keyTaken(trimmed);
  if (taken === 'taken') return TAKEN_MESSAGE;
  if (taken === 'tooMany') return TOO_MANY_MESSAGE;
  if (taken === 'unknown') return UNKNOWN_MESSAGE;
  return null;
}

/**
 * 고칠 때: 키에 붙은 지금 번역을 불러온다.
 * 다 모으지 못했으면 실패로 본다. 빠진 행을 "없음"으로 알고 같은 언어를 또 만들면 안 된다.
 * 화면을 연 동안 다시 불러오지 않는다. 기준값이 바뀌지 않아야 손댄 언어만 비교할 수 있다.
 */
export function useExistingTranslations(key: string | undefined) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['locale-key-rows', key],
    queryFn: async () => {
      const { rows, complete } = await getLocaleRowsContaining(key!, CHECK_MAX_PAGES);
      if (!complete) throw new Error('too many rows');
      return rowsForKey(rows, key!);
    },
    enabled: !!key,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  // 오류여도 예전 data 가 남을 수 있다. 오류면 없는 것으로 다뤄 번역을 쓰지 않는다.
  return { existing: isError ? undefined : data, isLoading, isError, refetch };
}

/** 손댄 언어 중 빈 칸은 건너뛰고, 값이 바뀐 것만 보낸다. 실패한 언어를 돌려준다. */
export async function saveTranslations(
  key: string,
  edited: Partial<Translations>,
  existing: Partial<Record<Locale, LocaleWord>> = {},
): Promise<Locale[]> {
  const writes = planTranslationWrites(edited, existing);
  const results = await Promise.allSettled(
    writes.map((w) =>
      w.kind === 'create'
        ? createLocale({ key, locale: w.locale, value: w.value })
        : updateLocale({ id: w.id, key, locale: w.locale, value: w.value }),
    ),
  );
  return writes.filter((_, i) => results[i].status === 'rejected').map((w) => w.locale);
}

/** 템플릿은 저장됐는데 번역 일부가 실패했을 때 알린다. */
export function toastFailedTranslations(failed: Locale[]) {
  if (!failed.length) return;
  toast.warning('템플릿은 저장했어요. 번역 일부는 저장하지 못했어요.', {
    description: `${failed.join(', ')} — 수정 화면에서 다시 저장해 주세요.`,
    duration: 10_000,
  });
}

/** 새로 만들 때 키 칸 아래에 붙는 상태 한 줄. */
export function KeyStatusLine({ status, formatProblem }: { status: KeyStatus; formatProblem: string | null }) {
  if (status === 'empty') return null;
  const text: Record<Exclude<KeyStatus, 'empty'>, string> = {
    invalid: formatProblem ?? '',
    checking: '겹치는 키가 있는지 확인하고 있어요.',
    free: '쓸 수 있는 키예요.',
    taken: TAKEN_MESSAGE,
    tooMany: TOO_MANY_MESSAGE,
    unknown: UNKNOWN_MESSAGE,
  };
  return (
    <p
      className={cn(
        'mt-1.5 flex items-center gap-1 text-xs',
        status === 'free' && 'text-emerald-600 dark:text-emerald-400',
        (status === 'taken' || status === 'invalid' || status === 'tooMany') && 'text-destructive',
        (status === 'checking' || status === 'unknown') && 'text-muted-foreground',
      )}
      role={status === 'taken' || status === 'invalid' || status === 'tooMany' ? 'alert' : undefined}
    >
      {status === 'checking' && <Loader2 className='h-3 w-3 animate-spin' aria-hidden />}
      {status === 'free' && <Check className='h-3 w-3' aria-hidden />}
      {text[status]}
    </p>
  );
}

/** 고칠 때 키 칸 대신. 바꾸면 번역이 끊어지므로 보여 주고 복사만 한다. */
export function LockedKey({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);
  return (
    <div className='flex items-center gap-2'>
      <Input value={value} readOnly aria-readonly className='bg-muted font-mono text-sm' />
      <Button
        type='button'
        variant='outline'
        size='icon'
        className='shrink-0'
        aria-label='키 복사'
        onClick={async () => {
          try {
            await copyText(value);
            setCopied(true);
          } catch {
            toast.error('복사하지 못했어요.');
          }
        }}
      >
        {copied ? <Check className='h-4 w-4' /> : <Copy className='h-4 w-4' />}
      </Button>
    </div>
  );
}

/** 7개 언어 입력. 한국어만 필수, 나머지는 비우면 등록하지 않는다. */
export function TranslationFields({
  idPrefix,
  values,
  onChange,
  disabled,
  koError,
}: {
  idPrefix: string;
  values: Translations;
  onChange: (locale: Locale, value: string) => void;
  disabled?: boolean;
  koError?: string;
}) {
  return (
    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
      {TRANSLATION_LOCALES.map((locale) => {
        const id = `${idPrefix}-${locale}`;
        const isKo = locale === 'ko';
        return (
          <div key={locale} className={cn('space-y-1.5', isKo && 'sm:col-span-2')}>
            <Label htmlFor={id} className='flex items-baseline gap-1.5 text-xs font-medium text-muted-foreground'>
              <span className='font-mono text-foreground'>{locale}</span>
              <span>{LOCALE_NAME[locale]}</span>
              {isKo && (
                <span className='text-destructive' aria-hidden>
                  *
                </span>
              )}
            </Label>
            <Input
              id={id}
              value={values[locale]}
              disabled={disabled}
              placeholder={isKo ? '앱에 보일 한국어 이름' : '비우면 등록하지 않아요'}
              aria-invalid={isKo && !!koError}
              aria-required={isKo}
              onChange={(e) => onChange(locale, e.target.value)}
            />
            {isKo && koError && <p className='text-xs text-destructive'>{koError}</p>}
          </div>
        );
      })}
    </div>
  );
}

export { emptyTranslations, translationsFrom };
