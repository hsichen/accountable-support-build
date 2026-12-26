import { Route, Routes } from "react-router";
import { ArticleListPage } from "./articles/ArticleListPage";
import { ArticlePage } from "./articles/ArticlePage";
import { EditArticlePage, NewArticlePage } from "./articles/ArticleEditorPages";
import { Layout } from "./components/Layout";
import { NotFoundPage } from "./components/NotFoundPage";
import { DashboardPage } from "./dashboard/DashboardPage";
import { TicketListPage } from "./tickets/TicketListPage";
import { TicketPage } from "./tickets/TicketPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TicketListPage />} />
        <Route path="tickets/:ticketId" element={<TicketPage />} />
        <Route path="articles" element={<ArticleListPage />} />
        <Route path="articles/new" element={<NewArticlePage />} />
        <Route path="articles/:articleId" element={<ArticlePage />} />
        <Route path="articles/:articleId/edit" element={<EditArticlePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
