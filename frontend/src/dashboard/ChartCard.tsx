import { ChartColumn, Table2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import styles from "./ChartCard.module.css";

export interface Series {
  name: string;
  color: string;
  /** The shape beside the name in the legend. A bar if left out. */
  mark?: "line";
}

interface ChartCardProps {
  title: string;
  subtitle: string;
  /** Leave out when there's only one series, as the title already names it. */
  legend?: Series[];
  /** The same figures as the chart, for anyone who'd rather read them. */
  table: { headings: string[]; rows: string[][] };
  children: ReactNode;
}

/** A panel with a chart, which can be switched to a table. */
export function ChartCard({ title, subtitle, legend, table, children }: ChartCardProps) {
  const [isTable, setIsTable] = useState(false);
  const titleId = useId();
  const Icon = isTable ? ChartColumn : Table2;
  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <div className={styles.heading}>
        <div>
          <h2 id={titleId}>{title}</h2>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        <button type="button" className={styles.toggle} onClick={() => setIsTable(!isTable)}>
          <Icon size={15} aria-hidden />
          {isTable ? "Show chart" : "Show table"}
        </button>
      </div>
      {isTable ? (
        <div className={styles.scroll}>
          <table className={styles.table} aria-labelledby={titleId}>
            <thead>
              <tr>
                {table.headings.map((heading) => (
                  <th key={heading} scope="col">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map(([name, ...values]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {values.map((value, index) => (
                    <td key={index}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {legend && (
            <ul className={styles.legend}>
              {legend.map(({ name, color, mark }) => (
                <li key={name}>
                  <span
                    className={mark === "line" ? styles.lineKey : styles.barKey}
                    style={{ background: color }}
                  />
                  {name}
                </li>
              ))}
            </ul>
          )}
          {children}
        </>
      )}
    </section>
  );
}
