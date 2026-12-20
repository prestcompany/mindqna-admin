import {
  SpecialOpenVia,
  getSpaceSpecialQuestions,
  getSpecialQuestionOpens,
  getSpecialQuestionStats,
} from '@/client/special-question';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

/** 질문 하나의 현황. 열린 탭일 때만 부른다. */
export function useSpecialQuestionStats(id: number, enabled: boolean) {
  return useQuery({
    queryKey: ['special-questions', id, 'stats'],
    queryFn: () => getSpecialQuestionStats(id),
    enabled,
  });
}

/** 질문을 연 공간 목록. 페이지를 넘길 때 앞 페이지를 그대로 두고 바꾼다. */
export function useSpecialQuestionOpens(id: number, page: number, via: SpecialOpenVia | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['special-questions', id, 'opens', via ?? 'all', page],
    queryFn: () => getSpecialQuestionOpens(id, page, via),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export const spaceSpecialQuestionsKey = (spaceId: string) => ['space-special-questions', spaceId];

/** 공간 상세 탭: 이 공간에 열린 스페셜 질문. */
export function useSpaceSpecialQuestions(spaceId: string, enabled: boolean) {
  return useQuery({
    queryKey: spaceSpecialQuestionsKey(spaceId),
    queryFn: () => getSpaceSpecialQuestions(spaceId),
    enabled: enabled && !!spaceId,
  });
}
