import { useMemo, useState } from "react";
import { api } from "../services/api";

function formatDateTime(iso) {
  try {
    return new Date(iso).toLocaleString("pt-BR");
  } catch {
    return iso;
  }
}

function meterLabel(vehicle) {
  const type = vehicle?.meterType || "ODOMETER";
  return type === "HOURMETER" ? "Horímetro" : "Odômetro";
}

export default function History({
  tanks = [],
  vehicles = [],
  operators = [],
  loading,
  error,
  onSearch, // (params) => Promise<{items,total,take,skip}>
  showToast,
  setError,
  setLoading,
}) {
  const [tankId, setTankId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [operatorId, setOperatorId] = useState("");
  const [from, setFrom] = useState(""); // yyyy-mm-dd
  const [to, setTo] = useState(""); // yyyy-mm-dd

  const [take, setTake] = useState(20);
  const [data, setData] = useState({ items: [], total: 0, take: 20, skip: 0 });

  const totalPages = useMemo(() => {
    const t = Number(data.total || 0);
    const per = Number(data.take || take);
    return per ? Math.max(1, Math.ceil(t / per)) : 1;
  }, [data.total, data.take, take]);

  const page = useMemo(() => {
    const per = Number(data.take || take);
    return per ? Math.floor(Number(data.skip || 0) / per) + 1 : 1;
  }, [data.skip, data.take, take]);

  const canPrev = (data.skip || 0) > 0;
  const canNext = (data.skip || 0) + (data.take || take) < (data.total || 0);

  const buildISOFromDate = (d, endOfDay = false) => {
    if (!d) return "";
    // mantém local e converte pra ISO
    const iso = endOfDay
      ? new Date(`${d}T23:59:59.999`).toISOString()
      : new Date(`${d}T00:00:00.000`).toISOString();
    return iso;
  };

  const buildFilters = (nextSkip = 0, nextTake = take) => {
    return {
      tankId,
      vehicleId,
      operatorId,
      from: from ? buildISOFromDate(from, false) : "",
      to: to ? buildISOFromDate(to, true) : "",
      take: nextTake,
      skip: nextSkip,
    };
  };

  const runSearch = async (nextSkip = 0, nextTake = take) => {
    const params = buildFilters(nextSkip, nextTake);
    const res = await onSearch(params);

    setData(res || { items: [], total: 0, take: nextTake, skip: nextSkip });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await runSearch(0, take);
  };

  const handlePrev = async () => {
    const per = data.take || take;
    const next = Math.max((data.skip || 0) - per, 0);
    await runSearch(next, per);
  };

  const handleNext = async () => {
    const per = data.take || take;
    const next = (data.skip || 0) + per;
    if (next >= (data.total || 0)) return;
    await runSearch(next, per);
  };

  const handleChangeTake = async (v) => {
    const nextTake = Number(v);
    setTake(nextTake);
    // ✅ troca take deve voltar para página 1
    await runSearch(0, nextTake);
  };

  const handleExportCSV = async () => {
    try {
      setError?.("");
      setLoading?.(true);

      // CSV geralmente exporta "tudo no filtro" (sem paginação)
      const params = buildFilters(0, 1000000);
      await api.downloadTransactionsCSV(params);

      showToast?.("success", "CSV gerado ✅", "Download iniciado.");
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Falha ao exportar CSV", e.message);
    } finally {
      setLoading?.(false);
    }
  };

  return (
    <section style={{ marginTop: 16 }}>
      <div className="card">
        <div className="card__head">
          <div className="card__title">Histórico</div>
          <div className="card__sub">Filtro + paginação + exportação.</div>
        </div>

        <div className="card__body">
          <form onSubmit={handleSubmit} className="stack">
            <div className="grid grid-2">
              <div className="field">
                <div className="label">Tanque</div>
                <select
                  className="select"
                  value={tankId}
                  onChange={(e) => setTankId(e.target.value)}
                  disabled={loading}
                >
                  <option value="">Todos</option>
                  {tanks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <div className="label">Veículo</div>
                <select
                  className="select"
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  disabled={loading}
                >
                  <option value="">Todos</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} {v.name ? `- ${v.name}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-2">
              <div className="field">
                <div className="label">Operador</div>
                <select
                  className="select"
                  value={operatorId}
                  onChange={(e) => setOperatorId(e.target.value)}
                  disabled={loading}
                >
                  <option value="">Todos</option>
                  {operators.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-2">
                <div className="field">
                  <div className="label">De</div>
                  <input
                    className="input"
                    type="date"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    disabled={loading}
                  />
                </div>
                <div className="field">
                  <div className="label">Até</div>
                  <input
                    className="input"
                    type="date"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-3" style={{ alignItems: "end" }}>
              <div className="field">
                <div className="label">Itens por página</div>
                <select
                  className="select"
                  value={String(take)}
                  onChange={(e) => handleChangeTake(e.target.value)}
                  disabled={loading}
                >
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </div>

              <button
                className="button button--primary"
                type="submit"
                disabled={loading}
              >
                {loading ? "Buscando..." : "Buscar"}
              </button>

              <button
                className="button button--secondary"
                type="button"
                onClick={handleExportCSV}
                disabled={loading}
                title="Exporta todas as linhas do filtro"
              >
                Exportar CSV
              </button>
            </div>

            {error ? <div className="alert alert--error">{error}</div> : null}
          </form>
        </div>
      </div>

      <div style={{ marginTop: 12 }} className="card">
        <div
          className="card__head"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div className="card__title">Resultados</div>
            <div className="card__sub">
              Total: <b>{data.total || 0}</b> • Página <b>{page}</b>/
              {totalPages}
            </div>
          </div>

          <div className="nav">
            <button
              className="button button--secondary"
              type="button"
              onClick={handlePrev}
              disabled={loading || !canPrev}
            >
              Anterior
            </button>
            <button
              className="button button--secondary"
              type="button"
              onClick={handleNext}
              disabled={loading || !canNext}
            >
              Próxima
            </button>
          </div>
        </div>

        <div className="card__body">
          {(data.items || []).length === 0 ? (
            <div className="card__sub">
              Sem resultados. Ajuste filtros e clique em “Buscar”.
            </div>
          ) : (
            <div className="stack">
              {data.items.map((it) => (
                <div key={it.id} className="card" style={{ padding: 14 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div className="card__title">
                        {it.vehicle?.plate}{" "}
                        {it.vehicle?.name ? `- ${it.vehicle.name}` : ""}
                      </div>
                      <div className="card__sub">
                        {formatDateTime(it.createdAt)} • Operador:{" "}
                        <b>{it.operator?.name || "—"}</b>
                      </div>
                    </div>

                    <div className="nav">
                      <span className="badge">{it.tank?.name || "—"}</span>
                    </div>
                  </div>

                  <div className="grid grid-3" style={{ marginTop: 10 }}>
                    <div>
                      <div className="card__sub">Litros</div>
                      <div className="kpi">
                        {it.liters} <small>L</small>
                      </div>
                    </div>

                    <div>
                      <div className="card__sub">{meterLabel(it.vehicle)}</div>
                      <div className="kpi">
                        {it.meterValue ?? "—"}{" "}
                        <small>
                          {it.vehicle?.meterType === "HOURMETER" ? "h" : "km"}
                        </small>
                      </div>
                    </div>

                    <div>
                      <div className="card__sub">Totalizador tanque</div>
                      <div className="kpi">
                        {it.tankMeter ?? "—"} <small>un</small>
                      </div>
                    </div>
                  </div>

                  {it.occupants ? (
                    <div style={{ marginTop: 10 }} className="card__sub">
                      <b>Motorista:</b> {it.occupants?.driver || "—"}
                      {Array.isArray(it.occupants?.others) &&
                      it.occupants.others.length ? (
                        <>
                          {" "}
                          • <b>Outros:</b> {it.occupants.others.join(", ")}
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
