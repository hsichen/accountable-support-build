import { useQuery } from "@tanstack/react-query";
import { request, type Priority } from "../api";
import { TICKETS_KEY } from "../tickets/queries";

export interface Summary {
  unsolved: number;
  unassigned: number;
  tickets: number;
  breached: number;
  median_reply_hours: number | null;
  answered: number;
  average_score: number | null;
  ratings: number;
}

export interface Week {
  /** The Monday, such as "2026-12-21". */
  start: string;
  created: number;
  solved: number;
  reply_breaches: number;
  solve_breaches: number;
  average_score: number | null;
  ratings: number;
}

export interface PriorityTimes {
  priority: Priority;
  reply_target_hours: number;
  median_reply_hours: number | null;
  answered: number;
  solve_target_hours: number;
  median_solve_hours: number | null;
  solved: number;
}

export interface Dashboard {
  summary: Summary;
  weeks: Week[];
  priorities: PriorityTimes[];
}

export function useDashboard() {
  return useQuery({
    queryKey: [TICKETS_KEY, "dashboard"],
    queryFn: () => request<Dashboard>("/dashboard"),
  });
}
