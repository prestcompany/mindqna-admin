import type { AdminSampleBook, SampleBookBody, SampleBookLabel } from '@/client/sample-books';
import { z } from 'zod';

/** 서버 label 의 언어별 최대 길이. */
export const LABEL_MAX = 20;

export const LABEL_LOCALES = ['ko', 'en', 'ja', 'zh', 'zhTw', 'es', 'id'] as const;

export const URI_FIELDS = ['coverUri', 'coverLottieUri', 'innerLottieUri', 'paidInnerLottieUri'] as const;

type UriField = (typeof URI_FIELDS)[number];

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

const optionalLabel = z.string().trim().max(LABEL_MAX, `${LABEL_MAX}자까지입니다.`);

const optionalUri = z
  .string()
  .trim()
  .refine((value) => value === '' || isHttpsUrl(value), 'https 주소를 넣어 주세요.');

export const sampleBookFormSchema = z.object({
  label: z.object({
    ko: optionalLabel.min(1, '한국어 라벨을 입력하세요.'),
    en: optionalLabel,
    ja: optionalLabel,
    zh: optionalLabel,
    zhTw: optionalLabel,
    es: optionalLabel,
    id: optionalLabel,
  }),
  coverUri: optionalUri,
  coverLottieUri: optionalUri,
  innerLottieUri: optionalUri,
  paidInnerLottieUri: optionalUri,
  isVisible: z.boolean(),
});

export type SampleBookFormValues = z.infer<typeof sampleBookFormSchema>;

export function toFormValues(book?: AdminSampleBook): SampleBookFormValues {
  const label = Object.fromEntries(LABEL_LOCALES.map((locale) => [locale, book?.label[locale] ?? ''])) as Record<
    (typeof LABEL_LOCALES)[number],
    string
  >;
  return {
    label,
    coverUri: book?.coverUri ?? '',
    coverLottieUri: book?.coverLottieUri ?? '',
    innerLottieUri: book?.innerLottieUri ?? '',
    paidInnerLottieUri: book?.paidInnerLottieUri ?? '',
    isVisible: book?.isVisible ?? false,
  };
}

/** 빈 선택 라벨은 키를 빼고, 빈 주소는 null 로 보낸다. */
export function toSampleBookBody(values: SampleBookFormValues): SampleBookBody {
  const label: SampleBookLabel = { ko: values.label.ko.trim() };
  for (const locale of LABEL_LOCALES) {
    if (locale === 'ko') continue;
    const text = values.label[locale].trim();
    if (text) label[locale] = text;
  }
  const uris = Object.fromEntries(URI_FIELDS.map((field) => [field, values[field].trim() || null])) as Record<
    UriField,
    string | null
  >;
  return { label, ...uris, isVisible: values.isVisible };
}

/** id 를 한 칸 위(-1)나 아래(+1)로 옮긴 새 목록. 끝이거나 없는 id 면 그대로 돌려준다. */
export function moveId(ids: number[], id: number, step: -1 | 1): number[] {
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
