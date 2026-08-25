// src/screens/Consumption.jsx
import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import VehicleCombo from "../components/VehicleCombo";

function formatDateInput(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function badgeClass(level) {
  if (level === "danger") return "badge badge--danger";
  if (level === "warning") return "badge badge--warning";
  return "badge";
}

function safeNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Normaliza respostas antigas e novas:
 * - backend antigo: { litersTotal, meter:{delta}, consumption, consumptionUnit, count, vehicle, ... }
 * - backend novo: { summary, warnings, items, vehicle, ... }
 */
function normalizeConsumptionResponse(res, fallbackMeterType) {
  const vehicle = res?.vehicle || null;

  const items = Array.isArray(res?.items)
    ? res.items
    : Array.isArray(res?.txs)
      ? res.txs
      : [];

  const warnings = Array.isArray(res?.warnings) ? res.warnings : [];

  // litersTotal pode vir como string (Decimal) ou number
  const litersTotal =
    res?.summary?.litersTotal ??
    res?.litersTotal ??
    (res?.summary?.litersTotal === 0 ? "0.00" : null) ??
    "0.00";

  const meterDelta =
    res?.summary?.meterDelta ?? res?.meter?.delta ?? res?.meterDelta ?? null;

  // consumo: pode vir como consumption + unit, ou kmPerLiter/litersPer100
  const consumptionUnit =
    res?.summary?.consumptionUnit ?? res?.consumptionUnit ?? null;

  const consumption =
    res?.summary?.consumption ?? safeNum(res?.consumption) ?? null;

  // se não tiver kmPerLiter, tenta derivar do consumptionUnit:
  // - se unit for L/100km => km/L = 100 / (L/100km)
  // - se unit for L/h => h/L = 1 / (L/h)
  let kmPerLiter = res?.summary?.kmPerLiter ?? null;
  let litersPer100 = res?.summary?.litersPer100 ?? null;

  if (kmPerLiter == null && consumption != null && consumption > 0) {
    if (consumptionUnit === "L/100km") {
      kmPerLiter = Number((100 / consumption).toFixed(3));
      litersPer100 = Number(consumption.toFixed(3));
    } else if (consumptionUnit === "L/h") {
      // aqui o "equivalente" é h/L
      kmPerLiter = Number((1 / consumption).toFixed(3)); // reusando campo pra exibir h/L
      litersPer100 = null;
    }
  }

  const meterType =
    vehicle?.meterType ||
    fallbackMeterType ||
    res?.meter?.meterType ||
    "ODOMETER";

  const count = res?.summary?.count ?? res?.count ?? items.length ?? 0;

  return {
    vehicle,
    summary: {
      litersTotal,
      meterDelta,
      kmPerLiter,
      litersPer100,
      consumption,
      consumptionUnit,
      meterType,
      count,
    },
    warnings,
    items,
  };
}

export default function Consumption({
  vehicles = [],
  loading,
  setLoading,
  setError,
  showToast,

  // ✅ opcional: se você usar essa tela dentro do Admin e quiser escopo por unidade
  adminLocationId = "", // quando vazio -> usa tenant /reports
}) {
  const [vehicleId, setVehicleId] = useState("");
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return formatDateInput(d);
  });
  const [to, setTo] = useState(() => formatDateInput(new Date()));

  const [data, setData] = useState(null); // { vehicle, summary, warnings, items }
  const [localLoading, setLocalLoading] = useState(false);

  const effectiveLoading = loading || localLoading;

  useEffect(() => {
    if (!vehicleId && vehicles?.[0]?.id) setVehicleId(vehicles[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicles?.length]);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) || null,
    [vehicles, vehicleId],
  );

  const handleSearch = async () => {
    if (!vehicleId) {
      const msg = "Selecione um veículo.";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }

    setError?.("");
    setLocalLoading(true);
    setLoading?.(true);

    try {
      // ✅ escolhe o endpoint certo
      const res = adminLocationId
        ? await api.adminGetVehicleConsumption(adminLocationId, {
            vehicleId,
            from,
            to,
          })
        : await api.getVehicleConsumption({
            vehicleId,
            from,
            to,
          });

      const normalized = normalizeConsumptionResponse(
        res,
        selectedVehicle?.meterType,
      );
      setData(normalized);
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Falha ao gerar consumo", e.message);
      setData(null);
    } finally {
      setLocalLoading(false);
      setLoading?.(false);
    }
  };

  useEffect(() => {
    if (vehicleId) handleSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleId]);

  const meterType =
    data?.summary?.meterType || selectedVehicle?.meterType || "ODOMETER";

  return (
    <section style={{ marginTop: 16 }}>
      <div className="card">
        <div className="card__head">
          <div className="card__title">Consumo do veículo</div>
          <div className="card__sub">
            Área separada para auditoria e alertas.
          </div>
        </div>

        <div className="card__body">
          <div className="grid grid-3" style={{ alignItems: "end" }}>
            <div className="field">
              <VehicleCombo
                vehicles={vehicles}
                valueId={vehicleId}
                onChangeId={setVehicleId}
                disabled={effectiveLoading}
              />
              <div className="card__sub">
                Filtre por placa (mais rápido quando tem muitos veículos).
              </div>
              {adminLocationId ? (
                <div className="card__sub">
                  Modo Admin: consumo por unidade selecionada no topo.
                </div>
              ) : null}
            </div>

            <div className="field">
              <div className="label">De</div>
              <input
                className="input"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                disabled={effectiveLoading}
              />
            </div>

            <div className="field">
              <div className="label">Até</div>
              <input
                className="input"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                disabled={effectiveLoading}
              />
            </div>
          </div>

          <div className="nav" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="button button--primary"
              onClick={handleSearch}
              disabled={effectiveLoading || !vehicleId}
            >
              {effectiveLoading ? "Calculando..." : "Calcular consumo"}
            </button>
          </div>

          {data?.summary ? (
            <div className="grid grid-3" style={{ marginTop: 12 }}>
              <div className="card">
                <div className="card__body">
                  <div className="card__sub">Litros no período</div>
                  <div className="kpi" style={{ marginTop: 6 }}>
                    {data.summary.litersTotal} <small>L</small>
                  </div>
                  <div className="card__sub" style={{ marginTop: 6 }}>
                    Lançamentos: <b>{data.summary.count ?? 0}</b>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card__body">
                  <div className="card__sub">
                    {meterType === "HOURMETER" ? "Horas (Δ)" : "KM (Δ)"}
                  </div>
                  <div className="kpi" style={{ marginTop: 6 }}>
                    {data.summary.meterDelta ?? "—"}{" "}
                    <small>{meterType === "HOURMETER" ? "h" : "km"}</small>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card__body">
                  <div className="card__sub">
                    {meterType === "HOURMETER" ? "h/L" : "km/L"}
                  </div>
                  <div className="kpi" style={{ marginTop: 6 }}>
                    {data.summary.kmPerLiter ?? "—"}{" "}
                    <small>{meterType === "HOURMETER" ? "h/L" : "km/L"}</small>
                  </div>

                  {data.summary.consumption != null &&
                  data.summary.consumptionUnit ? (
                    <div className="card__sub" style={{ marginTop: 6 }}>
                      {data.summary.consumption} {data.summary.consumptionUnit}
                    </div>
                  ) : null}

                  {data.summary.litersPer100 != null ? (
                    <div className="card__sub" style={{ marginTop: 6 }}>
                      {data.summary.litersPer100} L/100
                      {meterType === "HOURMETER" ? "h" : "km"}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {data?.warnings?.length ? (
            <div className="card" style={{ marginTop: 12 }}>
              <div className="card__head">
                <div className="card__title">Alertas</div>
                <div className="card__sub">
                  Regras automáticas para reduzir erro humano.
                </div>
              </div>
              <div className="card__body">
                <div className="stack">
                  {data.warnings.map((w, idx) => (
                    <div key={idx} className="card" style={{ padding: 12 }}>
                      <div className="card__title">
                        {w.title}{" "}
                        <span className={badgeClass(w.level)}>
                          {String(w.level || "info").toUpperCase()}
                        </span>
                      </div>
                      <div className="card__sub">{w.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {data?.items?.length ? (
            <div className="card" style={{ marginTop: 12 }}>
              <div className="card__head">
                <div className="card__title">Lançamentos no período</div>
                <div className="card__sub">
                  Mostrando {data.items.length} itens.
                </div>
              </div>
              <div className="card__body">
                <div className="stack">
                  {data.items.map((t) => (
                    <div key={t.id} className="card" style={{ padding: 12 }}>
                      <div className="card__title">
                        {t.liters} L • {t.odometer ?? "—"}{" "}
                        {meterType === "HOURMETER" ? "h" : "km"}
                      </div>
                      <div className="card__sub">
                        {new Date(t.createdAt).toLocaleString("pt-BR")}
                        {t.tank?.name ? ` • Tanque: ${t.tank.name}` : ""}
                        {t.operator?.name
                          ? ` • Operador: ${t.operator.name}`
                          : ""}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : data ? (
            <div className="card__sub" style={{ marginTop: 12 }}>
              Nenhum lançamento encontrado no período.
              <div className="card__sub" style={{ marginTop: 6 }}>
                Modo Admin: consumo por unidade selecionada no topo.
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
