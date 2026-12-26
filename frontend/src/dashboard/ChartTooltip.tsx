import styles from "./ChartTooltip.module.css";

export interface TooltipLine {
  name: string;
  value: string;
  color?: string;
}

/** The figures under the pointer, or at the point reached with the arrow keys. */
export function ChartTooltip({ title, lines }: { title: string; lines: TooltipLine[] }) {
  return (
    <div className={styles.tooltip}>
      <p className={styles.title}>{title}</p>
      {lines.map(({ name, value, color }) => (
        <p key={name} className={styles.line}>
          <span className={styles.key} style={{ background: color }} />
          <strong>{value}</strong>
          {name}
        </p>
      ))}
    </div>
  );
}
