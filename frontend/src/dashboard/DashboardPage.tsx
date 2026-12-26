import type { ReactNode } from "react";
import { Button } from "../components/Button";
import { Message } from "../components/Message";
import { BreachesChart, SatisfactionChart, TimesCharts, VolumeChart } from "./charts";
import styles from "./DashboardPage.module.css";
import { duration, plural, weekLabel } from "./format";
import { useDashboard, type Summary } from "./queries";

export function DashboardPage() {
  const { data, isError, refetch } = useDashboard();
  return (
    <>
      <div className={styles.heading}>
        <h1>Dashboard</h1>
        {data && (
          <p>
            The past {data.weeks.length} weeks, from {weekLabel(data.weeks[0]!.start)} to today
          </p>
        )}
      </div>
      {isError ? (
        <Message title="The dashboard couldn't be loaded">
          <p>Check that Support is still running, then try again.</p>
          <Button onClick={() => refetch()}>Try again</Button>
        </Message>
      ) : (
        data && (
          <>
            <Figures summary={data.summary} />
            <div className={styles.charts}>
              <VolumeChart weeks={data.weeks} />
              <SatisfactionChart weeks={data.weeks} />
              <TimesCharts priorities={data.priorities} />
              <BreachesChart weeks={data.weeks} />
            </div>
          </>
        )
      )}
    </>
  );
}

function Figures({ summary }: { summary: Summary }) {
  const { median_reply_hours: reply, average_score: score } = summary;
  return (
    <dl className={styles.figures}>
      <Figure label="Unsolved now" detail={`${summary.unassigned} not assigned yet`}>
        {summary.unsolved}
      </Figure>
      <Figure
        label="Median time to first reply"
        detail={`${plural(summary.answered, "ticket")} answered`}
      >
        {reply === null ? "None yet" : duration(reply)}
      </Figure>
      <Figure
        label="Tickets past a target"
        detail={`of ${plural(summary.tickets, "ticket")} created`}
      >
        {summary.breached}
      </Figure>
      <Figure label="Average rating" detail={`out of 5, from ${plural(summary.ratings, "rating")}`}>
        {score === null ? "None yet" : score.toFixed(1)}
      </Figure>
    </dl>
  );
}

function Figure({ label, detail, children }: { label: string; detail: string; children: ReactNode }) {
  return (
    <div className={styles.figure}>
      <dt>{label}</dt>
      <dd className={styles.number}>{children}</dd>
      <dd>{detail}</dd>
    </div>
  );
}
