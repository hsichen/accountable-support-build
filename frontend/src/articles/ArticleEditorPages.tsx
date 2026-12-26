import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import type { Article } from "../api";
import { Button, ButtonLink } from "../components/Button";
import { Field } from "../components/Field";
import styles from "./ArticleEditorPages.module.css";
import { LoadArticle } from "./ArticlePage";
import { useArticles, useSaveArticle } from "./queries";

const EVERY_ARTICLE = new URLSearchParams();

export function NewArticlePage() {
  return <ArticleEditor />;
}

export function EditArticlePage() {
  return <LoadArticle>{(article) => <ArticleEditor article={article} />}</LoadArticle>;
}

function ArticleEditor({ article }: { article?: Article }) {
  const navigate = useNavigate();
  const save = useSaveArticle(article?.id);
  const categories = useArticles(EVERY_ARTICLE).data?.categories;
  const [blank, setBlank] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name)).trim();
    const content = { title: text("title"), category: text("category"), body: text("body") };
    // The browser stops empty fields, but not ones with only spaces
    if (!content.title) return setBlank("Add a title.");
    if (!content.category) return setBlank("Add a category.");
    if (!content.body) return setBlank("Add the article's text.");
    setBlank(null);
    // Replace the form in the browser's history, so going back doesn't open it again
    save.mutate(content, {
      onSuccess: ({ id }) => navigate(`/articles/${id}`, { replace: true }),
    });
  }

  const problem =
    blank ??
    (save.isError ? "The article wasn't saved. Check Support is running and try again." : null);

  return (
    <form onSubmit={submit} className={styles.form}>
      <h1>{article ? "Edit article" : "New article"}</h1>
      <Field label="Title">
        {(id) => (
          <input
            id={id}
            name="title"
            required
            maxLength={200}
            autoComplete="off"
            defaultValue={article?.title}
          />
        )}
      </Field>
      <Field label="Category">
        {(id) => (
          <>
            <input
              id={id}
              name="category"
              required
              maxLength={60}
              autoComplete="off"
              list="article-categories"
              placeholder="Choose one, or type a new one"
              defaultValue={article?.category}
            />
            <datalist id="article-categories">
              {categories?.map(({ name }) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Text">
        {(id) => (
          <>
            <textarea
              id={id}
              name="body"
              required
              maxLength={20_000}
              rows={14}
              aria-describedby="article-text-help"
              defaultValue={article?.body}
            />
            <p id="article-text-help" className={styles.help}>
              Leave a blank line between paragraphs. Start a line with 1. and the next with 2. to
              make numbered steps.
            </p>
          </>
        )}
      </Field>
      {problem && (
        <p role="alert" className={styles.problem}>
          {problem}
        </p>
      )}
      <div className={styles.actions}>
        <ButtonLink to={article ? `/articles/${article.id}` : "/articles"} replace>
          Cancel
        </ButtonLink>
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {article ? "Save changes" : "Add article"}
        </Button>
      </div>
    </form>
  );
}
