import {
  AdminSpecialQuestion,
  SPECIAL_LOCALES,
  SpecialAnswerType,
  SpecialLocale,
  SpecialPriceCurrency,
  SpecialQuestionBody,
  SpecialText,
  SpecialTexts,
  SpecialUnlockCondition,
  SpecialVoteLabel,
} from '@/client/special-question';
import { formatKstDateTime, isoToKstInput, kstInputToIso } from '@/components/page/banner/services/banner-period';
import { z } from 'zod';

/** 서버 길이 제한. 코드포인트 기준(이모지 하나 = 1자). */
export const LIMITS = {
  title: 60,
  tag: 20,
  lockGuide: 40,
  voteLabel: 60,
  imgUri: 512,
  minVoteOptions: 2,
  maxVoteOptions: 6,
  maxPrice: 1_000_000,
  maxConditionCount: 1000,
} as const;

export const ANSWER_TYPE_LABEL: Record<SpecialAnswerType, string> = {
  text: '텍스트',
  photo: '사진',
  voice: '음성',
  vote: '보기 선택',
};

/** 재화: 무료(기간) 또는 유료(하트·별). 서버에는 이 칸이 없고, 보낼 때 기간·가격 중 쓸 것을 고르는 데만 쓴다. */
export type SpecialPricing = 'free' | 'paid';

export const CURRENCY_LABEL: Record<SpecialPriceCurrency, string> = { heart: '하트', star: '별' };

export const CONDITION_LABEL: Record<SpecialUnlockCondition['type'], string> = {
  replyCount: '답변',
  diaryCount: '일기',
};

const VOTE_KEY = /^[a-z0-9]{1,8}$/;
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const WHOLE = /^\d+$/;
const MAX_INT32 = 2_147_483_647;

/** 서버와 같게 코드포인트로 센다. */
export function codePointLength(value: string): number {
  return Array.from(value).length;
}

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

type LocaleTextValues = { title: string; tag: string; lockGuide: string };

export type VoteOptionValues = {
  key: string;
  label: Record<SpecialLocale, string>;
  /** 열린 질문에 이미 있던 선택지. key 를 바꾸거나 뺄 수 없다. */
  locked: boolean;
};

export type SpecialQuestionFormValues = {
  answerType: SpecialAnswerType;
  pricing: SpecialPricing;
  imgUri: string;
  bgColor: string;
  pointColor: string;
  texts: Record<SpecialLocale, LocaleTextValues>;
  voteOptions: VoteOptionValues[];
  /** KST `YYYY-MM-DDTHH:mm`, 빈 값 = 없음 */
  freeFrom: string;
  freeUntil: string;
  condition: 'none' | SpecialUnlockCondition['type'];
  conditionCount: string;
  priceCurrency: 'none' | SpecialPriceCurrency;
  priceAmount: string;
  premiumOnly: boolean;
  isPublished: boolean;
  /** 빈 값 = 만들 때 맨 뒤, 고칠 때 그대로 */
  sortOrder: string;
};

const localeText = z.object({ title: z.string(), tag: z.string(), lockGuide: z.string() });

const localeRecord = <T extends z.ZodTypeAny>(item: T) =>
  z.object(Object.fromEntries(SPECIAL_LOCALES.map((locale) => [locale, item])) as Record<SpecialLocale, T>);

export const specialQuestionFormSchema = z
  .object({
    answerType: z.enum(['text', 'photo', 'voice', 'vote']),
    pricing: z.enum(['free', 'paid']),
    imgUri: z.string(),
    bgColor: z.string(),
    pointColor: z.string(),
    texts: localeRecord(localeText),
    voteOptions: z.array(z.object({ key: z.string(), label: localeRecord(z.string()), locked: z.boolean() })),
    freeFrom: z.string(),
    freeUntil: z.string(),
    condition: z.enum(['none', 'replyCount', 'diaryCount']),
    conditionCount: z.string(),
    priceCurrency: z.enum(['none', 'heart', 'star']),
    priceAmount: z.string(),
    premiumOnly: z.boolean(),
    isPublished: z.boolean(),
    sortOrder: z.string(),
  })
  .superRefine((values, ctx) => {
    for (const problem of formProblems(values)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: problem.path, message: problem.message });
    }
  });

type FormProblem = { path: (string | number)[]; message: string };

/**
 * 재화 선택에 따라 실제로 보낼 값만 남긴다.
 * 유료면 무료 기간을 버리고, 무료인데 끝이 없으면 가격을 버린다(끝이 있으면 끝난 뒤 가격으로 쓴다).
 * 다른 칸은 그대로라 재화를 바꿨다 돌아와도 입력이 남는다.
 */
