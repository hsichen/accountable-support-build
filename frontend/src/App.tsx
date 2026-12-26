import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { NotFoundPage } from "./components/NotFoundPage";
import { TicketListPage } from "./tickets/TicketListPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TicketListPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
