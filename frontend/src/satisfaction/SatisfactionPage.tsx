import { useState } from "react";
import { useParams } from "react-router";
import type { Satisfaction } from "../api";
import { Button } from "../components/Button";
import { Message } from "../components/Message";
import { Stars } from "../components/Stars";
import { isNotFound, useSatisfaction } from "./queries";
import { RatingForm } from "./RatingForm";
import styles from "./SatisfactionPage.module.css";

/** The page a customer opens from a link, to rate the answer to their solved ticket. */
export function SatisfactionPage() {
  const { ticketId = "" } = useParams();
  const { data, error, refetch } = useSatisfaction(ticketId);

  return (
    <main className={styles.page}>
      <div className={styles.brand}>
        <img src="/favicon.svg" alt="" width={32} height={32} />
        Accountable Support
      </div>
      {data ? (
        <div className={styles.card}>
          <Content satisfaction={data} />
        </div>
      ) : isNotFound(error) ? (
        <Message title="Ticket not found">
          <p>Check that you have the whole link, or ask the support team for a new one.</p>
        </Message>
      ) : (
        error && (
          <Message title="This page couldn't be loaded">
            <p>Try again in a moment.</p>
            <Button onClick={() => refetch()}>Try again</Button>
          </Message>
        )
      )}
    </main>
  );
}

function Content({ satisfaction }: { satisfaction: Satisfaction }) {
  const { ticket_id, subject, contact_name, is_solved, rating } = satisfaction;
  const [isChanging, setIsChanging] = useState(false);
  const isRating = is_solved && (!rating || isChanging);

  return (
    <>
      <div>
        <h1 className={styles.title}>
          {isRating
            ? "How did we do?"
            : is_solved
              ? "Thank you for your rating"
              : "We're still working on this"}
        </h1>
        <p className={styles.ticket}>
          Ticket <span className="mono">{ticket_id}</span>: {subject}
        </p>
      </div>
      {isRating ? (
        <>
          <p>
            Hello {contact_name}. Your ticket is solved, and we'd like to know what you thought of
            the answer.
          </p>
          <RatingForm
            ticketId={String(ticket_id)}
            rating={rating}
            onSaved={() => setIsChanging(false)}
          />
        </>
      ) : is_solved && rating ? (
        <>
          <div className={styles.given}>
            <Stars score={rating.score} size={30} />
            {rating.comment && <blockquote>{rating.comment}</blockquote>}
          </div>
          <div>
            <Button onClick={() => setIsChanging(true)}>Change your rating</Button>
          </div>
        </>
      ) : (
        <p>Hello {contact_name}. You can rate our answer here once your ticket is solved.</p>
      )}
    </>
  );
}
