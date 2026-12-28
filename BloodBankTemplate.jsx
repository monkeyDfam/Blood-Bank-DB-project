import { useState } from "react";
import Alerts from "./Alerts";
import Dashboard from "./Dashboard";
import Donors from "./Donors";
import Hospitals from "./Hospitals";
import Requests from "./Requests";
import Stock from "./Stock";
import "./styles.css";

const PAGES = {
  Dashboard,
  Requests,
  Hospitals,
  Stock,
  Alerts,
  Donors,
};

export default function BloodBankTemplate({ user, onSignOut }) {
  const [page, setPage] = useState("Dashboard");
  const ActivePage = PAGES[page];

  return (
    <div className="tpl">
      <header className="admin-header">
        <span>Blood Bank Alert System</span>
        <span className="admin-account">
          {user?.name}
          <button type="button" className="admin-sign-out" onClick={onSignOut}>Sign out</button>
        </span>
      </header>
      <nav>
        {Object.keys(PAGES).map((name) => (
          <button
            key={name}
            aria-current={name === page ? "page" : undefined}
            onClick={() => setPage(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      <main>
        <h1>{page}</h1>
        <div className="box">
          <ActivePage />
        </div>
      </main>
    </div>
  );
}
