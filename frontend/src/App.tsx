import { Route, Routes } from "react-router";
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
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
