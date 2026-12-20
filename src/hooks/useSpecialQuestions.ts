import { getSpecialQuestions } from '@/client/special-question';
import { useQuery } from '@tanstack/react-query';

function useSpecialQuestions() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['special-questions'],
    queryFn: getSpecialQuestions,
  });

  const items = data?.items ?? [];

  return { items, isLoading, refetch };
}

export default useSpecialQuestions;
