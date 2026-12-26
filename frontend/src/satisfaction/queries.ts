import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { put, request, RequestError, type NewRating, type Satisfaction } from "../api";
import { TICKETS_KEY } from "../tickets/queries";

const keyFor = (ticketId: string) => [TICKETS_KEY, "satisfaction", ticketId];
const pathFor = (ticketId: string) => `/satisfaction/${encodeURIComponent(ticketId)}`;

/** Whether the backend said there's no such ticket, rather than failing to answer. */
export function isNotFound(error: Error | null): boolean {
  return error instanceof RequestError && (error.status === 404 || error.status === 422);
}

export function useSatisfaction(ticketId: string) {
  return useQuery({
    queryKey: keyFor(ticketId),
    queryFn: () => request<Satisfaction>(pathFor(ticketId)),
    retry: (failures, error) => !isNotFound(error) && failures < 3,
  });
}

export function useRate(ticketId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (rating: NewRating) => put<Satisfaction>(pathFor(ticketId), rating),
    onSuccess: (saved) => {
      client.setQueryData(keyFor(ticketId), saved);
      return client.invalidateQueries({ queryKey: [TICKETS_KEY] });
    },
  });
}