export function effectiveValues(values: SpecialQuestionFormValues): SpecialQuestionFormValues {
  if (values.pricing === 'paid') return { ...values, freeFrom: '', freeUntil: '' };
  if (!values.freeUntil) return { ...values, priceCurrency: 'none', priceAmount: '' };
  return values;
}

/** 서버 규칙을 화면에서 먼저 본다. 서버가 최종 판정이라 여기서 빠진 것은 서버 400 으로 돌아온다. */
export function formProblems(input: SpecialQuestionFormValues): FormProblem[] {
  const values = effectiveValues(input);
  const problems: FormProblem[] = [];
  const add = (path: (string | number)[], message: string) => problems.push({ path, message });

  const imgUri = values.imgUri.trim();
  if (!imgUri) add(['imgUri'], '이미지를 올려 주세요.');
  else if (!isHttpsUrl(imgUri)) add(['imgUri'], 'https 주소여야 합니다.');
  else if (imgUri.length > LIMITS.imgUri) add(['imgUri'], `${LIMITS.imgUri}자까지입니다.`);

  if (!HEX_COLOR.test(values.bgColor.trim())) add(['bgColor'], '#RRGGBB 로 넣어 주세요.');
  if (!HEX_COLOR.test(values.pointColor.trim())) add(['pointColor'], '#RRGGBB 로 넣어 주세요.');

  for (const locale of SPECIAL_LOCALES) {
    const text = values.texts[locale];
    const title = text.title.trim();
    const tag = text.tag.trim();
    const lockGuide = text.lockGuide.trim();
    const touched = Boolean(title || tag || lockGuide);
    const required = locale === 'ko' || values.isPublished || touched;
    const why = locale === 'ko' || touched ? '' : '공개하려면 ';
    if (required && !title) add(['texts', locale, 'title'], `${why}제목이 필요합니다.`);
    if (required && !tag) add(['texts', locale, 'tag'], `${why}태그가 필요합니다.`);
    if (codePointLength(title) > LIMITS.title) add(['texts', locale, 'title'], `${LIMITS.title}자까지입니다.`);
    if (codePointLength(tag) > LIMITS.tag) add(['texts', locale, 'tag'], `${LIMITS.tag}자까지입니다.`);
    if (codePointLength(lockGuide) > LIMITS.lockGuide) {
      add(['texts', locale, 'lockGuide'], `${LIMITS.lockGuide}자까지입니다.`);
    }
  }

  if (values.answerType === 'vote') {
    const options = values.voteOptions;
    if (options.length < LIMITS.minVoteOptions || options.length > LIMITS.maxVoteOptions) {
      add(['voteOptions'], `선택지는 ${LIMITS.minVoteOptions}–${LIMITS.maxVoteOptions}개여야 합니다.`);
    }
    const seen = new Set<string>();
    options.forEach((option, index) => {
      const key = option.key.trim();
      if (!VOTE_KEY.test(key)) add(['voteOptions', index, 'key'], '소문자·숫자 1–8자여야 합니다.');
      else if (seen.has(key)) add(['voteOptions', index, 'key'], '다른 선택지와 key 가 겹칩니다.');
      seen.add(key);
      for (const locale of SPECIAL_LOCALES) {
        const label = option.label[locale].trim();
        if (!label && locale === 'ko') add(['voteOptions', index, 'label', locale], '문구가 필요합니다.');
        else if (!label && values.isPublished) {
          add(['voteOptions', index, 'label', locale], '공개하려면 필요합니다.');
        }
        if (codePointLength(label) > LIMITS.voteLabel) {
          add(['voteOptions', index, 'label', locale], `${LIMITS.voteLabel}자까지입니다.`);
        }
      }
    });
  }

  const freeFrom = values.freeFrom ? kstInputToIso(values.freeFrom) : null;
  const freeUntil = values.freeUntil ? kstInputToIso(values.freeUntil) : null;
  // 시각 칸만 지우면 값이 'YYYY-MM-DDT' 로 남는다. 그대로 두면 null 로 보내져 기간이 조용히 사라진다.
  if (values.freeFrom && !freeFrom) add(['freeFrom'], '날짜와 시각을 모두 넣어 주세요.');
  if (values.freeUntil && !freeUntil) add(['freeUntil'], '날짜와 시각을 모두 넣어 주세요.');
  if (freeFrom && freeUntil && new Date(freeFrom).getTime() >= new Date(freeUntil).getTime()) {
    add(['freeUntil'], '무료 끝은 무료 시작보다 늦어야 합니다.');
  }
  if (values.priceCurrency === 'none') {
    if (values.pricing === 'paid') add(['priceCurrency'], '하트나 별을 골라 주세요.');
    else if (freeUntil) add(['priceCurrency'], '무료 기간이 끝난 뒤 받을 재화를 골라 주세요.');
  }

  if (values.condition !== 'none') {
    const count = values.conditionCount.trim();
    if (!WHOLE.test(count) || Number(count) < 1 || Number(count) > LIMITS.maxConditionCount) {
      add(['conditionCount'], `1–${LIMITS.maxConditionCount} 사이 정수여야 합니다.`);
    }
  }

  if (values.priceCurrency !== 'none') {
    const amount = values.priceAmount.trim();
    if (!WHOLE.test(amount) || Number(amount) < 1 || Number(amount) > LIMITS.maxPrice) {
      add(['priceAmount'], `1–${LIMITS.maxPrice.toLocaleString()} 사이 정수여야 합니다.`);
    }
  }

  const sortOrder = values.sortOrder.trim();
  if (sortOrder && (!WHOLE.test(sortOrder) || Number(sortOrder) > MAX_INT32)) {
    add(['sortOrder'], `0–${MAX_INT32.toLocaleString()} 사이 정수여야 합니다.`);
  }

  return problems;
}

