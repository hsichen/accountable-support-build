import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  patch,
  post,
  request,
  RequestError,
  type NewEntry,
  type NewTicket,
  type Ticket,
  type TicketChanges,
  type TicketDetail,
  type TicketList,
} from "../api";

/** Every query about tickets starts with this key, so a change to a ticket can refresh them all. */
export const TICKETS_KEY = "tickets";

export function useTickets(params: URLSearchParams) {
  const query = params.toString();
  return useQuery({
    queryKey: [TICKETS_KEY, "list", query],
    queryFn: () => request<TicketList>(`/tickets?${query}`),
    placeholderData: keepPreviousData,
    // Tickets become breached as time passes, without anyone changing them
    refetchInterval: params.has("breached") ? 60_000 : false,
  });
}

export function useAddTicket() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ticket: NewTicket) => post<Ticket>("/tickets", ticket),
    onSuccess: () => client.invalidateQueries({ queryKey: [TICKETS_KEY] }),
  });
}

const detailKey = (ticketId: string) => [TICKETS_KEY, "detail", ticketId];
const detailPath = (ticketId: string) => `/tickets/${encodeURIComponent(ticketId)}`;

/** The ticket with the number in the address, or null when there isn't one. */
export function useTicket(ticketId: string) {
  return useQuery({
    queryKey: detailKey(ticketId),
    queryFn: async () => {
      try {
        return await request<TicketDetail>(detailPath(ticketId));
      } catch (error) {
        // 422 is an address that isn't a number
        if (error instanceof RequestError && [404, 422].includes(error.status)) return null;
        throw error;
      }
    },
  });
}

/** A change to one ticket. The backend answers with the whole ticket as it is now. */
function useTicketMutation<T>(
  ticketId: string,
  mutationFn: (variables: T) => Promise<TicketDetail>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    // One at a time, so two quick changes are made in the order they were chosen
    scope: { id: `ticket-${ticketId}` },
    onSuccess: (detail) => {
      client.setQueryData(detailKey(ticketId), detail);
      void client.invalidateQueries({ queryKey: [TICKETS_KEY] });
    },
  });
}

export function useAddEntry(ticketId: string) {
  return useTicketMutation(ticketId, (entry: NewEntry) =>
    post<TicketDetail>(`${detailPath(ticketId)}/entries`, entry),
  );
}

export function useChangeTicket(ticketId: string) {
  return useTicketMutation(ticketId, (changes: TicketChanges) =>
    patch<TicketDetail>(detailPath(ticketId), changes),
  );
}
