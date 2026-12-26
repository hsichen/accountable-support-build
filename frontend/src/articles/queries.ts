import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  post,
  put,
  request,
  RequestError,
  type Article,
  type ArticleContent,
  type ArticleList,
  type ArticleSummary,
} from "../api";

/** Every query about articles starts with this key, so a change to one can refresh them all. */
export const ARTICLES_KEY = "articles";

const RETRIES = 3;

export function isNotFound(error: Error | null): boolean {
  // 422 is an address that isn't a number
  return error instanceof RequestError && [404, 422].includes(error.status);
}

export function useArticles(params: URLSearchParams) {
  const query = params.toString();
  return useQuery({
    queryKey: [ARTICLES_KEY, "list", query],
    queryFn: () => request<ArticleList>(`/articles?${query}`),
    placeholderData: keepPreviousData,
  });
}

export function useArticle(id: string) {
  return useQuery({
    queryKey: [ARTICLES_KEY, "article", id],
    queryFn: () => request<Article>(`/articles/${encodeURIComponent(id)}`),
    retry: (failures, error) => !isNotFound(error) && failures < RETRIES,
  });
}

/** Add an article, or save changes to the one with this id. */
export function useSaveArticle(id?: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (content: ArticleContent) =>
      id === undefined
        ? post<Article>("/articles", content)
        : put<Article>(`/articles/${id}`, content),
    onSuccess: (article) => {
      client.setQueryData([ARTICLES_KEY, "article", String(article.id)], article);
      return client.invalidateQueries({ queryKey: [ARTICLES_KEY] });
    },
  });
}

/** The articles linked to a ticket. */
export function useLinkedArticles(ticketId: number) {
  return useQuery({
    queryKey: [ARTICLES_KEY, "ticket", ticketId],
    queryFn: () => request<ArticleSummary[]>(`/tickets/${ticketId}/articles`),
  });
}

export function useChangeLink(ticketId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ articleId, isLinked }: { articleId: number; isLinked: boolean }) =>
      request<ArticleSummary[]>(`/tickets/${ticketId}/articles/${articleId}`, {
        method: isLinked ? "PUT" : "DELETE",
      }),
    onSuccess: (linked) => {
      client.setQueryData([ARTICLES_KEY, "ticket", ticketId], linked);
      return client.invalidateQueries({ queryKey: [ARTICLES_KEY] });
    },
  });
}
