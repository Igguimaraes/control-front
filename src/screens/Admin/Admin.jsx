import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";

import AdminLocations from "./AdminLocations";
import AdminUsers from "./AdminUsers";
import AdminPermissions from "./AdminPermissions";
import AdminTanks from "./AdminTanks";
import AdminVehicles from "./AdminVehicles";
import AdminStockIn from "./AdminStockIn";

export default function Admin({ loading, setLoading, setError, showToast }) {
  const [tab, setTab] = useState("locations"); // locations | users | access | tanks | company

  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);

  // Admin escolhe uma unidade (independente do tenant operacional)
  const [adminLocationId, setAdminLocationId] = useState(() => {
    return localStorage.getItem("adminLocationId") || "";
  });

  const company = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("company") || "null");
    } catch {
      return null;
    }
  }, []);

  const loadAll = async () => {
    setError("");
    setLoading(true);
    try {
      const [l, u] = await Promise.all([
        api.adminGetLocations(),
        api.adminGetUsers(),
      ]);
      setLocations(l.locations || []);
      setUsers(u.users || []);

      // se não tem adminLocationId, tenta setar o primeiro automaticamente
      const stored = localStorage.getItem("adminLocationId") || "";
      if (!stored && (l.locations || []).length > 0) {
        localStorage.setItem("adminLocationId", l.locations[0].id);
        setAdminLocationId(l.locations[0].id);
      }
    } catch (e) {
      setError(e.message);
      showToast?.("error", "Erro ao carregar Admin", e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdminLocationChange = (id) => {
    const value = String(id || "");
    localStorage.setItem("adminLocationId", value);
    setAdminLocationId(value);
  };

  const adminLocationName =
    locations.find((l) => l.id === adminLocationId)?.name || "—";

  return (
    <section style={{ marginTop: 16 }}>
      <div className="card">
        <div className="card__head">
          <div className="card__title">Admin</div>
          <div className="card__sub">
            Gerencie unidades, usuários, permissões e tanques.
          </div>
        </div>

        <div className="card__body">
          {/* Topbar */}
          <div className="grid grid-2" style={{ alignItems: "end" }}>
            <div className="field">
              <div className="label">Unidade ativa (Admin)</div>
              <select
                className="select"
                value={adminLocationId}
                onChange={(e) => handleAdminLocationChange(e.target.value)}
                disabled={loading || locations.length === 0}
              >
                {locations.length === 0 ? (
                  <option value="">Nenhuma unidade</option>
                ) : (
                  <>
                    <option value="">Selecione…</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </>
                )}
              </select>
              <div className="card__sub">
                Crie Véiculos, Tanque, usuários e permissões...
              </div>
            </div>

            <div className="nav" style={{ justifyContent: "flex-end" }}>
              <button
                className="button button--secondary"
                onClick={loadAll}
                disabled={loading}
                type="button"
              >
                Atualizar
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="nav" style={{ marginTop: 12, marginBottom: 12 }}>
            <button
              className={`button ${tab === "locations" ? "button--primary" : "button--secondary"}`}
              onClick={() => setTab("locations")}
              type="button"
            >
              Unidades
            </button>

            <button
              className={`button ${tab === "users" ? "button--primary" : "button--secondary"}`}
              onClick={() => setTab("users")}
              type="button"
            >
              Usuários
            </button>

            <button
              className={`button ${tab === "access" ? "button--primary" : "button--secondary"}`}
              onClick={() => setTab("access")}
              type="button"
            >
              Permissões
            </button>

            <button
              className={`button ${tab === "tanks" ? "button--primary" : "button--secondary"}`}
              onClick={() => setTab("tanks")}
              type="button"
            >
              Tanques
            </button>

            <button
              className={`button ${tab === "vehicles" ? "button--primary" : "button--secondary"}`}
              onClick={() => setTab("vehicles")}
              type="button"
            >
              Veículos
            </button>

            <button
              className={`button ${tab === "stock" ? "button--primary" : "button--secondary"}`}
              onClick={() => setTab("stock")}
              type="button"
            >
              Estoque Tanques
            </button>

            <button
              className={`button ${tab === "company" ? "button--primary" : "button--secondary"}`}
              onClick={() => setTab("company")}
              type="button"
            >
              Empresa
            </button>
          </div>

          {/* Conteúdo */}
          {tab === "locations" ? (
            <AdminLocations
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              showToast={showToast}
              onChanged={loadAll}
            />
          ) : null}

          {tab === "users" ? (
            <AdminUsers
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              showToast={showToast}
              onChanged={loadAll}
            />
          ) : null}

          {tab === "access" ? (
            <AdminPermissions
              users={users}
              locations={locations}
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              showToast={showToast}
            />
          ) : null}

          {tab === "tanks" ? (
            <AdminTanks
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              showToast={showToast}
              adminLocationId={adminLocationId}
              adminLocationName={adminLocationName}
            />
          ) : null}

          {tab === "vehicles" ? (
            <AdminVehicles
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              showToast={showToast}
              adminLocationId={adminLocationId}
              adminLocationName={adminLocationName}
            />
          ) : null}
          {tab === "stock" ? (
            <AdminStockIn
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              showToast={showToast}
              adminLocationId={adminLocationId}
              adminLocationName={adminLocationName}
            />
          ) : null}

          {tab === "company" ? (
            <div className="card">
              <div className="card__head">
                <div className="card__title">Empresa</div>
                <div className="card__sub">
                  Snapshot do login (localStorage).
                </div>
              </div>
              <div className="card__body">
                <div className="card__title">{company?.name || "—"}</div>
                <div className="card__sub">Code: {company?.code || "—"}</div>
                <div style={{ marginTop: 8 }} className="card__sub">
                  requireTankMeter: <b>{String(!!company?.requireTankMeter)}</b>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