const emptyLocaleRecord = (): Record<SpecialLocale, string> =>
  Object.fromEntries(SPECIAL_LOCALES.map((locale) => [locale, ''])) as Record<SpecialLocale, string>;

export function emptyVoteOption(): VoteOptionValues {
  return { key: '', label: emptyLocaleRecord(), locked: false };
}

export const DEFAULT_COLORS = { bgColor: '#FFFFFF', pointColor: '#171717' } as const;

export function toFormValues(question?: AdminSpecialQuestion): SpecialQuestionFormValues {
  const opened = (question?.openedSpaceCount ?? 0) > 0;
  const texts = Object.fromEntries(
    SPECIAL_LOCALES.map((locale) => {
      const text = question?.texts[locale];
      return [locale, { title: text?.title ?? '', tag: text?.tag ?? '', lockGuide: text?.lockGuide ?? '' }];
    }),
  ) as Record<SpecialLocale, LocaleTextValues>;
  const voteOptions = question?.answerConfig?.options.map((option) => ({
    key: option.key,
    label: Object.fromEntries(SPECIAL_LOCALES.map((locale) => [locale, option.label[locale] ?? ''])) as Record<
      SpecialLocale,
      string
    >,
    locked: opened,
  })) ?? [emptyVoteOption(), emptyVoteOption()];

  const hasFreePeriod = Boolean(question?.freeFrom || question?.freeUntil);
  return {
    answerType: question?.answerType ?? 'text',
    pricing: !hasFreePeriod && question?.priceCurrency ? 'paid' : 'free',
    imgUri: question?.imgUri ?? '',
    bgColor: question?.bgColor ?? DEFAULT_COLORS.bgColor,
    pointColor: question?.pointColor ?? DEFAULT_COLORS.pointColor,
    texts,
    voteOptions,
    freeFrom: isoToKstInput(question?.freeFrom),
    freeUntil: isoToKstInput(question?.freeUntil),
    condition: question?.unlockCondition?.type ?? 'none',
    conditionCount: question?.unlockCondition ? String(question.unlockCondition.count) : '',
    priceCurrency: question?.priceCurrency ?? 'none',
    priceAmount: question?.priceAmount != null ? String(question.priceAmount) : '',
    premiumOnly: question?.premiumOnly ?? false,
    isPublished: question?.isPublished ?? false,
    sortOrder: question ? String(question.sortOrder) : '',
  };
}

/** 빈 언어·빈 lockGuide 는 키를 뺀다(빈 문자열은 서버가 400). */
function toTexts(values: SpecialQuestionFormValues): SpecialTexts {
  const pick = (locale: SpecialLocale): SpecialText | null => {
    const title = values.texts[locale].title.trim();
    const tag = values.texts[locale].tag.trim();
    const lockGuide = values.texts[locale].lockGuide.trim();
    if (!title && !tag && !lockGuide) return null;
    return lockGuide ? { title, tag, lockGuide } : { title, tag };
  };
  const texts: SpecialTexts = { ko: pick('ko') ?? { title: '', tag: '' } };
  for (const locale of SPECIAL_LOCALES) {
    if (locale === 'ko') continue;
    const text = pick(locale);
    if (text) texts[locale] = text;
  }
  return texts;
}

