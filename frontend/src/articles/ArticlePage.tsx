import { ArrowLeft, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import type { Article } from "../api";
import { StatusBadge } from "../components/Badges";
import { Button, ButtonLink } from "../components/Button";
import { Message } from "../components/Message";
import { TicketLink } from "../tickets/TicketLink";
import { ArticleBody } from "./ArticleBody";
import styles from "./ArticlePage.module.css";
import { isNotFound, useArticle } from "./queries";
import { Updated } from "./Updated";

/** Loads the article in the page's address, or says why it can't. */
export function LoadArticle({ children }: { children: (article: Article) => ReactNode }) {
  const { articleId = "" } = useParams();
  const { data, error, refetch } = useArticle(articleId);
  if (data) return children(data);
  if (isNotFound(error)) {
    return (
      <Message title="Article not found">
        <p>
          It isn't in <Link to="/articles">the knowledge base</Link>.
        </p>
      </Message>
    );
  }
  if (error) {
    return (
      <Message title="The article couldn't be loaded">
        <p>Check that Support is still running, then try again.</p>
        <Button onClick={() => refetch()}>Try again</Button>
      </Message>
    );
  }
  return null;
}

export function ArticlePage() {
  return <LoadArticle>{(article) => <ArticleView article={article} />}</LoadArticle>;
}

function ArticleView({ article }: { article: Article }) {
  return (
    <>
      <Link to="/articles" className={styles.back}>
        <ArrowLeft size={16} aria-hidden />
        Knowledge base
      </Link>
      <div className={styles.columns}>
        <article className={styles.panel}>
          <div className={styles.heading}>
            <div>
              <p className={styles.category}>{article.category}</p>
              <h1>{article.title}</h1>
              <p className={styles.secondary}>
                <Updated at={article.updated_at} />
              </p>
            </div>
            <ButtonLink to={`/articles/${article.id}/edit`}>
              <Pencil size={16} aria-hidden />
              Edit
            </ButtonLink>
          </div>
          <ArticleBody body={article.body} />
        </article>

        <section className={styles.panel} aria-labelledby="linked-tickets">
          <h2 id="linked-tickets">
            Linked tickets <span className="mono">{article.tickets.length}</span>
          </h2>
          {article.tickets.length === 0 ? (
            <p className={styles.secondary}>No tickets use this article yet.</p>
          ) : (
            <ul className={styles.tickets}>
              {article.tickets.map((ticket) => (
                <li key={ticket.id}>
                  <TicketLink id={ticket.id} className={styles.subject}>
                    {ticket.subject}
                  </TicketLink>
                  <p className={styles.secondary}>
                    <span className="mono">{ticket.id}</span> {ticket.organization.name}
                  </p>
                  <StatusBadge status={ticket.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
