import client from './@base';

export type SampleBookLabel = {
  ko: string;
  en?: string;
  ja?: string;
  zh?: string;
  zhTw?: string;
  es?: string;
  id?: string;
};

export type AdminSampleBook = {
  id: number;
  label: SampleBookLabel;
  coverUri: string | null;
  coverLottieUri: string | null;
  innerLottieUri: string | null;
  paidInnerLottieUri: string | null;
  order: number;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
};

/** 고치기(PUT)는 편집 값을 통째로 바꾼다. 빠진 주소는 null 이 되므로 주소는 늘 null 까지 채워 보낸다. */
export type SampleBookBody = {
  label: SampleBookLabel;
  coverUri: string | null;
  coverLottieUri: string | null;
  innerLottieUri: string | null;
  paidInnerLottieUri: string | null;
  isVisible: boolean;
};

// 서버가 /:id 와 겹치지 않게 이름을 바꿀 수 있어 한 곳에만 둔다.
const SAMPLE_BOOK_ORDER_PATH = '/sample-books/order';

/** 숨긴 것까지 전부, order 다음 id 순. */
export async function getSampleBooks() {
  const res = await client.get<{ items: AdminSampleBook[] }>('/sample-books');

  return res.data;
}

/** 맨 뒤에 붙는다. */
export async function createSampleBook(body: SampleBookBody) {
  const res = await client.post<AdminSampleBook>('/sample-books', body);

  return res.data;
}

export async function updateSampleBook(id: number, body: SampleBookBody) {
  const res = await client.put<AdminSampleBook>(`/sample-books/${id}`, body);

  return res.data;
}

/** 실제로 지운다. */
export async function removeSampleBook(id: number) {
  const res = await client.delete(`/sample-books/${id}`);

  return res.data;
}

/** 있는 id 전부를 새 순서로. 빠지거나 남는 id 가 있으면 400. */
export async function reorderSampleBooks(ids: number[]) {
  const res = await client.put(SAMPLE_BOOK_ORDER_PATH, { ids });

  return res.data;
}