function toVoteLabel(label: Record<SpecialLocale, string>): SpecialVoteLabel {
  const result: SpecialVoteLabel = { ko: label.ko.trim() };
  for (const locale of SPECIAL_LOCALES) {
    if (locale === 'ko') continue;
    const text = label[locale].trim();
    if (text) result[locale] = text;
  }
  return result;
}

/** 복제: 같은 값으로 새 질문을 만든다. 비공개로 시작하고 순서는 맨 뒤, 투표 선택지는 다시 고칠 수 있다. */
export function toCopyFormValues(question: AdminSpecialQuestion): SpecialQuestionFormValues {
  return { ...toFormValues({ ...question, openedSpaceCount: 0 }), isPublished: false, sortOrder: '' };
}

/** 공개하려면 채워야 하는데 빠진 언어. 문구나 투표 선택지 문구 중 하나라도 없으면 빠진 것으로 본다. */
export function missingLocales(question: AdminSpecialQuestion): SpecialLocale[] {
  return SPECIAL_LOCALES.filter((locale) => {
    if (!question.texts[locale]) return true;
    if (question.answerType !== 'vote') return false;
    return (question.answerConfig?.options ?? []).some((option) => !option.label[locale]);
  });
}

export type SpecialQuestionFilter = 'all' | 'published' | 'unpublished' | 'missing';

export const FILTER_LABEL: Record<SpecialQuestionFilter, string> = {
  all: '전체',
  published: '공개',
  unpublished: '비공개',
  missing: '번역 빠짐',
};

export function filterQuestions(items: AdminSpecialQuestion[], filter: SpecialQuestionFilter): AdminSpecialQuestion[] {
  switch (filter) {
    case 'published':
      return items.filter((q) => q.isPublished);
    case 'unpublished':
      return items.filter((q) => !q.isPublished);
    case 'missing':
      return items.filter((q) => missingLocales(q).length > 0);
    default:
      return items;
  }
}

/**
 * 공개 중인 질문의 여는 조건(가격·무료 기간·조건·프리미엄)이 바뀌는지.
 * 예전 가격을 보던 멤버가 있을 수 있어 저장 전에 한 번 더 확인한다.
 */
export function unlockChanged(before: AdminSpecialQuestion, body: SpecialQuestionBody): boolean {
  const same = (a: string | null, b: string | null) =>
    (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);
  return (
    before.priceCurrency !== body.priceCurrency ||
    before.priceAmount !== body.priceAmount ||
    !same(before.freeFrom, body.freeFrom) ||
    !same(before.freeUntil, body.freeUntil) ||
    before.unlockCondition?.type !== body.unlockCondition?.type ||
    before.unlockCondition?.count !== body.unlockCondition?.count ||
    before.premiumOnly !== body.premiumOnly
  );
}

export function toSpecialQuestionBody(input: SpecialQuestionFormValues): SpecialQuestionBody {
  const values = effectiveValues(input);
  const sortOrder = values.sortOrder.trim();
  return {
    answerType: values.answerType,
    answerConfig:
      values.answerType === 'vote'
        ? {
            version: 1,
            options: values.voteOptions.map((option) => ({ key: option.key.trim(), label: toVoteLabel(option.label) })),
          }
        : null,
    imgUri: values.imgUri.trim(),
    bgColor: values.bgColor.trim().toUpperCase(),
    pointColor: values.pointColor.trim().toUpperCase(),
    texts: toTexts(values),
    freeFrom: values.freeFrom ? kstInputToIso(values.freeFrom) : null,
    freeUntil: values.freeUntil ? kstInputToIso(values.freeUntil) : null,
    unlockCondition:
      values.condition === 'none' ? null : { type: values.condition, count: Number(values.conditionCount.trim()) },
    priceCurrency: values.priceCurrency === 'none' ? null : values.priceCurrency,
    priceAmount: values.priceCurrency === 'none' ? null : Number(values.priceAmount.trim()),
    premiumOnly: values.premiumOnly,
    isPublished: values.isPublished,
    ...(sortOrder ? { sortOrder: Number(sortOrder) } : {}),
  };
}

type UnlockFields = Pick<
  AdminSpecialQuestion,
  'freeFrom' | 'freeUntil' | 'unlockCondition' | 'priceCurrency' | 'priceAmount' | 'premiumOnly'
>;

