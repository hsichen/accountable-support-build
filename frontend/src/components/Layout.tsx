import { BookOpen, ChartColumn, Inbox, type LucideIcon } from "lucide-react";
import { NavLink, Outlet, useMatch } from "react-router";
import styles from "./Layout.module.css";

/** Add a line here when a feature has a page of its own. */
const PAGES: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/", label: "Tickets", icon: Inbox },
  { to: "/articles", label: "Knowledge base", icon: BookOpen },
  { to: "/dashboard", label: "Dashboard", icon: ChartColumn },
];

export function Layout() {
  // A ticket's page belongs to the ticket list, though its address isn't under "/"
  const isOnTicket = useMatch("/tickets/:ticketId") !== null;
  return (
    <>
      <header className={styles.bar}>
        <div className={styles.inner}>
          <NavLink to="/" className={styles.brand}>
            <img src="/favicon.svg" alt="" width={32} height={32} />
            <span>
              Accountable <span className={styles.product}>Support</span>
            </span>
          </NavLink>
          <nav aria-label="Main" className={styles.nav}>
            {PAGES.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={`${styles.link} ${to === "/" && isOnTicket ? styles.current : ""}`}
              >
                <Icon size={17} aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}
