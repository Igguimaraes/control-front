import { useEffect, useState } from "react";
import { api } from "../../services/api";

export default function AdminPermissions({
  users = [],
  locations = [],
  loading,
  setLoading,
  setError,
  showToast,
}) {
  const [selectedUserId, setSelectedUserId] = useState("");
  const [userLocIds, setUserLocIds] = useState([]);

  const loadUserAccess = async (userId) => {
    if (!userId) return;

    setError?.("");
    setLoading?.(true);
    try {
      const res = await api.adminGetUserLocations(userId);
      setUserLocIds(res.locationIds || []);
    } catch (e) {
      setError?.(e.message);
      setUserLocIds([]);
    } finally {
      setLoading?.(false);
    }
  };

  useEffect(() => {
    if (selectedUserId) loadUserAccess(selectedUserId);
    else setUserLocIds([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUserId]);

  const toggleLocation = (locId) => {
    setUserLocIds((prev) =>
      prev.includes(locId)
        ? prev.filter((id) => id !== locId)
        : [...prev, locId],
    );
  };

  const handleSave = async () => {
    if (!selectedUserId) return;

    setError?.("");
    setLoading?.(true);
    try {
      await api.adminSetUserLocations(selectedUserId, {
        locationIds: userLocIds,
      });

      showToast?.(
        "success",
        "Permissões salvas ✅",
        "Acesso do usuário atualizado com sucesso.",
      );
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Erro ao salvar permissões", e.message);
    } finally {
      setLoading?.(false);
    }
  };

  return (
    <div className="stack">
      <div className="field">
        <div className="label">Usuário</div>
        <select
          className="select"
          value={selectedUserId}
          onChange={(e) => setSelectedUserId(e.target.value)}
        >
          <option value="">Selecione um usuário…</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.role})
            </option>
          ))}
        </select>
        <div className="card__sub">
          Defina quais unidades o usuário pode acessar no login.
        </div>
      </div>

      {!selectedUserId ? (
        <div className="card__sub">Selecione um usuário acima.</div>
      ) : (
        <div className="card">
          <div className="card__head">
            <div className="card__title">Unidades permitidas</div>
            <div className="card__sub">{userLocIds.length} selecionada(s)</div>
          </div>

          <div className="card__body">
            <div className="stack">
              {locations.map((loc) => {
                const checked = userLocIds.includes(loc.id);
                return (
                  <label
                    key={loc.id}
                    className="card"
                    style={{
                      padding: 12,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      cursor: "pointer",
                    }}
                  >
                    <div>
                      <div className="card__title">{loc.name}</div>
                      <div className="card__sub">{loc.id}</div>
                    </div>

                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleLocation(loc.id)}
                    />
                  </label>
                );
              })}

              {locations.length === 0 ? (
                <div className="card__sub">Nenhuma unidade cadastrada.</div>
              ) : null}
            </div>

            <div className="nav" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="button button--primary"
                onClick={handleSave}
                disabled={loading}
              >
                {loading ? "Salvando..." : "Salvar permissões"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
