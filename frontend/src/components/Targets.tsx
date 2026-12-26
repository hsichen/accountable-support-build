import { AlarmClock, AlarmClockOff, Check, Clock, type LucideIcon } from "lucide-react";
import type { Ticket } from "../api";
import { fullDate } from "../dates";
import { duration, targetProgress, type Target, type TargetState } from "../sla";
import { useNow } from "../useNow";
import styles from "./Targets.module.css";

const LABELS: Record<Target, string> = { reply: "Reply", solve: "Solve" };

const LOOKS: Record<TargetState, { icon: LucideIcon; style: string | undefined }> = {
  "on time": { icon: Clock, style: undefined },
  close: { icon: AlarmClock, style: styles.close },
  breached: { icon: AlarmClockOff, style: styles.late },
  met: { icon: Check, style: styles.met },
};

/** The time left to first reply to a ticket and to solve it, or how each one ended. */
export function Targets({ ticket }: { ticket: Ticket }) {
  const now = useNow();
  return (
    <dl className={styles.targets}>
      {(["reply", "solve"] as const).map((target) => {
        const { state, isRunning, left } = targetProgress(ticket, target, now);
        const { icon: Icon, style } = LOOKS[state];
        const due = target === "reply" ? ticket.reply_due_at : ticket.solve_due_at;
        const wasNeverSent = target === "reply" && !isRunning && !ticket.first_answered_at;

        let text = `${duration(left)} left`;
        if (state === "breached") text = `Breached by ${duration(left)}`;
        else if (state === "met") text = wasNeverSent ? "No reply" : "Met";

        return (
          <div key={target}>
            <dt>{LABELS[target]}</dt>
            <dd
              className={state === "breached" && isRunning ? styles.breached : style}
              title={`Due ${fullDate(due)}`}
            >
              <Icon size={13} aria-hidden />
              {text}
              {state === "close" && <span className="visually-hidden">, close to its target</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
