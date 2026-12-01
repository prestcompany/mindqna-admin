import { getSampleBooks } from '@/client/sample-books';
import { useQuery } from '@tanstack/react-query';

function useSampleBooks() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['sample-books'],
    queryFn: getSampleBooks,
  });

  const items = data?.items ?? [];

  return { items, isLoading, refetch };
}

export default useSampleBooks;
