import { Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Button, ButtonLink } from "../components/Button";
import { Message } from "../components/Message";
import { SearchBox } from "../components/SearchBox";
import styles from "./ArticleListPage.module.css";
import { useArticles } from "./queries";
import { Updated } from "./Updated";

export function ArticleListPage() {
  // The search and category are kept in the page's address
  const [params, setParams] = useSearchParams();
  const { data, isError, refetch } = useArticles(params);
  const chosen = params.get("category") ?? "";
  const total = data?.categories.reduce((sum, { count }) => sum + count, 0);

  function change(name: "search" | "category", value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  }

  const categoryButton = (label: string, category: string, count: number | undefined) => (
    <button
      key={category}
      type="button"
      aria-pressed={chosen === category}
      onClick={() => change("category", category)}
    >
      {label} <span className="mono">{count}</span>
    </button>
  );

  return (
    <>
      <div className={styles.heading}>
        <h1>Knowledge base</h1>
        <ButtonLink to="/articles/new" variant="primary">
          <Plus size={18} aria-hidden />
          New article
        </ButtonLink>
      </div>

      <div className={styles.filters}>
        <SearchBox
          label="Search articles"
          placeholder="Search help articles"
          value={params.get("search") ?? ""}
          onSearch={(search) => change("search", search)}
        />
        <div className={styles.categories} role="group" aria-label="Category">
          {categoryButton("All", "", total)}
          {data?.categories.map(({ name, count }) => categoryButton(name, name, count))}
        </div>
      </div>

      {isError ? (
        <Message title="Articles couldn't be loaded">
          <p>Check that Support is still running, then try again.</p>
          <Button onClick={() => refetch()}>Try again</Button>
        </Message>
      ) : data?.articles.length === 0 ? (
        <Message title="No articles found">
          <p>Try a different search or category, or write a new article.</p>
        </Message>
      ) : (
        <ul className={styles.articles}>
          {data?.articles.map((article) => (
            <li key={article.id} className={styles.card}>
              <p className={styles.category}>{article.category}</p>
              <h2>
                <Link to={`/articles/${article.id}`}>{article.title}</Link>
              </h2>
              <p className={styles.summary}>{article.summary}</p>
              <p className={styles.facts}>
                <Updated at={article.updated_at} />
                <span>
                  <span className="mono">{article.ticket_count}</span>{" "}
                  {article.ticket_count === 1 ? "ticket" : "tickets"}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
