import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";

const FUEL_TYPES = [
  { value: "DIESEL_S500", label: "Diesel S500" },
  { value: "DIESEL_S10", label: "Diesel S10" },
  { value: "GASOLINA", label: "Gasolina" },
];

function toNumStr(v) {
  if (v === null || v === undefined) return "";
  return String(v);
}

function fmtDate(d) {
  try {
    return new Date(d).toLocaleString("pt-BR");
  } catch {
    return String(d || "");
  }
}

export default function AdminTanks({
  adminLocationId,
  adminLocationName,
  loading,
  setLoading,
  setError,
  showToast,
}) {
  const [tanks, setTanks] = useState([]);

  // create form
  const [name, setName] = useState("");
  const [fuelType, setFuelType] = useState("DIESEL_S500");
  const [minLit, setMinLit] = useState("");
  const [capacityLit, setCapacityLit] = useState("");
  const [lastTankMeter, setLastTankMeter] = useState("0");

  const canLoad = !!adminLocationId;

  const loadTanks = async () => {
    if (!adminLocationId) {
      setTanks([]);
      return;
    }

    setError?.("");
    setLoading?.(true);
    try {
      const res = await api.adminGetTanks(adminLocationId);
      setTanks(res.tanks || []);
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Erro ao carregar tanques", e.message);
      setTanks([]);
    } finally {
      setLoading?.(false);
    }
  };

  useEffect(() => {
    loadTanks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminLocationId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!adminLocationId) return setError?.("Selecione uma unidade acima.");
    setError?.("");

    const cleanName = name.trim();
    if (!cleanName) return setError?.("Nome do tanque é obrigatório.");

    setLoading?.(true);
    try {
      await api.adminCreateTank({
        locationId: adminLocationId,
        name: cleanName,
        fuelType,
        minLit: minLit === "" ? null : minLit,
        capacityLit: capacityLit === "" ? null : capacityLit,
        lastTankMeter: lastTankMeter === "" ? 0 : Number(lastTankMeter),
      });

      setName("");
      setMinLit("");
      setCapacityLit("");
      setLastTankMeter("0");

      showToast?.(
        "success",
        "Tanque criado ✅",
        "Tanque cadastrado com sucesso.",
      );
      await loadTanks();
    } catch (e2) {
      setError?.(e2.message);
      showToast?.("error", "Erro ao criar tanque", e2.message);
    } finally {
      setLoading?.(false);
    }
  };

  // edição por linha
  const [editingId, setEditingId] = useState("");
  const [edit, setEdit] = useState({
    name: "",
    fuelType: "DIESEL_S500",
    minLit: "",
    capacityLit: "",
    lastTankMeter: "",
  });

  const startEdit = (t) => {
    setEditingId(t.id);
    setEdit({
      name: t.name || "",
      fuelType: t.fuelType || "DIESEL_S500",
      minLit: toNumStr(t.minLit ?? ""),
      capacityLit: toNumStr(t.capacityLit ?? ""),
      lastTankMeter: toNumStr(t.lastTankMeter ?? 0),
    });
  };

  const cancelEdit = () => {
    setEditingId("");
    setEdit({
      name: "",
      fuelType: "DIESEL_S500",
      minLit: "",
      capacityLit: "",
      lastTankMeter: "",
    });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    if (!adminLocationId) return;

    const cleanName = String(edit.name || "").trim();
    if (!cleanName) {
      setError?.("Nome do tanque é obrigatório.");
      return;
    }

    setError?.("");
    setLoading?.(true);
    try {
      await api.adminUpdateTank(editingId, {
        locationId: adminLocationId,
        name: cleanName,
        fuelType: edit.fuelType,
        minLit: edit.minLit === "" ? null : edit.minLit,
        capacityLit: edit.capacityLit === "" ? null : edit.capacityLit,
        lastTankMeter:
          edit.lastTankMeter === "" ? 0 : Number(edit.lastTankMeter),
      });

      showToast?.("success", "Tanque atualizado ✅", "Alterações salvas.");
      cancelEdit();
      await loadTanks();
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Erro ao atualizar tanque", e.message);
    } finally {
      setLoading?.(false);
    }
  };

  const total = useMemo(() => tanks.length, [tanks]);

  /* ======================================================
     MODAL: ENTRADA (STOCK IN) + HISTÓRICO DO TANQUE
     ====================================================== */
  const [stockOpen, setStockOpen] = useState(false);
  const [stockTank, setStockTank] = useState(null);

  const [stockLiters, setStockLiters] = useState("");
  const [stockSupplier, setStockSupplier] = useState("");
  const [stockNote, setStockNote] = useState("");

  const [stockItems, setStockItems] = useState([]);
  const [stockTotal, setStockTotal] = useState(0);

  const openStock = async (tank) => {
    setError?.("");
    setStockTank(tank);
    setStockOpen(true);

    // reset form
    setStockLiters("");
    setStockSupplier("");
    setStockNote("");

    // carregar histórico do tanque
    if (!adminLocationId) return;
    setLoading?.(true);
    try {
      const res = await api.adminGetStockIn(adminLocationId, {
        tankId: tank.id,
        take: 20,
        skip: 0,
      });
      setStockItems(res.items || []);
      setStockTotal(res.total || 0);
    } catch (e) {
      setStockItems([]);
      setStockTotal(0);
      showToast?.("error", "Erro ao carregar histórico", e.message);
    } finally {
      setLoading?.(false);
    }
  };

  const closeStock = () => {
    setStockOpen(false);
    setStockTank(null);
    setStockItems([]);
    setStockTotal(0);
    setStockLiters("");
    setStockSupplier("");
    setStockNote("");
  };

  const refreshStockHistory = async () => {
    if (!adminLocationId || !stockTank?.id) return;

    setLoading?.(true);
    try {
      const res = await api.adminGetStockIn(adminLocationId, {
        tankId: stockTank.id,
        take: 20,
        skip: 0,
      });
      setStockItems(res.items || []);
      setStockTotal(res.total || 0);
    } catch (e) {
      showToast?.("error", "Erro ao carregar histórico", e.message);
    } finally {
      setLoading?.(false);
    }
  };

  const submitStockIn = async (e) => {
    e.preventDefault();
    if (!adminLocationId) return;

    const tankId = stockTank?.id;
    const liters = String(stockLiters || "").trim();
    if (!tankId) return;
    if (!liters) {
      setError?.("Informe os litros.");
      return;
    }

    setError?.("");
    setLoading?.(true);
    try {
      await api.adminCreateStockIn({
        locationId: adminLocationId,
        tankId,
        liters,
        supplier: stockSupplier.trim() || null,
        note: stockNote.trim() || null,
      });

      showToast?.(
        "success",
        "Entrada registrada ✅",
        "Estoque do tanque atualizado.",
      );
      setStockLiters("");
      setStockSupplier("");
      setStockNote("");

      await loadTanks(); // atualiza currentLit no card
      await refreshStockHistory();
    } catch (err) {
      setError?.(err.message);
      showToast?.("error", "Erro ao registrar entrada", err.message);
    } finally {
      setLoading?.(false);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <div className="card__head">
          <div className="card__title">Tanques</div>
          <div className="card__sub">
            Unidade: <b>{adminLocationName}</b> • Total: {total}
          </div>
        </div>

        <div className="card__body">
          {!canLoad ? (
            <div className="alert alert--info">
              Selecione uma unidade no topo para gerenciar tanques.
            </div>
          ) : null}

          <form
            onSubmit={handleCreate}
            className="stack"
            style={{ marginTop: 12 }}
          >
            <div className="grid grid-3">
              <div className="field">
                <div className="label">Nome</div>
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Tanque Diesel S10"
                  disabled={loading || !canLoad}
                />
              </div>

              <div className="field">
                <div className="label">Combustível</div>
                <select
                  className="select"
                  value={fuelType}
                  onChange={(e) => setFuelType(e.target.value)}
                  disabled={loading || !canLoad}
                >
                  {FUEL_TYPES.map((x) => (
                    <option key={x.value} value={x.value}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <div className="label">Totalizador inicial</div>
                <input
                  className="input"
                  value={lastTankMeter}
                  onChange={(e) => setLastTankMeter(e.target.value)}
                  inputMode="numeric"
                  placeholder="0"
                  disabled={loading || !canLoad}
                />
              </div>

              <div className="field">
                <div className="label">Mínimo (L)</div>
                <input
                  className="input"
                  value={minLit}
                  onChange={(e) => setMinLit(e.target.value)}
                  placeholder="Ex: 1500.00"
                  disabled={loading || !canLoad}
                />
              </div>

              <div className="field">
                <div className="label">Capacidade (L)</div>
                <input
                  className="input"
                  value={capacityLit}
                  onChange={(e) => setCapacityLit(e.target.value)}
                  placeholder="Ex: 10000.00"
                  disabled={loading || !canLoad}
                />
              </div>

              <div className="field" style={{ alignSelf: "end" }}>
                <button
                  className="button button--primary"
                  type="submit"
                  disabled={loading || !canLoad}
                >
                  {loading ? "Criando..." : "Criar tanque"}
                </button>
              </div>
            </div>

            <div className="warnBox">
              Obs: saldo (currentLit) normalmente muda via transações — aqui
              vamos permitir “entrada” com histórico (compras/abastecimento do
              tanque).
            </div>
          </form>
        </div>
      </div>

      {/* Lista */}
      <div className="grid grid-2">
        {tanks.map((t) => {
          const isEditing = editingId === t.id;

          return (
            <div key={t.id} className="card">
              <div className="card__body stack">
                {!isEditing ? (
                  <>
                    <div className="card__title">
                      {t.name} <span className="badge">{t.fuelType}</span>
                    </div>
                    <div className="card__sub">
                      Saldo: <b>{t.currentLit}</b> • Min: {t.minLit ?? "—"} •
                      Cap: {t.capacityLit ?? "—"}
                    </div>
                    <div className="card__sub">
                      Totalizador: {t.lastTankMeter}
                    </div>

                    <div className="nav" style={{ marginTop: 8 }}>
                      <button
                        className="button button--secondary"
                        type="button"
                        onClick={() => startEdit(t)}
                        disabled={loading}
                      >
                        Editar
                      </button>

                      <button
                        className="button button--primary"
                        type="button"
                        onClick={() => openStock(t)}
                        disabled={loading || !canLoad}
                      >
                        Registrar entrada
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="card__title">Editando</div>

                    <div className="field">
                      <div className="label">Nome</div>
                      <input
                        className="input"
                        value={edit.name}
                        onChange={(e) =>
                          setEdit((p) => ({ ...p, name: e.target.value }))
                        }
                      />
                    </div>

                    <div className="field">
                      <div className="label">Combustível</div>
                      <select
                        className="select"
                        value={edit.fuelType}
                        onChange={(e) =>
                          setEdit((p) => ({ ...p, fuelType: e.target.value }))
                        }
                      >
                        {FUEL_TYPES.map((x) => (
                          <option key={x.value} value={x.value}>
                            {x.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-3">
                      <div className="field">
                        <div className="label">Mínimo (L)</div>
                        <input
                          className="input"
                          value={edit.minLit}
                          onChange={(e) =>
                            setEdit((p) => ({ ...p, minLit: e.target.value }))
                          }
                          placeholder="Ex: 1500.00"
                        />
                      </div>
                      <div className="field">
                        <div className="label">Capacidade (L)</div>
                        <input
                          className="input"
                          value={edit.capacityLit}
                          onChange={(e) =>
                            setEdit((p) => ({
                              ...p,
                              capacityLit: e.target.value,
                            }))
                          }
                          placeholder="Ex: 10000.00"
                        />
                      </div>
                      <div className="field">
                        <div className="label">Totalizador</div>
                        <input
                          className="input"
                          value={edit.lastTankMeter}
                          onChange={(e) =>
                            setEdit((p) => ({
                              ...p,
                              lastTankMeter: e.target.value,
                            }))
                          }
                          inputMode="numeric"
                        />
                      </div>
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

      {tanks.length === 0 && canLoad ? (
        <div className="card__sub">Nenhum tanque cadastrado nesta unidade.</div>
      ) : null}

      {/* MODAL ENTRADA */}
      {stockOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 9999,
          }}
          onMouseDown={(e) => {
            // fecha clicando fora
            if (e.target === e.currentTarget) closeStock();
          }}
        >
          <div className="card" style={{ width: "min(920px, 100%)" }}>
            <div className="card__head">
              <div className="card__title">Entrada no tanque</div>
              <div className="card__sub">
                Unidade: <b>{adminLocationName}</b> • Tanque:{" "}
                <b>{stockTank?.name}</b>
              </div>
            </div>

            <div className="card__body stack">
              <form onSubmit={submitStockIn} className="grid grid-3">
                <div className="field">
                  <div className="label">Litros</div>
                  <input
                    className="input"
                    value={stockLiters}
                    onChange={(e) => setStockLiters(e.target.value)}
                    placeholder="Ex: 500.00"
                    inputMode="decimal"
                    disabled={loading}
                  />
                </div>

                <div className="field">
                  <div className="label">Fornecedor (opcional)</div>
                  <input
                    className="input"
                    value={stockSupplier}
                    onChange={(e) => setStockSupplier(e.target.value)}
                    placeholder="Ex: Ipiranga"
                    disabled={loading}
                  />
                </div>

                <div className="field">
                  <div className="label">Observação (opcional)</div>
                  <input
                    className="input"
                    value={stockNote}
                    onChange={(e) => setStockNote(e.target.value)}
                    placeholder="Ex: NF 123 / Compra emergencial"
                    disabled={loading}
                  />
                </div>

                <div className="nav" style={{ gridColumn: "1 / -1" }}>
                  <button
                    className="button button--primary"
                    type="submit"
                    disabled={loading}
                  >
                    {loading ? "Registrando..." : "Registrar entrada"}
                  </button>

                  <button
                    className="button button--secondary"
                    type="button"
                    onClick={refreshStockHistory}
                    disabled={loading}
                  >
                    Atualizar histórico
                  </button>

                  <button
                    className="button button--secondary"
                    type="button"
                    onClick={closeStock}
                    disabled={loading}
                  >
                    Fechar
                  </button>
                </div>
              </form>

              <div className="card">
                <div className="card__head">
                  <div className="card__title">Últimas entradas</div>
                  <div className="card__sub">Total: {stockTotal}</div>
                </div>
                <div className="card__body">
                  <div className="grid grid-2">
                    {stockItems.map((x) => (
                      <div key={x.id} className="card">
                        <div className="card__body">
                          <div className="card__title">
                            +{x.liters} L{" "}
                            <span className="badge">{x.tank?.fuelType}</span>
                          </div>
                          <div className="card__sub">
                            {fmtDate(x.createdAt)}
                          </div>
                          <div className="card__sub">
                            Por: <b>{x.user?.name}</b> ({x.user?.role})
                          </div>
                          {x.supplier ? (
                            <div className="card__sub">
                              Fornecedor: {x.supplier}
                            </div>
                          ) : null}
                          {x.note ? (
                            <div className="card__sub">Obs: {x.note}</div>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>

                  {stockItems.length === 0 ? (
                    <div className="card__sub">Nenhuma entrada ainda.</div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
