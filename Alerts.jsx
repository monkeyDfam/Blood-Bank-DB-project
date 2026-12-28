import { useCallback, useEffect, useState } from "react";
import { fetchAdminAlerts, resolveAdminAlert } from "./services/apiService";

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminAlerts();
      setAlerts(data.alerts || []);
    } catch (loadError) {
      setError(`Could not load alerts: ${loadError.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleResolve = async (alertId) => {
    try {
      await resolveAdminAlert(alertId);
      await loadAlerts();
    } catch (resolveError) {
      setError(resolveError.message);
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-toolbar">
        <p className="panel-caption">
          Automatic alerts trigger whenever central blood bank or hospital stock drops below 10 units, or a request lacks stock.
        </p>
        <button type="button" className="secondary-button" onClick={loadAlerts} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && <p className="form-error panel-notice" role="alert">{error}</p>}

      {!error && !loading && alerts.length === 0 && (
        <p className="empty-state">No alerts recorded in PostgreSQL yet.</p>
      )}

      {!error && alerts.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Alert ID</th>
                <th>Scope</th>
                <th>Blood Group</th>
                <th>Severity</th>
                <th>Hospital ID</th>
                <th>Registration ID</th>
                <th>Message</th>
                <th>Created At</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((alert) => (
                <tr key={alert.alert_id} className={!alert.resolved ? "row-low" : undefined}>
                  <td>#{alert.alert_id}</td>
                  <td>{alert.hospital_id ? "Hospital" : "Central Bank"}</td>
                  <td><strong>{alert.blood_group}</strong></td>
                  <td>{alert.severity}</td>
                  <td>{alert.hospital_id ? <code>{alert.hospital_id}</code> : "—"}</td>
                  <td>{alert.registration_id ? <code>{alert.registration_id}</code> : "—"}</td>
                  <td className="notes-cell">{alert.message}</td>
                  <td>{new Date(alert.created_at).toLocaleString()}</td>
                  <td>
                    <span className={`request-status ${alert.resolved ? "status-dispatched" : "status-pending"}`}>
                      {alert.resolved ? "Resolved" : "Open"}
                    </span>
                  </td>
                  <td>
                    {!alert.resolved ? (
                      <button
                        type="button"
                        className="secondary-button table-btn"
                        onClick={() => handleResolve(alert.alert_id)}
                      >
                        Resolve
                      </button>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
