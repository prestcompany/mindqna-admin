import client from './@base';
import { CreateLocaleParams, LocaleWord, QueryResultWithPagination } from './types';

export async function getLocales(page: number, locale?: string[], key?: string, value?: string) {
  const res = await client.get<QueryResultWithPagination<LocaleWord>>('/locale', { params: { page, locale, key, value } });

  return res.data;
}

/**
 * 키 하나에 붙은 번역 행 전부. 서버 검색은 "포함"이고 한 쪽 10줄이라 쪽을 넘기며 모은다.
 * 비슷한 키가 아주 많으면 maxPages 에서 멈추고 complete: false 를 돌려준다.
 * 같은 키인지 가리는 일은 부르는 쪽이 한다(rowsWithKey).
 */
export async function getLocaleRowsContaining(key: string, maxPages = 10) {
  const rows: LocaleWord[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await getLocales(page, undefined, key);
    rows.push(...res.items);
    if (page >= (res.pageInfo?.totalPage ?? 0)) return { rows, complete: true };
  }
  return { rows, complete: false };
}

export async function createLocale(params: CreateLocaleParams) {
  const { ...body } = params;

  const res = await client.post('/locale', body);

  return res.data;
}

export async function updateLocale(params: CreateLocaleParams & { id: number }) {
  const { id, ...body } = params;

  const res = await client.put(`/locale/${id}`, body);

  return res.data;
}

export async function removeLocale(id: number) {
  const res = await client.delete(`/locale/${id}`);

  return res.data;
}
