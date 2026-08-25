import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";

function toStr(v) {
  if (v === null || v === undefined) return "";
  return String(v);
}

function normalizePlateUI(v) {
  return String(v || "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .trim();
}

export default function AdminVehicles({
  adminLocationId,
  adminLocationName,
  loading,
  setLoading,
  setError,
  showToast,
}) {
  const [vehicles, setVehicles] = useState([]);

  // create form
  const [plate, setPlate] = useState("");
  const [name, setName] = useState("");

  const canLoad = !!adminLocationId;

  const loadVehicles = async () => {
    if (!adminLocationId) {
      setVehicles([]);
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await api.adminGetVehicles(adminLocationId);
      setVehicles(res.vehicles || []);
    } catch (e) {
      setError(e.message);
      showToast?.("error", "Erro ao carregar veículos", e.message);
      setVehicles([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminLocationId]);

  const handleSeed = async () => {
    if (!adminLocationId) {
      const msg = "Selecione uma unidade no topo para criar veículos padrão.";
      setError(msg);
      showToast?.("error", "Sem unidade selecionada", msg);
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await api.adminSeedVehicles({ locationId: adminLocationId });

      showToast?.(
        "success",
        "Seed de veículos ✅",
        res?.message || "Veículos padrão criados (ou já existiam).",
      );

      await loadVehicles();
    } catch (e) {
      setError(e.message);
      showToast?.("error", "Erro ao executar seed", e.message);
    } finally {
      setLoading(false);
    }
  };
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!adminLocationId) return setError("Selecione uma unidade acima.");

    const cleanPlate = normalizePlateUI(plate);
    const cleanName = String(name || "").trim();

    if (!cleanPlate) return setError("Placa é obrigatória.");

    setError("");
    setLoading(true);
    try {
      await api.adminCreateVehicle({
        locationId: adminLocationId,
        plate: cleanPlate,
        name: cleanName || null,
      });

      setPlate("");
      setName("");

      showToast?.(
        "success",
        "Veículo criado ✅",
        "Veículo cadastrado com sucesso.",
      );
      await loadVehicles();
    } catch (e2) {
      setError(e2.message);
      showToast?.("error", "Erro ao criar veículo", e2.message);
    } finally {
      setLoading(false);
    }
  };

  // edição por linha
  const [editingId, setEditingId] = useState("");
  const [edit, setEdit] = useState({
    plate: "",
    name: "",
    isActive: true,
  });

  const startEdit = (v) => {
    setEditingId(v.id);
    setEdit({
      plate: toStr(v.plate || ""),
      name: toStr(v.name || ""),
      isActive: v.isActive !== false,
    });
  };

  const cancelEdit = () => {
    setEditingId("");
    setEdit({ plate: "", name: "", isActive: true });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    if (!adminLocationId) return;

    const cleanPlate = normalizePlateUI(edit.plate);
    const cleanName = String(edit.name || "").trim();

    if (!cleanPlate) {
      setError("Placa é obrigatória.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await api.adminUpdateVehicle(editingId, {
        locationId: adminLocationId, // mantém validação consistente
        plate: cleanPlate,
        name: cleanName || null,
        isActive: !!edit.isActive,
      });

      showToast?.("success", "Veículo atualizado ✅", "Alterações salvas.");
      cancelEdit();
      await loadVehicles();
    } catch (e) {
      setError(e.message);
      showToast?.("error", "Erro ao atualizar veículo", e.message);
    } finally {
      setLoading(false);
    }
  };

  const total = useMemo(() => vehicles.length, [vehicles]);

  return (
    <div className="stack">
      <div className="card">
        <div className="card__head">
          <div className="card__title">Veículos</div>
          <div className="card__sub">
            Unidade: <b>{adminLocationName}</b> • Total: {total}
          </div>
        </div>

        <div className="card__body">
          {!canLoad ? (
            <div className="alert alert--info">
              Selecione uma unidade no topo para gerenciar veículos.
            </div>
          ) : (
            <div className="nav" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className="button button--secondary"
                onClick={handleSeed}
                disabled={loading || !canLoad}
              >
                {loading ? "Processando..." : "Criar veículos padrão (seed)"}
              </button>
            </div>
          )}

          <form onSubmit={handleCreate} className="stack">
            <div className="grid grid-3">
              <div className="field">
                <div className="label">Placa</div>
                <input
                  className="input"
                  value={plate}
                  onChange={(e) => setPlate(e.target.value)}
                  placeholder="Ex: ABC1D23"
                  disabled={loading || !canLoad}
                />
              </div>

              <div className="field">
                <div className="label">Nome (opcional)</div>
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Caminhão 01"
                  disabled={loading || !canLoad}
                />
              </div>

              <div className="field" style={{ alignSelf: "end" }}>
                <button
                  className="button button--primary"
                  type="submit"
                  disabled={loading || !canLoad}
                >
                  {loading ? "Criando..." : "Criar veículo"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Lista */}
      <div className="grid grid-2">
        {vehicles.map((v) => {
          const isEditing = editingId === v.id;

          return (
            <div key={v.id} className="card">
              <div className="card__body stack">
                {!isEditing ? (
                  <>
                    <div className="card__title">
                      {v.plate}{" "}
                      <span className="badge">
                        {v.isActive ? "Ativo" : "Inativo"}
                      </span>
                    </div>
                    <div className="card__sub">{v.name || "—"}</div>

                    <div className="nav" style={{ marginTop: 8 }}>
                      <button
                        className="button button--secondary"
                        type="button"
                        onClick={() => startEdit(v)}
                        disabled={loading}
                      >
                        Editar
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="card__title">Editando</div>

                    <div className="grid grid-2">
                      <div className="field">
                        <div className="label">Placa</div>
                        <input
                          className="input"
                          value={edit.plate}
                          onChange={(e) =>
                            setEdit((p) => ({ ...p, plate: e.target.value }))
                          }
                        />
                      </div>

                      <div className="field">
                        <div className="label">Nome (opcional)</div>
                        <input
                          className="input"
                          value={edit.name}
                          onChange={(e) =>
                            setEdit((p) => ({ ...p, name: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    <div className="field">
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={!!edit.isActive}
                          onChange={(e) =>
                            setEdit((p) => ({
                              ...p,
                              isActive: e.target.checked,
                            }))
                          }
                        />
                        <span className="card__sub">Ativo</span>
                      </label>
                    </div>

                    <div className="nav" style={{ marginTop: 8 }}>
                      <button
                        className="button button--primary"
                        type="button"
                        onClick={saveEdit}
                        disabled={loading}
                      >
                        {loading ? "Salvando..." : "Salvar"}
                      </button>
                      <button
                        className="button button--secondary"
                        type="button"
                        onClick={cancelEdit}
                        disabled={loading}
                      >
                        Cancelar
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {vehicles.length === 0 && canLoad ? (
        <div className="card__sub">
          Nenhum veículo cadastrado nesta unidade.
        </div>
      ) : null}
    </div>
  );
}
