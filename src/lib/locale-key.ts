import type { Locale, LocaleWord } from '@/client/types';

/** 입력 칸 순서. 한국어가 먼저, 나머지는 기존 화면 순서. */
export const TRANSLATION_LOCALES: Locale[] = ['ko', 'en', 'ja', 'zh', 'zhTw', 'es', 'id'];

export const LOCALE_NAME: Record<Locale, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文(简体)',
  zhTw: '中文(繁體)',
  es: 'Español',
  id: 'Bahasa Indonesia',
};

export type Translations = Record<Locale, string>;

export const emptyTranslations = (): Translations => ({ ko: '', en: '', ja: '', zh: '', zhTw: '', es: '', id: '' });

/** 기존 키에 있는 글자(영문·숫자·_ . -)만 받는다. 빈 키는 null 이 아니라 따로 '필수'로 다룬다. */
const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;

export function keyFormatProblem(key: string): string | null {
  if (!key) return null;
  if (/\s/.test(key)) return '띄어쓰기 없이 입력해 주세요.';
  if (!KEY_PATTERN.test(key)) return '영문, 숫자, _ . - 만 쓸 수 있어요. 첫 글자는 영문이나 숫자예요.';
  return null;
}

/**
 * 서버 검색은 "포함"이고 DB 비교는 대소문자를 가리지 않는다.
 * 겹침 확인은 대소문자를 무시하고, 번역 불러오기는 정확히 같은 키만 쓴다.
 */
export function rowsWithKey(rows: LocaleWord[], key: string, { ignoreCase }: { ignoreCase: boolean }) {
  if (!ignoreCase) return rows.filter((r) => r.key === key);
  const lower = key.toLowerCase();
  return rows.filter((r) => r.key.toLowerCase() === lower);
}

/**
 * 고칠 때 쓸 행. 서버는 키를 대소문자 없이 찾으므로 대소문자만 다른 행도 받되,
 * 한 언어에 정확히 같은 키의 행이 있으면 그것을 쓴다.
 */
export function rowsForKey(rows: LocaleWord[], key: string): Partial<Record<Locale, LocaleWord>> {
  const exact = latestByLocale(rowsWithKey(rows, key, { ignoreCase: false }));
  const loose = latestByLocale(rowsWithKey(rows, key, { ignoreCase: true }));
  return { ...loose, ...exact };
}

/** 언어마다 가장 최근 행 하나. 서버는 같은 키·언어를 막지 않아 두 줄이 있을 수 있다. */
export function latestByLocale(rows: LocaleWord[]): Partial<Record<Locale, LocaleWord>> {
  const out: Partial<Record<Locale, LocaleWord>> = {};
  for (const row of rows) {
    const prev = out[row.locale];
    if (!prev || prev.createdAt < row.createdAt) out[row.locale] = row;
  }
  return out;
}

export function translationsFrom(rows: Partial<Record<Locale, LocaleWord>>): Translations {
  const t = emptyTranslations();
  for (const locale of TRANSLATION_LOCALES) t[locale] = rows[locale]?.value ?? '';
  return t;
}

export type TranslationWrite =
  | { kind: 'create'; locale: Locale; value: string }
  | { kind: 'update'; locale: Locale; value: string; id: number };

/**
 * 사람이 손댄 언어(edited)만 본다. 화면을 연 뒤 다국어 메뉴에서 바뀐 다른 언어를 되돌리지 않기 위해서다.
 * 빈 칸은 등록하지 않고, 이미 있는 번역을 비워도 지우지 않는다(다국어 메뉴에서 지운다).
 * 값이 같으면 보내지 않는다.
 */
export function planTranslationWrites(
  edited: Partial<Translations>,
  existing: Partial<Record<Locale, LocaleWord>>,
): TranslationWrite[] {
  const writes: TranslationWrite[] = [];
  for (const locale of TRANSLATION_LOCALES) {
    const value = (edited[locale] ?? '').trim();
    if (!value) continue;
    const row = existing[locale];
    if (!row) writes.push({ kind: 'create', locale, value });
    else if (row.value.trim() !== value) writes.push({ kind: 'update', locale, value, id: row.id });
  }
  return writes;
}
