/** The dashboard's charts. Each is a panel of its own that can be shown as a table. */
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { ChartCard, type Series } from "./ChartCard";
import styles from "./charts.module.css";
import { ChartTooltip, type TooltipLine } from "./ChartTooltip";
import { duration, plural, weekLabel } from "./format";
import type { PriorityTimes, Week } from "./queries";

const HEIGHT = 270;
const GRID = "#e1e9eb";
const HOVERED = { stroke: "none", fill: "#073b4c", fillOpacity: 0.05 };
const AXIS = {
  axisLine: false,
  tickLine: false,
  tick: { fill: "#4a6b77", fontSize: 12.5 },
} as const;
/** A figure written on the chart. */
const VALUE = { fill: "#073b4c", fontSize: 13, fontWeight: 600 } as const;
const WEEK_AXIS = {
  ...AXIS,
  dataKey: "start",
  tickFormatter: weekLabel,
  tickMargin: 8,
  minTickGap: 14,
  interval: "equidistantPreserveEnd",
} as const;

/** What a hovered week's tooltip shows. */
function weekTooltip(lines: (week: Week) => TooltipLine[]) {
  return ({ active, payload }: { active?: boolean; payload?: readonly { payload?: Week }[] }) => {
    const week = payload?.[0]?.payload;
    if (!active || !week) return null;
    return <ChartTooltip title={`Week of ${weekLabel(week.start)}`} lines={lines(week)} />;
  };
}

interface WeekBars {
  name: string;
  color: string;
  count: (week: Week) => number;
}

