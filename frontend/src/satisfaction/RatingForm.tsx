import { Star } from "lucide-react";
import type { FormEvent } from "react";
import type { Rating } from "../api";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { useRate } from "./queries";
import styles from "./RatingForm.module.css";

/** The scores from 1 to 5, in words. */
const SCORES = ["Very poor", "Poor", "OK", "Good", "Excellent"];

interface RatingFormProps {
  ticketId: string;
  /** The rating given before, when the customer is changing it. */
  rating: Rating | null;
  onSaved: () => void;
}

export function RatingForm({ ticketId, rating, onSaved }: RatingFormProps) {
  const rate = useRate(ticketId);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rate.isPending) return;
    const data = new FormData(event.currentTarget);
    rate.mutate(
      { score: Number(data.get("score")), comment: String(data.get("comment")) },
      { onSuccess: onSaved },
    );
  }

  return (
    <form onSubmit={submit} className={styles.form}>
      <fieldset className={styles.scores}>
        <legend>Your rating</legend>
        <div className={styles.row}>
          {SCORES.map((word, index) => (
            <label key={word}>
              <input
                type="radio"
                name="score"
                aria-label={`${index + 1} out of 5, ${word}`}
                value={index + 1}
                required
                defaultChecked={rating?.score === index + 1}
              />
              <Star size={42} strokeWidth={1.5} aria-hidden />
              <span aria-hidden>{word}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Comment (optional)">
        {(id) => (
          <textarea
            id={id}
            name="comment"
            rows={4}
            maxLength={2000}
            defaultValue={rating?.comment ?? ""}
            placeholder="What went well, or what could we do better?"
          />
        )}
      </Field>
      {rate.isError && (
        <p role="alert" className={styles.problem}>
          Your rating wasn't sent. Try again in a moment.
        </p>
      )}
      <div>
        <Button type="submit" variant="primary" disabled={rate.isPending}>
          Send rating
        </Button>
      </div>
    </form>
  );
}