/**
 * 여는 조건을 사람이 읽는 줄로. 서버 판정(설계 4절)과 같은 뜻으로 쓴다:
 * 가격만 있으면 유료 전용, 무료 경로(기간·조건, 또는 가격 없음)가 있으면 무료, 둘 다면 무료 전에 결제로도 열 수 있다.
 * 끝 시각이 지난 무료 기간은 더는 무료 경로가 아니다.
 */
export function describeUnlock(question: UnlockFields, now: Date): string[] {
  const price =
    question.priceCurrency && question.priceAmount != null
      ? `${CURRENCY_LABEL[question.priceCurrency]} ${question.priceAmount.toLocaleString()}`
      : null;
  const ended = question.freeUntil != null && new Date(question.freeUntil).getTime() <= now.getTime();

  const free: string[] = [];
  if (question.freeFrom) free.push(`${formatKstDateTime(question.freeFrom)}부터`);
  if (question.freeUntil) free.push(`${formatKstDateTime(question.freeUntil)}까지`);
  if (question.unlockCondition) {
    free.push(`${CONDITION_LABEL[question.unlockCondition.type]} ${question.unlockCondition.count}개`);
  }

  const lines: string[] = [];
  if (ended) lines.push(`무료 기간 끝남 (${formatKstDateTime(question.freeUntil)})`);
  else if (!price && free.length === 0) lines.push(question.premiumOnly ? '무료' : '완전 무료');
  else if (free.length > 0) lines.push(`무료: ${free.join(', ')}`);
  if (price) lines.push(free.length > 0 && !ended ? `결제로도 열림: ${price}` : `유료: ${price}`);
  if (question.premiumOnly) lines.push('프리미엄 전용');
  return lines;
}

/** 폼 값으로 describeUnlock 을 부른다. 아직 틀린 칸은 없는 것으로 본다. */
export function describeFormUnlock(input: SpecialQuestionFormValues, now: Date): string[] {
  const values = effectiveValues(input);
  const amount = values.priceAmount.trim();
  // 유료인데 가격이 아직 비면 "완전 무료"로 보이지 않게 한다.
  if (values.pricing === 'paid' && (values.priceCurrency === 'none' || !WHOLE.test(amount))) {
    return ['유료: 가격을 정하면 여기에 보입니다.'];
  }
  const count = values.conditionCount.trim();
  return describeUnlock(
    {
      freeFrom: values.freeFrom ? kstInputToIso(values.freeFrom) : null,
      freeUntil: values.freeUntil ? kstInputToIso(values.freeUntil) : null,
      unlockCondition:
        values.condition !== 'none' && WHOLE.test(count) ? { type: values.condition, count: Number(count) } : null,
      priceCurrency: values.priceCurrency !== 'none' && WHOLE.test(amount) ? values.priceCurrency : null,
      priceAmount: values.priceCurrency !== 'none' && WHOLE.test(amount) ? Number(amount) : null,
      premiumOnly: values.premiumOnly,
    },
    now,
  );
}

export type ServerProblem = { field: string; text: string };

/** 서버 문제 줄의 칸 이름(첫 `:` 앞의 첫 토막)을 화면 이름으로. */
export const SERVER_FIELD_LABEL: Record<string, string> = {
  answerType: '답변 유형',
  answerConfig: '선택지',
  imgUri: '상단 이미지',
  bgColor: '배경 키컬러',
  pointColor: '포인트 색',
  texts: '문구',
  freeFrom: '무료 시작',
  freeUntil: '무료 끝',
  price: '가격',
  unlockCondition: '무료 조건',
  sortOrder: '순서',
  isPublished: '공개',
};

/**
 * 서버 규칙 검사 400 은 `code` 가 있고, `message` 에 문제를 줄바꿈으로 이어 붙인다. 줄마다 칸 이름으로 시작한다.
 * 칸 이름 뒤 세부 경로와 문구는 바뀔 수 있어 줄 전체를 그대로 보여 준다.
 * 본문 모양 오류(nestia 기본 400)는 `code` 가 없어 null 을 돌려준다 — 그때는 메시지를 토스트로 보인다.
 */
export function serverRuleProblems(err: unknown): ServerProblem[] | null {
  const response = (err as { response?: { status?: unknown; data?: { code?: unknown; message?: unknown } } })?.response;
  if (response?.status !== 400 || typeof response.data?.code !== 'number') return null;
  const message = response.data.message;
  if (typeof message !== 'string') return null;
  const problems = message
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const colon = line.indexOf(':');
      const field = colon < 0 ? '' : line.slice(0, colon).split('.')[0].trim();
      return { field, text: line };
    });
  return problems.length > 0 ? problems : null;
}
