import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";

function fmtBRDate(iso) {
  try {
    return new Date(iso).toLocaleString("pt-BR");
  } catch {
    return String(iso || "");
  }
}

export default function StockIn({
  tanks = [],
  tankId,
  setTankId,
  loading,
  setLoading,
  setError,
  showToast,
  onDone, // opcional: callback pós-sucesso (ex: refreshTanks + voltar dashboard)
}) {
  // form
  const [liters, setLiters] = useState("");
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");

  // listagem
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [take] = useState(20);
  const [skip, setSkip] = useState(0);

  const selectedTank = useMemo(() => {
    return (tanks || []).find((t) => t.id === tankId) || null;
  }, [tanks, tankId]);

  const canUse = (tanks || []).length > 0;

  // se não tiver tank selecionado, seta o primeiro
  useEffect(() => {
    if (!tankId && tanks?.[0]) setTankId?.(tanks[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tanks]);

  const loadHistory = async (nextSkip = 0) => {
    setError?.("");
    setLoading?.(true);
    try {
      const res = await api.getStockIn({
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

  // recarrega histórico ao trocar tanque
  useEffect(() => {
    if (!tankId) return;
    loadHistory(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tankId]);

  const handleSubmit = async (e) => {
    e.preventDefault();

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
      await api.createStockIn({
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

      // recarrega histórico da tela
      await loadHistory(0);

      // opcional: atualizar dashboard e voltar
      await onDone?.();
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
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="card">
        <div className="card__head">
          <div className="card__title">Entrada de combustível (Estoque)</div>
          <div className="card__sub">
            Registra compra/entrada e soma no saldo do tanque (tenant da unidade
            atual).
          </div>
        </div>

        <div className="card__body">
          {!canUse ? (
            <div className="alert alert--info">
              Nenhum tanque disponível nesta unidade. Peça ao Admin para criar
              tanques ou selecione outra unidade (Admin).
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="stack">
            <div className="grid grid-3">
              <div className="field">
                <div className="label">Tanque</div>
                <select
                  className="select"
                  value={tankId}
                  onChange={(e) => setTankId?.(e.target.value)}
                  disabled={loading || !canUse}
                >
                  {(tanks || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.fuelType})
                    </option>
                  ))}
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
                  placeholder="Ex: Posto X / Distribuidora Y"
                  disabled={loading || !canUse}
                />
              </div>

              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <div className="label">Observação (opcional)</div>
                <input
                  className="input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex: Nota fiscal 123, entrega 06/02"
                  disabled={loading || !canUse}
                />
              </div>

              <div className="field" style={{ alignSelf: "end" }}>
                <button
                  className="button button--primary"
                  type="submit"
                  disabled={loading || !canUse}
                >
                  {loading ? "Registrando..." : "Registrar entrada"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Histórico */}
      <div className="card">
        <div className="card__head">
          <div className="card__title">Histórico de entradas</div>
          <div className="card__sub">
            Total: {total} • Mostrando {items.length} (página por tanque)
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
              disabled={loading || !tankId}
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
