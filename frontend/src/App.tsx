import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { NotFoundPage } from "./components/NotFoundPage";
import { DashboardPage } from "./dashboard/DashboardPage";
import { SatisfactionPage } from "./satisfaction/SatisfactionPage";
import { TicketListPage } from "./tickets/TicketListPage";
import { TicketPage } from "./tickets/TicketPage";

export function App() {
  return (
    <Routes>
      {/* For customers, so it doesn't have the team's navigation */}
      <Route path="satisfaction/:ticketId" element={<SatisfactionPage />} />
      <Route element={<Layout />}>
        <Route index element={<TicketListPage />} />
        <Route path="tickets/:ticketId" element={<TicketPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
