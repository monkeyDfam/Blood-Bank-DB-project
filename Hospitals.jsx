import { useCallback, useEffect, useState } from "react";
import {
  createAdminHospital,
  deleteAdminHospital,
  fetchAdminHospitals,
  updateAdminHospital,
  updateHospitalStock,
} from "./services/apiService";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const MIN_STOCK = 10;
const INITIAL_HOSPITAL = {
  hospitalId: "",
  registrationId: "",
  hospitalName: "",
  contactNumber: "",
};

export default function Hospitals() {
  const [hospitals, setHospitals] = useState([]);
  const [newHospital, setNewHospital] = useState(INITIAL_HOSPITAL);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [stockEdit, setStockEdit] = useState({ hospitalId: "", bloodGroup: "A+", unitsAvailable: "0" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadHospitals = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminHospitals();
      setHospitals(data.hospitals || []);
    } catch (loadError) {
      setError(`Could not load hospitals: ${loadError.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHospitals();
  }, [loadHospitals]);

  const handleAddHospital = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await createAdminHospital(newHospital);
      setNewHospital(INITIAL_HOSPITAL);
      setNotice("Hospital added and saved to PostgreSQL.");
      await loadHospitals();
    } catch (addError) {
      setError(addError.message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (hospital) => {
    setEditingId(hospital.hospital_id);
    setDraft({
      registrationId: hospital.registration_id,
      hospitalName: hospital.hospital_name,
      contactNumber: hospital.contact_number || "",
    });
    setNotice("");
    setError("");
  };

  const handleSaveHospital = async (hospitalId) => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await updateAdminHospital(hospitalId, draft);
      setEditingId(null);
      setDraft(null);
      setNotice(`Hospital ${hospitalId} updated in PostgreSQL.`);
      await loadHospitals();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteHospital = async (hospitalId) => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await deleteAdminHospital(hospitalId);
      setNotice(`Deleted hospital ${hospitalId}.`);
      await loadHospitals();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveHospitalStock = async (event) => {
    event.preventDefault();
    if (!stockEdit.hospitalId) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await updateHospitalStock(stockEdit.hospitalId, {
        bloodGroup: stockEdit.bloodGroup,
        unitsAvailable: Number(stockEdit.unitsAvailable),
      });
      const unitsNum = Number(stockEdit.unitsAvailable);
      const alertHint = unitsNum < MIN_STOCK
        ? ` Alert updated because ${unitsNum} < ${MIN_STOCK} minimum units.`
        : "";
      setNotice(
        `Saved ${stockEdit.bloodGroup} stock for ${stockEdit.hospitalId}: ${unitsNum} unit(s).${alertHint}`,
      );
      await loadHospitals();
    } catch (stockError) {
      setError(stockError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-panel">
      <section className="inline-form-card">
        <h2>Add hospital</h2>
        <form className="compact-form-grid" onSubmit={handleAddHospital}>
          <input
            placeholder="Hospital ID (e.g. HOSP-101) *"
            value={newHospital.hospitalId}
            onChange={(e) => setNewHospital({ ...newHospital, hospitalId: e.target.value })}
            required
          />
          <input
            placeholder="Registration ID (e.g. REG-2026-001) *"
            value={newHospital.registrationId}
            onChange={(e) => setNewHospital({ ...newHospital, registrationId: e.target.value })}
            required
          />
          <input
            placeholder="Hospital name *"
            value={newHospital.hospitalName}
            onChange={(e) => setNewHospital({ ...newHospital, hospitalName: e.target.value })}
            required
          />
          <input
            type="tel"
            placeholder="Contact number"
            value={newHospital.contactNumber}
            onChange={(e) => setNewHospital({ ...newHospital, contactNumber: e.target.value })}
          />
          <button type="submit" className="primary-button compact-submit" disabled={busy}>
            Add hospital
          </button>
        </form>
      </section>

      <div className="admin-toolbar">
        <p className="panel-caption">
          Edit hospital details and see exactly how much blood of each group is present at each hospital (min {MIN_STOCK} units).
        </p>
        <button type="button" className="secondary-button" onClick={loadHospitals} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {notice && <p className="form-success panel-notice" role="status">{notice}</p>}
      {error && <p className="form-error panel-notice" role="alert">{error}</p>}

      {!loading && hospitals.length === 0 && (
        <p className="empty-state">No hospitals registered yet. Add one above or submit a blood request.</p>
      )}

      {hospitals.length > 0 && (
        <>
          <section className="dashboard-section">
            <h2>Hospitals list</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Hospital ID</th>
                    <th>Registration ID</th>
                    <th>Hospital Name</th>
                    <th>Contact</th>
                    <th>Total Requests</th>
                    <th>Units Sent</th>
                    <th>Current Stock</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {hospitals.map((hospital) => {
                    const isEditing = editingId === hospital.hospital_id;
                    return (
                      <tr key={hospital.hospital_id}>
                        <td><code>{hospital.hospital_id}</code></td>
                        <td>
                          {isEditing ? (
                            <input
                              className="cell-input"
                              value={draft.registrationId}
                              onChange={(e) => setDraft({ ...draft, registrationId: e.target.value })}
                            />
                          ) : (
                            <code>{hospital.registration_id}</code>
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              className="cell-input"
                              value={draft.hospitalName}
                              onChange={(e) => setDraft({ ...draft, hospitalName: e.target.value })}
                            />
                          ) : hospital.hospital_name}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              className="cell-input"
                              value={draft.contactNumber}
                              onChange={(e) => setDraft({ ...draft, contactNumber: e.target.value })}
                            />
                          ) : (hospital.contact_number || "—")}
                        </td>
                        <td>{hospital.total_requests}</td>
                        <td>{hospital.total_units_sent}</td>
                        <td><strong>{hospital.total_stock} u</strong></td>
                        <td>
                          <div className="row-actions">
                            {isEditing ? (
                              <>
                                <button type="button" className="primary-button table-btn" onClick={() => handleSaveHospital(hospital.hospital_id)} disabled={busy}>
                                  Save
                                </button>
                                <button type="button" className="secondary-button table-btn" onClick={() => setEditingId(null)} disabled={busy}>
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button type="button" className="secondary-button table-btn" onClick={() => startEdit(hospital)}>
                                  Edit
                                </button>
                                <button type="button" className="danger-button table-btn" onClick={() => handleDeleteHospital(hospital.hospital_id)} disabled={busy}>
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
          </section>

          <section className="dashboard-section">
            <h2>Blood stock present at each hospital</h2>
            <form className="inline-stock-editor" onSubmit={handleSaveHospitalStock}>
              <select
                aria-label="Select hospital"
                value={stockEdit.hospitalId}
                onChange={(e) => {
                  const nextHospitalId = e.target.value;
                  const found = hospitals.find((h) => h.hospital_id === nextHospitalId);
                  setStockEdit({
                    hospitalId: nextHospitalId,
                    bloodGroup: stockEdit.bloodGroup,
                    unitsAvailable: String(found?.stock?.[stockEdit.bloodGroup] ?? 0),
                  });
                }}
                required
              >
                <option value="">Select hospital...</option>
                {hospitals.map((h) => (
                  <option key={h.hospital_id} value={h.hospital_id}>
                    {h.hospital_id} — {h.hospital_name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Select blood group"
                value={stockEdit.bloodGroup}
                onChange={(e) => {
                  const nextGroup = e.target.value;
                  const found = hospitals.find((h) => h.hospital_id === stockEdit.hospitalId);
                  setStockEdit({
                    ...stockEdit,
                    bloodGroup: nextGroup,
                    unitsAvailable: String(found?.stock?.[nextGroup] ?? 0),
                  });
                }}
              >
                {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="Units"
                aria-label="Hospital stock units"
                value={stockEdit.unitsAvailable}
                onChange={(e) => setStockEdit({ ...stockEdit, unitsAvailable: e.target.value })}
                required
              />
              <button type="submit" className="primary-button compact-submit" disabled={busy || !stockEdit.hospitalId}>
                Save hospital stock
              </button>
            </form>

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
                    <tr key={`inv-${hospital.hospital_id}`}>
                      <td><code>{hospital.hospital_id}</code></td>
                      <td><code>{hospital.registration_id}</code></td>
                      <td>{hospital.hospital_name}</td>
                      {BLOOD_GROUPS.map((group) => {
                        const qty = hospital.stock?.[group] ?? 0;
                        const isLow = qty < MIN_STOCK;
                        return (
                          <td
                            key={group}
                            className={isLow ? "cell-low-stock" : "cell-ok-stock"}
                            title="Click to edit in form above"
                            onClick={() => setStockEdit({
                              hospitalId: hospital.hospital_id,
                              bloodGroup: group,
                              unitsAvailable: String(qty),
                            })}
                          >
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
          </section>
        </>
      )}
    </div>
  );
}
