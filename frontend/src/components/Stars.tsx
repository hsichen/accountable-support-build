import { Star } from "lucide-react";
import styles from "./Stars.module.css";

/** A customer's score, from 1 to 5. */
export function Stars({ score, size = 15 }: { score: number; size?: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`${score} out of 5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} size={size} className={value <= score ? styles.filled : undefined} />
      ))}
    </span>
  );
}
