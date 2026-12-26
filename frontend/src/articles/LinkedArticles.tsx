import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "../components/Button";
import { Panel } from "../components/Panel";
import { SearchBox } from "../components/SearchBox";
import styles from "./LinkedArticles.module.css";
import { useArticles, useChangeLink, useLinkedArticles } from "./queries";

/** The articles linked to a ticket, with a search to link more. */
export function LinkedArticles({ ticketId }: { ticketId: number }) {
  const linked = useLinkedArticles(ticketId);
  const changeLink = useChangeLink(ticketId);
  const [isSearching, setIsSearching] = useState(false);

  return (
    <Panel title="Help articles">
      {linked.isError && <p role="alert">The linked articles couldn't be loaded.</p>}
      {linked.data?.length === 0 && <p className={styles.secondary}>No articles linked yet.</p>}
      <ul className={styles.articles} aria-label="Linked articles">
        {linked.data?.map(({ id, title, category }) => (
          <li key={id}>
            <div>
              {/* A new tab, so a half-written reply on the ticket isn't lost */}
              <Link to={`/articles/${id}`} target="_blank" title="Opens in a new tab">
                {title}
              </Link>
              <p className={styles.secondary}>{category}</p>
            </div>
            <button
              type="button"
              className={styles.remove}
              aria-label={`Unlink ${title}`}
              title="Unlink"
              disabled={changeLink.isPending}
              onClick={() => changeLink.mutate({ articleId: id, isLinked: false })}
            >
              <X size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {changeLink.isError && (
        <p role="alert" className={styles.problem}>
          The link wasn't changed. Check Support is running and try again.
        </p>
      )}

      {isSearching && linked.data && (
        <ArticleSearch
          linkedIds={linked.data.map(({ id }) => id)}
          isBusy={changeLink.isPending}
          onLink={(articleId) => changeLink.mutate({ articleId, isLinked: true })}
        />
      )}
      <Button aria-expanded={isSearching} onClick={() => setIsSearching(!isSearching)}>
        {isSearching ? (
          "Done"
        ) : (
          <>
            <Plus size={16} aria-hidden />
            Link an article
          </>
        )}
      </Button>
    </Panel>
  );
}

function ArticleSearch({
  linkedIds,
  isBusy,
  onLink,
}: {
  linkedIds: number[];
  isBusy: boolean;
  onLink: (articleId: number) => void;
}) {
  const [search, setSearch] = useState("");
  const { data, isError } = useArticles(new URLSearchParams(search ? { search } : {}));
  const found = data?.articles.filter(({ id }) => !linkedIds.includes(id));

  return (
    <div className={styles.search}>
      <SearchBox
        label="Search articles"
        placeholder="Search help articles"
        value={search}
        onSearch={setSearch}
      />
      {isError && <p role="alert">The articles couldn't be loaded.</p>}
      {found?.length === 0 && <p className={styles.secondary}>No other articles found.</p>}
      <ul className={`${styles.articles} ${styles.found}`} aria-label="Articles found">
        {found?.map(({ id, title, category }) => (
          <li key={id}>
            <div>
              <p className={styles.title}>{title}</p>
              <p className={styles.secondary}>{category}</p>
            </div>
            <Button aria-label={`Link ${title}`} disabled={isBusy} onClick={() => onLink(id)}>
              Link
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
