import { useCallback, useEffect, useState } from "react";
import {
  assignBloodUnits,
  deleteAdminRequest,
  fetchAdminRequests,
  updateAdminRequest,
} from "./services/apiService";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

function toDateInput(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function getStatusClass(status) {
  if (status === "Dispatched") return "status-dispatched";
  if (status === "Partial") return "status-partial";
  return "status-pending";
}

export default function Requests() {
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [assignAmounts, setAssignAmounts] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminRequests({
        status: statusFilter,
        bloodGroup: groupFilter,
      });
      setRequests(data.requests || []);
    } catch (loadError) {
      setError(`Could not load blood requests: ${loadError.message}`);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, groupFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleAssign = async (event, request) => {
    event.preventDefault();
    const remaining = Math.max(0, request.units_requested - request.units_dispatched);
    const defaultValue = remaining > 0 ? remaining : 1;
    const rawValue = assignAmounts[request.request_id];
    const unitsToSend = Number(rawValue !== undefined && rawValue !== "" ? rawValue : defaultValue);

    if (!Number.isInteger(unitsToSend) || unitsToSend < 1) {
      setError("Enter a valid positive whole number of units to send.");
      return;
    }

    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await assignBloodUnits(request.request_id, unitsToSend);
      setAssignAmounts((prev) => ({ ...prev, [request.request_id]: "" }));
      setNotice(
        `Assigned and sent ${unitsToSend} unit(s) of ${request.blood_group} to ${request.hospital_id} (Dispatch #${result.dispatch.dispatch_id}). Request status: ${result.request.status}. Central bank remaining: ${result.remainingCentralStock} unit(s).`,
      );
      await loadRequests();
    } catch (assignError) {
      setError(assignError.message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (request) => {
    setEditingId(request.request_id);
    setDraft({
      bloodGroup: request.blood_group,
      unitsRequested: String(request.units_requested),
      contactNumber: request.contact_number,
      neededBy: toDateInput(request.needed_by),
      status: request.status,
      notes: request.notes || "",
    });
    setNotice("");
    setError("");
  };

  const handleSave = async (requestId) => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await updateAdminRequest(requestId, {
        ...draft,
        unitsRequested: Number(draft.unitsRequested),
      });
      setEditingId(null);
      setDraft(null);
      setNotice(`Request #${requestId} updated in PostgreSQL.`);
      await loadRequests();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (requestId) => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await deleteAdminRequest(requestId);
      setNotice(`Deleted request #${requestId}.`);
      await loadRequests();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-toolbar">
        <div className="toolbar-filters">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Partial">Partial</option>
            <option value="Dispatched">Dispatched</option>
          </select>
          <select
            aria-label="Filter by blood group"
            value={groupFilter}
            onChange={(event) => setGroupFilter(event.target.value)}
          >
            <option value="">All blood groups</option>
            {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
          </select>
        </div>
        <button type="button" className="secondary-button" onClick={loadRequests} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {notice && <p className="form-success panel-notice" role="status">{notice}</p>}
      {error && <p className="form-error panel-notice" role="alert">{error}</p>}

      {!error && !loading && requests.length === 0 && (
        <p className="empty-state">No blood requests match the selected filters.</p>
      )}

      {!error && requests.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Hospital ID</th>
                <th>Registration ID</th>
                <th>Hospital Name</th>
                <th>Blood Group</th>
                <th>Req.</th>
                <th>Sent</th>
                <th>Assign Units to Send</th>
                <th>Status</th>
                <th>Needed By</th>
                <th>Contact</th>
                <th>Last Dispatch</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => {
                const isEditing = editingId === request.request_id;
                const remaining = Math.max(0, request.units_requested - request.units_dispatched);
                return (
                  <tr key={request.request_id}>
                    <td>#{request.request_id}</td>
                    <td><code>{request.hospital_id}</code></td>
                    <td><code>{request.registration_id}</code></td>
                    <td>{request.hospital_name}</td>
                    <td>
                      {isEditing ? (
                        <select
                          className="cell-input"
                          value={draft.bloodGroup}
                          onChange={(e) => setDraft({ ...draft, bloodGroup: e.target.value })}
                        >
                          {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                        </select>
                      ) : <strong>{request.blood_group}</strong>}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="number"
                          min="1"
                          className="cell-input cell-input-num"
                          value={draft.unitsRequested}
                          onChange={(e) => setDraft({ ...draft, unitsRequested: e.target.value })}
                        />
                      ) : request.units_requested}
                    </td>
                    <td><strong>{request.units_dispatched}</strong></td>
                    <td>
                      <form className="restock-form restock-form-inline" onSubmit={(e) => handleAssign(e, request)}>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          placeholder={remaining > 0 ? String(remaining) : "units"}
                          aria-label={`Units to send for request ${request.request_id}`}
                          value={assignAmounts[request.request_id] ?? ""}
                          onChange={(e) => setAssignAmounts({ ...assignAmounts, [request.request_id]: e.target.value })}
                        />
                        <button type="submit" className="primary-button restock-button" disabled={busy}>
                          Send
                        </button>
                      </form>
                    </td>
                    <td>
                      {isEditing ? (
                        <select
                          className="cell-input"
                          value={draft.status}
                          onChange={(e) => setDraft({ ...draft, status: e.target.value })}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Partial">Partial</option>
                          <option value="Dispatched">Dispatched</option>
                        </select>
                      ) : (
                        <span className={`request-status ${getStatusClass(request.status)}`}>
                          {request.status}
                        </span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="date"
                          className="cell-input"
                          value={draft.neededBy}
                          onChange={(e) => setDraft({ ...draft, neededBy: e.target.value })}
                        />
                      ) : formatDate(request.needed_by)}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          className="cell-input"
                          value={draft.contactNumber}
                          onChange={(e) => setDraft({ ...draft, contactNumber: e.target.value })}
                        />
                      ) : request.contact_number}
                    </td>
                    <td>{formatDateTime(request.dispatched_at)}</td>
                    <td className="notes-cell">
                      {isEditing ? (
                        <input
                          className="cell-input"
                          value={draft.notes}
                          onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                        />
                      ) : (request.notes || "—")}
                    </td>
                    <td>
                      <div className="row-actions">
                        {isEditing ? (
                          <>
                            <button type="button" className="primary-button table-btn" onClick={() => handleSave(request.request_id)} disabled={busy}>
                              Save
                            </button>
                            <button type="button" className="secondary-button table-btn" onClick={() => setEditingId(null)}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="secondary-button table-btn" onClick={() => startEdit(request)}>
                              Edit
                            </button>
                            <button type="button" className="danger-button table-btn" onClick={() => handleDelete(request.request_id)} disabled={busy}>
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
