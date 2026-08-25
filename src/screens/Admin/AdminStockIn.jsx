import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";

function fmtBRDate(iso) {
  try {
    return new Date(iso).toLocaleString("pt-BR");
  } catch {
    return String(iso || "");
  }
}

export default function AdminStockIn({
  adminLocationId,
  adminLocationName,
  loading,
  setLoading,
  setError,
  showToast,
}) {
  // tanques da unidade admin
  const [tanks, setTanks] = useState([]);

  // form
  const [tankId, setTankId] = useState("");
  const [liters, setLiters] = useState("");
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");

  // listagem
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [take] = useState(20);
  const [skip, setSkip] = useState(0);

  const canUse = !!adminLocationId;

  const selectedTank = useMemo(() => {
    return (tanks || []).find((t) => t.id === tankId) || null;
  }, [tanks, tankId]);

  const loadTanks = async () => {
    if (!adminLocationId) {
      setTanks([]);
      setTankId("");
      return;
    }

    setError?.("");
    setLoading?.(true);
    try {
      // ✅ usa endpoint admin (por unidade)
      const res = await api.adminGetTanks(adminLocationId);
      const list = res.tanks || [];
      setTanks(list);

      // seta um default se vazio
      if (!tankId && list[0]) setTankId(list[0].id);
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Erro ao carregar tanques", e.message);
      setTanks([]);
      setTankId("");
    } finally {
      setLoading?.(false);
    }
  };

  const loadHistory = async (nextSkip = 0) => {
    if (!adminLocationId) {
      setItems([]);
      setTotal(0);
      setSkip(0);
      return;
    }

    setError?.("");
    setLoading?.(true);
    try {
      const res = await api.adminGetStockIn(adminLocationId, {
        take,
        skip: nextSkip,
        tankId: tankId || "",
      });

      setItems(res.items || []);
      setTotal(res.total || 0);
      setSkip(nextSkip);
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Erro ao carregar entradas", e.message);
      setItems([]);
      setTotal(0);
      setSkip(0);
    } finally {
      setLoading?.(false);
    }
  };

  // quando troca unidade admin: recarrega tanques + histórico
  useEffect(() => {
    // reset visual ao trocar unidade
    setItems([]);
    setTotal(0);
    setSkip(0);
    setLiters("");
    setSupplier("");
    setNote("");

    loadTanks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminLocationId]);

  // quando troca tanque: recarrega histórico
  useEffect(() => {
    if (!adminLocationId || !tankId) return;
    loadHistory(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tankId, adminLocationId]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!adminLocationId) {
      const msg = "Selecione uma unidade no topo do Admin.";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }

    const cleanTankId = String(tankId || "").trim();
    const cleanLiters = String(liters || "").trim();
    const cleanSupplier = String(supplier || "").trim();
    const cleanNote = String(note || "").trim();

    if (!cleanTankId) {
      const msg = "Selecione um tanque.";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }

    if (!cleanLiters || Number(cleanLiters) <= 0) {
      const msg = "Litros inválido (deve ser > 0).";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }

    setError?.("");
    setLoading?.(true);

    try {
      await api.adminCreateStockIn({
        locationId: adminLocationId,
        tankId: cleanTankId,
        liters: cleanLiters,
        supplier: cleanSupplier || null,
        note: cleanNote || null,
      });

      setLiters("");
      setSupplier("");
      setNote("");

      showToast?.(
        "success",
        "Entrada registrada ✅",
        "Saldo do tanque atualizado e histórico salvo.",
      );

      // recarrega tanques (pra pegar saldo atualizado no select/lista)
      await loadTanks();
      // recarrega histórico
      await loadHistory(0);
    } catch (e2) {
      setError?.(e2.message);
      showToast?.("error", "Falha ao registrar entrada", e2.message);
    } finally {
      setLoading?.(false);
    }
  };

  const hasPrev = skip > 0;
  const hasNext = skip + take < total;

  return (
    <div className="stack">
      <div className="card">
        <div className="card__head">
          <div className="card__title">Entradas (Admin)</div>
          <div className="card__sub">
            Unidade: <b>{adminLocationName || "—"}</b> • Registra entrada e soma
            no saldo do tanque.
          </div>
        </div>

        <div className="card__body">
          {!canUse ? (
            <div className="alert alert--info">
              Selecione uma unidade no topo para registrar entradas.
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="stack">
            <div className="grid grid-3">
              <div className="field">
                <div className="label">Tanque</div>
                <select
                  className="select"
                  value={tankId}
                  onChange={(e) => setTankId(e.target.value)}
                  disabled={loading || !canUse || tanks.length === 0}
                >
                  {tanks.length === 0 ? (
                    <option value="">Nenhum tanque</option>
                  ) : (
                    <>
                      <option value="">Selecione…</option>
                      {tanks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.fuelType})
                        </option>
                      ))}
                    </>
                  )}
                </select>
                <div className="card__sub">
                  Saldo atual: <b>{selectedTank?.currentLit ?? "—"}</b>
                </div>
              </div>

              <div className="field">
                <div className="label">Litros</div>
                <input
                  className="input"
                  value={liters}
                  onChange={(e) => setLiters(e.target.value)}
                  placeholder="Ex: 500.00"
                  inputMode="decimal"
                  disabled={loading || !canUse}
                />
              </div>

              <div className="field">
                <div className="label">Fornecedor (opcional)</div>
                <input
                  className="input"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="Ex: Distribuidora X"
                  disabled={loading || !canUse}
                />
              </div>

              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <div className="label">Observação (opcional)</div>
                <input
                  className="input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex: NF 123 / entrega 06/02"
                  disabled={loading || !canUse}
                />
              </div>

              <div className="field" style={{ alignSelf: "end" }}>
                <button
                  className="button button--primary"
                  type="submit"
                  disabled={loading || !canUse || !tankId}
                >
                  {loading ? "Registrando..." : "Registrar entrada"}
                </button>
              </div>
            </div>
          </form>

          <div className="nav" style={{ marginTop: 10 }}>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => {
                loadTanks();
                if (tankId) loadHistory(0);
              }}
              disabled={loading || !canUse}
            >
              Atualizar
            </button>
          </div>
        </div>
      </div>

      {/* Histórico */}
      <div className="card">
        <div className="card__head">
          <div className="card__title">Histórico de entradas</div>
          <div className="card__sub">
            Total: {total} • Mostrando {items.length}
          </div>
        </div>

        <div className="card__body">
          {items.length === 0 ? (
            <div className="card__sub">Nenhuma entrada registrada.</div>
          ) : (
            <div className="stack">
              {items.map((x) => (
                <div key={x.id} className="card" style={{ padding: 12 }}>
                  <div className="card__title">
                    +{x.liters} L{" "}
                    <span className="badge">{x.tank?.fuelType || "—"}</span>
                  </div>

                  <div className="card__sub">
                    Tanque: <b>{x.tank?.name || x.tankId}</b>
                  </div>

                  <div className="card__sub">
                    Por: {x.user?.name || "—"} ({x.user?.role || "—"}) •{" "}
                    {fmtBRDate(x.createdAt)}
                  </div>

                  {x.supplier ? (
                    <div className="card__sub">Fornecedor: {x.supplier}</div>
                  ) : null}
                  {x.note ? (
                    <div className="card__sub">Obs: {x.note}</div>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          <div className="nav" style={{ marginTop: 12 }}>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => loadHistory(0)}
              disabled={loading || !canUse || !tankId}
            >
              Atualizar
            </button>

            <button
              className="button button--secondary"
              type="button"
              onClick={() => loadHistory(Math.max(skip - take, 0))}
              disabled={loading || !hasPrev}
            >
              Anterior
            </button>

            <button
              className="button button--secondary"
              type="button"
              onClick={() => loadHistory(skip + take)}
              disabled={loading || !hasNext}
            >
              Próxima
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
