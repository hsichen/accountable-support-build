import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { post, request, type NewTicket, type Ticket, type TicketList } from "../api";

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
