import { useEffect, useState } from "react";
import { fetchAdminDashboard } from "./services/apiService";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchAdminDashboard()
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((loadError) => {
        if (active) setError(`Could not load dashboard: ${loadError.message}`);
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!data) return <p className="empty-state">Loading centralized database metrics...</p>;

  const { summary, stock, recentDispatches, hospitals = [] } = data;

  return (
    <div className="admin-panel">
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-value">{summary.total_units}</span>
          <span className="stat-label">Central Bank Units</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{summary.total_hospital_units}</span>
          <span className="stat-label">Units in Hospitals</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{summary.total_hospitals}</span>
          <span className="stat-label">Hospitals</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{summary.total_donors}</span>
          <span className="stat-label">Donors</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{summary.dispatched_requests}</span>
          <span className="stat-label">Auto-Dispatched</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{summary.pending_requests}</span>
          <span className="stat-label">Pending</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{summary.open_alerts}</span>
          <span className="stat-label">Open Alerts</span>
        </div>
      </div>

      <section className="dashboard-section">
        <h2>Overall blood bank stock (minimum 10 units)</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Blood Group</th>
                <th>Units Available</th>
                <th>Min Threshold</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {stock.map((row) => {
                const isLow = row.units_available < row.low_stock_threshold;
                return (
                  <tr key={row.blood_group} className={isLow ? "row-low" : undefined}>
                    <td><strong>{row.blood_group}</strong></td>
                    <td>{row.units_available}</td>
                    <td>{row.low_stock_threshold}</td>
                    <td>
                      <span className={`request-status ${isLow ? "status-pending" : "status-dispatched"}`}>
                        {isLow ? "Low stock" : "Healthy"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dashboard-section">
        <h2>Blood stock present in each hospital</h2>
        {hospitals.length === 0 ? (
          <p className="empty-state">No hospitals registered yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Hospital ID</th>
                  <th>Registration ID</th>
                  <th>Hospital Name</th>
                  {BLOOD_GROUPS.map((group) => <th key={group}>{group}</th>)}
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {hospitals.map((hospital) => (
                  <tr key={hospital.hospital_id}>
                    <td><code>{hospital.hospital_id}</code></td>
                    <td><code>{hospital.registration_id}</code></td>
                    <td>{hospital.hospital_name}</td>
                    {BLOOD_GROUPS.map((group) => {
                      const qty = hospital.stock?.[group] ?? 0;
                      return (
                        <td key={group} className={qty < 10 ? "cell-low-stock" : "cell-ok-stock"}>
                          {qty}
                        </td>
                      );
                    })}
                    <td><strong>{hospital.total_stock}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dashboard-section">
        <h2>Recent blood dispatches (admin assigned)</h2>
        {recentDispatches.length === 0 ? (
          <p className="empty-state">No blood dispatches have occurred yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dispatch ID</th>
                  <th>Request ID</th>
                  <th>Hospital ID</th>
                  <th>Registration ID</th>
                  <th>Hospital Name</th>
                  <th>Blood Group</th>
                  <th>Units Sent</th>
                  <th>Status</th>
                  <th>Dispatched At</th>
                </tr>
              </thead>
              <tbody>
                {recentDispatches.map((item) => (
                  <tr key={item.dispatch_id}>
                    <td>#{item.dispatch_id}</td>
                    <td>#{item.request_id}</td>
                    <td><code>{item.hospital_id}</code></td>
                    <td><code>{item.registration_id}</code></td>
                    <td>{item.hospital_name}</td>
                    <td><strong>{item.blood_group}</strong></td>
                    <td>{item.units_sent}</td>
                    <td>
                      <span className="request-status status-dispatched">{item.dispatch_status}</span>
                    </td>
                    <td>{new Date(item.dispatched_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
