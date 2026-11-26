import type { QueryClient } from '@tanstack/react-query';

export function invalidateCarQueries(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    predicate: (query) => {
      const path = query.queryKey[0];
      return typeof path === 'string' && (path === '/api/cars' || path.startsWith('/api/cars/'));
    },
  });
}
