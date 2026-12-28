import { useCallback, useEffect, useState } from "react";
import { fetchAdminStock, restockBloodGroup, updateAdminStock } from "./services/apiService";

export default function Stock() {
  const [stock, setStock] = useState([]);
  const [amounts, setAmounts] = useState({});
  const [editingGroup, setEditingGroup] = useState(null);
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyGroup, setBusyGroup] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadStock = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminStock();
      setStock(data.stock || []);
    } catch (loadError) {
      setError(`Could not load stock: ${loadError.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStock();
  }, [loadStock]);

  const handleRestock = async (event, bloodGroup) => {
    event.preventDefault();
    const units = Number(amounts[bloodGroup] || 0);
    if (!Number.isInteger(units) || units < 1) return;

    setBusyGroup(bloodGroup);
    setNotice("");
    setError("");
    try {
      const result = await restockBloodGroup({ bloodGroup, units });
      setAmounts((prev) => ({ ...prev, [bloodGroup]: "" }));
      const autoNote = result.autoDispatchedCount > 0
        ? ` Automatically dispatched ${result.autoDispatchedCount} pending request(s)!`
        : "";
      setNotice(
        `Added ${units} unit(s) to ${bloodGroup}. Available now: ${result.stock.units_available}.${autoNote}`,
      );
      await loadStock();
    } catch (restockError) {
      setError(restockError.message);
    } finally {
      setBusyGroup("");
    }
  };

  const startEdit = (item) => {
    setEditingGroup(item.blood_group);
    setDraft({
      unitsAvailable: String(item.units_available),
      lowStockThreshold: String(item.low_stock_threshold),
    });
    setNotice("");
    setError("");
  };

  const handleSave = async (bloodGroup) => {
    setBusyGroup(bloodGroup);
    setNotice("");
    setError("");
    try {
      const result = await updateAdminStock(bloodGroup, {
        unitsAvailable: Number(draft.unitsAvailable),
        lowStockThreshold: Number(draft.lowStockThreshold),
      });
      setEditingGroup(null);
      setDraft(null);
      const autoNote = result.autoDispatchedCount > 0
        ? ` Automatically dispatched ${result.autoDispatchedCount} pending request(s)!`
        : "";
      const alertNote = result.stock.units_available < result.stock.low_stock_threshold
        ? ` Low-stock alert active (< ${result.stock.low_stock_threshold} units).`
        : "";
      setNotice(`Saved ${bloodGroup} stock: ${result.stock.units_available} units (min: ${result.stock.low_stock_threshold}).${autoNote}${alertNote}`);
      await loadStock();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusyGroup("");
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-toolbar">
        <p className="panel-caption">
          Overall blood bank stock. Any blood group below its minimum threshold (10 units) automatically raises a Low Stock alert.
        </p>
        <button type="button" className="secondary-button" onClick={loadStock} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {notice && <p className="form-success panel-notice" role="status">{notice}</p>}
      {error && <p className="form-error panel-notice" role="alert">{error}</p>}

      {!error && stock.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Blood Group</th>
                <th>Units Available</th>
                <th>Min Threshold</th>
                <th>Pending Req.</th>
                <th>Pending Units</th>
                <th>Status</th>
                <th>Edit / Save</th>
                <th>Quick Restock</th>
              </tr>
            </thead>
            <tbody>
              {stock.map((item) => {
                const isLow = item.units_available < item.low_stock_threshold;
                const isEditing = editingGroup === item.blood_group;
                return (
                  <tr key={item.blood_group} className={isLow ? "row-low" : undefined}>
                    <td><strong>{item.blood_group}</strong></td>
                    <td>
                      {isEditing ? (
                        <input
                          type="number"
                          min="0"
                          step="1"
                          className="cell-input cell-input-num"
                          value={draft.unitsAvailable}
                          onChange={(e) => setDraft({ ...draft, unitsAvailable: e.target.value })}
                        />
                      ) : (
                        <strong>{item.units_available}</strong>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="number"
                          min="0"
                          step="1"
                          className="cell-input cell-input-num"
                          value={draft.lowStockThreshold}
                          onChange={(e) => setDraft({ ...draft, lowStockThreshold: e.target.value })}
                        />
                      ) : item.low_stock_threshold}
                    </td>
                    <td>{item.pending_count}</td>
                    <td>{item.pending_units}</td>
                    <td>
                      <span className={`request-status ${isLow ? "status-pending" : "status-dispatched"}`}>
                        {isLow ? "Low stock" : "Healthy"}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        {isEditing ? (
                          <>
                            <button type="button" className="primary-button table-btn" onClick={() => handleSave(item.blood_group)} disabled={busyGroup === item.blood_group}>
                              Save
                            </button>
                            <button type="button" className="secondary-button table-btn" onClick={() => setEditingGroup(null)}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button type="button" className="secondary-button table-btn" onClick={() => startEdit(item)}>
                            Edit
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <form className="restock-form restock-form-inline" onSubmit={(event) => handleRestock(event, item.blood_group)}>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          placeholder="+ units"
                          aria-label={`Add units for ${item.blood_group}`}
                          value={amounts[item.blood_group] || ""}
                          onChange={(event) => setAmounts({ ...amounts, [item.blood_group]: event.target.value })}
                          required
                        />
                        <button type="submit" className="primary-button restock-button" disabled={busyGroup === item.blood_group}>
                          Add
                        </button>
                      </form>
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