/** Two counts for each week, side by side or stacked. */
function WeeklyBars({
  title,
  subtitle,
  bars,
  weeks,
  isStacked = false,
}: {
  title: string;
  subtitle: string;
  bars: [WeekBars, WeekBars];
  weeks: Week[];
  isStacked?: boolean;
}) {
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      legend={bars}
      table={{
        headings: ["Week of", ...bars.map((bar) => bar.name)],
        rows: weeks.map((week) => [
          weekLabel(week.start),
          ...bars.map((bar) => String(bar.count(week))),
        ]),
      }}
    >
      <ResponsiveContainer width="100%" height={HEIGHT}>
        <BarChart aria-label={title} data={weeks} barGap={2} barCategoryGap="22%" margin={{ left: -24, right: 4 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis {...WEEK_AXIS} />
          <YAxis {...AXIS} allowDecimals={false} />
          <Tooltip
            cursor={HOVERED}
            content={weekTooltip((week) =>
              bars.map(({ name, color, count }) => ({ name, color, value: String(count(week)) })),
            )}
          />
          {bars.map((bar, index) => (
            <Bar
              key={bar.name}
              name={bar.name}
              dataKey={bar.count}
              fill={bar.color}
              stackId={isStacked ? "all" : undefined}
              maxBarSize={isStacked ? 24 : 16}
              radius={isStacked && index === 0 ? 0 : [4, 4, 0, 0]}
              // The gap between stacked bars
              stroke={isStacked ? "#ffffff" : undefined}
              strokeWidth={isStacked ? 2 : 0}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function VolumeChart({ weeks }: { weeks: Week[] }) {
  return (
    <WeeklyBars
      title="Ticket volume"
      subtitle="Tickets created and solved each week"
      weeks={weeks}
      bars={[
        { name: "Created", color: "var(--cerulean)", count: (week) => week.created },
        { name: "Solved", color: "var(--sea-green)", count: (week) => week.solved },
      ]}
    />
  );
}

export function BreachesChart({ weeks }: { weeks: Week[] }) {
  return (
    <WeeklyBars
      title="SLA breaches"
      subtitle="Targets missed, by the week the ticket was created"
      weeks={weeks}
      isStacked
      bars={[
        { name: "Solving", color: "var(--raspberry)", count: (week) => week.solve_breaches },
        { name: "First reply", color: "var(--marigold)", count: (week) => week.reply_breaches },
      ]}
    />
  );
}

export function SatisfactionChart({ weeks }: { weeks: Week[] }) {
  const latest = weeks.findLastIndex((week) => week.average_score !== null);
  const score = (week: Week) => week.average_score?.toFixed(1) ?? "No ratings";
  return (
    <ChartCard
      title="Satisfaction"
      subtitle="Average rating each week, from 1 to 5"
      table={{
        headings: ["Week of", "Average rating", "Ratings"],
        rows: weeks.map((week) => [weekLabel(week.start), score(week), String(week.ratings)]),
      }}
    >
      {latest === -1 ? (
        <p className={styles.empty}>No ratings yet.</p>
      ) : (
        <ResponsiveContainer width="100%" height={HEIGHT + 32}>
          <ComposedChart aria-label="Satisfaction" data={weeks} margin={{ top: 8, left: -32, right: 28 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis {...WEEK_AXIS} />
            <YAxis {...AXIS} domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} />
            <Tooltip
              cursor={{ stroke: "#4a6b77", strokeWidth: 1 }}
              content={weekTooltip((week) => [
                {
                  name: `from ${plural(week.ratings, "rating")}`,
                  value: score(week),
                  color: "var(--cerulean)",
                },
              ])}
            />
            <Area
              dataKey="average_score"
              stroke="none"
              fill="var(--cerulean)"
              fillOpacity={0.1}
              activeDot={false}
              connectNulls
            />
            <Line
              dataKey="average_score"
              stroke="var(--cerulean)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              dot={{ r: 4, fill: "var(--cerulean)", stroke: "#ffffff", strokeWidth: 2 }}
              activeDot={{ r: 6, fill: "var(--cerulean)", stroke: "#ffffff", strokeWidth: 2 }}
              connectNulls
            >
              <LabelList
                valueAccessor={(_: unknown, index: number) =>
                  index === latest ? score(weeks[index]!) : undefined
                }
                position="right"
                {...VALUE}
              />
            </Line>
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

const MEDIAN: Series = { name: "Median", color: "var(--sea-green)" };
const TARGET: Series = { name: "Target", color: "var(--midnight)", mark: "line" };

interface Times {
  priority: string;
  median: number | null;
  target: number;
  count: number;
}

/** How far a row reaches: to its target, or past it when the median is late. */
const reach = ({ median, target }: Times) => Math.max(median ?? 0, target);

function TimesChart({ title, times, counted }: { title: string; times: Times[]; counted: string }) {
  function targetLine({ x, y, width, height, index }: BarShapeProps) {
    const row = times[index]!;
    const end = x + width * (row.target / reach(row));
    return <rect x={end - 1.5} y={y - 5} width={3} height={height + 10} rx={1.5} fill={TARGET.color} />;
  }

  return (
    <div className={styles.times}>
      <h3>{title}</h3>
      <ResponsiveContainer width="100%" height={HEIGHT - 28}>
        <BarChart aria-label={title} data={times} layout="vertical" margin={{ top: 4, right: 74, bottom: 4 }}>
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          {/* The two bars share a row, so each needs an axis of its own */}
          <YAxis
            type="category"
            dataKey="priority"
            width={92}
            axisLine={false}
            tickLine={false}
            tick={({ x, y, index }) => (
              <text x={x} y={y} textAnchor="end" fontSize={12.5} fill="#4a6b77">
                <tspan {...VALUE}>{times[index]!.priority}</tspan>
                <tspan x={x} dy={16}>
                  target {duration(times[index]!.target)}
                </tspan>
              </text>
            )}
          />
          <YAxis type="category" dataKey="priority" yAxisId="target" hide />
          <Tooltip
            cursor={HOVERED}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Times | undefined;
              if (!active || !row) return null;
              const median = row.median === null ? "None yet" : duration(row.median);
              return (
                <ChartTooltip
                  title={`${row.priority}, ${plural(row.count, "ticket")} ${counted}`}
                  lines={[
                    { name: "median", value: median, color: MEDIAN.color },
                    { name: "target", value: duration(row.target), color: "var(--sea-mist)" },
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="median" fill={MEDIAN.color} barSize={20} radius={[0, 4, 4, 0]} />
          {/* Draws only the target's line, and puts the label clear of both the line and the bar */}
          <Bar dataKey={reach} yAxisId="target" barSize={20} shape={targetLine}>
            <LabelList
              valueAccessor={(_: unknown, index: number) => {
                const median = times[index]!.median;
                return median === null ? "None yet" : duration(median);
              }}
              position="right"
              offset={10}
              {...VALUE}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TimesCharts({ priorities }: { priorities: PriorityTimes[] }) {
  const taken = (hours: number | null) => (hours === null ? "None yet" : duration(hours));
  return (
    <ChartCard
      title="Time to reply and to solve"
      subtitle="Median for each priority, against its target"
      legend={[MEDIAN, TARGET]}
      table={{
        headings: ["Priority", "First reply", "Target", "Solved", "Target to solve"],
        rows: priorities.map((row) => [
          row.priority,
          taken(row.median_reply_hours),
          duration(row.reply_target_hours),
          taken(row.median_solve_hours),
          duration(row.solve_target_hours),
        ]),
      }}
    >
      <div className={styles.pair}>
        <TimesChart
          title="First reply"
          counted="answered"
          times={priorities.map((row) => ({
            priority: row.priority,
            median: row.median_reply_hours,
            target: row.reply_target_hours,
            count: row.answered,
          }))}
        />
        <TimesChart
          title="Solved"
          counted="solved"
          times={priorities.map((row) => ({
            priority: row.priority,
            median: row.median_solve_hours,
            target: row.solve_target_hours,
            count: row.solved,
          }))}
        />
      </div>
    </ChartCard>
  );
}
