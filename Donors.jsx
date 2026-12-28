import { useCallback, useEffect, useState } from "react";
import {
  createAdminDonor,
  deleteAdminDonor,
  fetchAdminDonors,
  updateAdminDonor,
} from "./services/apiService";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const INITIAL_DONOR = {
  donorName: "",
  bloodGroup: "A+",
  age: "",
  contactNumber: "",
  email: "",
  city: "",
  lastDonationDate: "",
  availability: "Available",
};

function toDateInput(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

export default function Donors() {
  const [donors, setDonors] = useState([]);
  const [newDonor, setNewDonor] = useState(INITIAL_DONOR);
  const [groupFilter, setGroupFilter] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadDonors = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminDonors({
        bloodGroup: groupFilter,
        availability: availabilityFilter,
      });
      setDonors(data.donors || []);
    } catch (loadError) {
      setError(`Could not load donors: ${loadError.message}`);
    } finally {
      setLoading(false);
    }
  }, [groupFilter, availabilityFilter]);

  useEffect(() => {
    loadDonors();
  }, [loadDonors]);

  const handleAdd = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await createAdminDonor(newDonor);
      setNewDonor(INITIAL_DONOR);
      setNotice("Donor added and saved to PostgreSQL.");
      await loadDonors();
    } catch (addError) {
      setError(addError.message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (donor) => {
    setEditingId(donor.donor_id);
    setDraft({
      donorName: donor.donor_name,
      bloodGroup: donor.blood_group,
      age: donor.age ?? "",
      contactNumber: donor.contact_number,
      email: donor.email || "",
      city: donor.city || "",
      lastDonationDate: toDateInput(donor.last_donation_date),
      availability: donor.availability,
    });
    setNotice("");
    setError("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  const handleSave = async (donorId) => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await updateAdminDonor(donorId, draft);
      setEditingId(null);
      setDraft(null);
      setNotice(`Donor #${donorId} updated in PostgreSQL.`);
      await loadDonors();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (donorId, donorName) => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await deleteAdminDonor(donorId);
      setNotice(`Deleted donor "${donorName}".`);
      await loadDonors();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-panel">
      <section className="inline-form-card">
        <h2>Add new donor</h2>
        <form className="compact-form-grid" onSubmit={handleAdd}>
          <input
            placeholder="Donor full name *"
            value={newDonor.donorName}
            onChange={(event) => setNewDonor({ ...newDonor, donorName: event.target.value })}
            required
          />
          <select
            aria-label="Donor blood group"
            value={newDonor.bloodGroup}
            onChange={(event) => setNewDonor({ ...newDonor, bloodGroup: event.target.value })}
          >
            {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
          </select>
          <input
            type="number"
            min="18"
            max="65"
            placeholder="Age (18-65)"
            value={newDonor.age}
            onChange={(event) => setNewDonor({ ...newDonor, age: event.target.value })}
          />
          <input
            type="tel"
            placeholder="Contact number *"
            value={newDonor.contactNumber}
            onChange={(event) => setNewDonor({ ...newDonor, contactNumber: event.target.value })}
            required
          />
          <input
            type="email"
            placeholder="Email (optional)"
            value={newDonor.email}
            onChange={(event) => setNewDonor({ ...newDonor, email: event.target.value })}
          />
          <input
            placeholder="City (optional)"
            value={newDonor.city}
            onChange={(event) => setNewDonor({ ...newDonor, city: event.target.value })}
          />
          <input
            type="date"
            aria-label="Last donation date"
            value={newDonor.lastDonationDate}
            onChange={(event) => setNewDonor({ ...newDonor, lastDonationDate: event.target.value })}
          />
          <select
            aria-label="Donor availability"
            value={newDonor.availability}
            onChange={(event) => setNewDonor({ ...newDonor, availability: event.target.value })}
          >
            <option value="Available">Available</option>
            <option value="Unavailable">Unavailable</option>
          </select>
          <button type="submit" className="primary-button compact-submit" disabled={busy}>
            Add donor
          </button>
        </form>
      </section>

      <div className="admin-toolbar">
        <div className="toolbar-filters">
          <select
            aria-label="Filter donors by blood group"
            value={groupFilter}
            onChange={(event) => setGroupFilter(event.target.value)}
          >
            <option value="">All blood groups</option>
            {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
          </select>
          <select
            aria-label="Filter donors by availability"
            value={availabilityFilter}
            onChange={(event) => setAvailabilityFilter(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="Available">Available</option>
            <option value="Unavailable">Unavailable</option>
          </select>
        </div>
        <button type="button" className="secondary-button" onClick={loadDonors} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {notice && <p className="form-success panel-notice" role="status">{notice}</p>}
      {error && <p className="form-error panel-notice" role="alert">{error}</p>}

      {!error && !loading && donors.length === 0 && (
        <p className="empty-state">No donors added yet. Use the form above to add donor details.</p>
      )}

      {donors.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Donor Name</th>
                <th>Blood Group</th>
                <th>Age</th>
                <th>Contact</th>
                <th>Email</th>
                <th>City</th>
                <th>Last Donation</th>
                <th>Availability</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {donors.map((donor) => {
                const isEditing = editingId === donor.donor_id;
                return (
                  <tr key={donor.donor_id}>
                    <td>#{donor.donor_id}</td>
                    <td>
                      {isEditing ? (
                        <input
                          className="cell-input"
                          value={draft.donorName}
                          onChange={(e) => setDraft({ ...draft, donorName: e.target.value })}
                        />
                      ) : (
                        <strong>{donor.donor_name}</strong>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <select
                          className="cell-input"
                          value={draft.bloodGroup}
                          onChange={(e) => setDraft({ ...draft, bloodGroup: e.target.value })}
                        >
                          {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                        </select>
                      ) : (
                        <strong>{donor.blood_group}</strong>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="number"
                          min="18"
                          max="65"
                          className="cell-input cell-input-num"
                          value={draft.age}
                          onChange={(e) => setDraft({ ...draft, age: e.target.value })}
                        />
                      ) : (donor.age ?? "—")}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          className="cell-input"
                          value={draft.contactNumber}
                          onChange={(e) => setDraft({ ...draft, contactNumber: e.target.value })}
                        />
                      ) : donor.contact_number}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="email"
                          className="cell-input"
                          value={draft.email}
                          onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                        />
                      ) : (donor.email || "—")}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          className="cell-input"
                          value={draft.city}
                          onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                        />
                      ) : (donor.city || "—")}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="date"
                          className="cell-input"
                          value={draft.lastDonationDate}
                          onChange={(e) => setDraft({ ...draft, lastDonationDate: e.target.value })}
                        />
                      ) : (donor.last_donation_date ? new Date(donor.last_donation_date).toLocaleDateString() : "—")}
                    </td>
                    <td>
                      {isEditing ? (
                        <select
                          className="cell-input"
                          value={draft.availability}
                          onChange={(e) => setDraft({ ...draft, availability: e.target.value })}
                        >
                          <option value="Available">Available</option>
                          <option value="Unavailable">Unavailable</option>
                        </select>
                      ) : (
                        <span className={`request-status ${donor.availability === "Available" ? "status-dispatched" : "status-pending"}`}>
                          {donor.availability}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions">
                        {isEditing ? (
                          <>
                            <button type="button" className="primary-button table-btn" onClick={() => handleSave(donor.donor_id)} disabled={busy}>
                              Save
                            </button>
                            <button type="button" className="secondary-button table-btn" onClick={cancelEdit} disabled={busy}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="secondary-button table-btn" onClick={() => startEdit(donor)}>
                              Edit
                            </button>
                            <button type="button" className="danger-button table-btn" onClick={() => handleDelete(donor.donor_id, donor.donor_name)} disabled={busy}>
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
