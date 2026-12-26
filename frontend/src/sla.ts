/** Progress against a ticket's targets. The backend decides when each one is due. */
import type { Ticket } from "./api";

export type Target = "reply" | "solve";

export type TargetState =
  | "on time" // Still running
  | "close" // Still running, with little time left
  | "breached" // Past its target, whether or not it has been done since
  | "met";

export interface TargetProgress {
  state: TargetState;
  isRunning: boolean;
  /** Milliseconds left when the clock stopped, or now. Negative when late. */
  left: number;
}

/** A target is close in the last fifth of its time. */
const CLOSE_FRACTION = 5;

export function targetProgress(ticket: Ticket, target: Target, now: number): TargetProgress {
  const isReply = target === "reply";
  const created = Date.parse(ticket.created_at);
  const due = Date.parse(isReply ? ticket.reply_due_at : ticket.solve_due_at);
  // Solving a ticket that never had a reply stops both clocks
  const stopped = (isReply ? ticket.first_answered_at : null) ?? ticket.solved_at;
  const isRunning = stopped === null;
  const left = due - (isRunning ? now : Date.parse(stopped));

  let state: TargetState = "on time";
  if (left < 0) state = "breached";
  else if (!isRunning) state = "met";
  else if (left * CLOSE_FRACTION <= due - created) state = "close";
  return { state, isRunning, left };
}

/** The two largest units, such as "2d 4h" or "35m". */
export function duration(milliseconds: number): string {
  const minutes = Math.floor(Math.abs(milliseconds) / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return joined(days, "d", hours % 24, "h");
  if (hours > 0) return joined(hours, "h", minutes % 60, "m");
  return minutes > 0 ? `${minutes}m` : "under 1m";
}

function joined(large: number, largeUnit: string, small: number, smallUnit: string): string {
  return small > 0 ? `${large}${largeUnit} ${small}${smallUnit}` : `${large}${largeUnit}`;
}
