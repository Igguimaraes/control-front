import { useMemo } from "react";
import VehicleCombo from "../components/VehicleCombo";

function parseNum(v) {
  if (v === null || v === undefined) return NaN;
  const s = String(v).trim().replace(/\./g, "").replace(",", "."); // tolera "1.234,56"
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function fmt2(n) {
  if (!Number.isFinite(n)) return "0.00";
  return n.toFixed(2);
}

export default function FuelScreen({
  company,
  tanks = [],
  vehicles = [],
  tankId,
  setTankId,
  vehicleId,
  setVehicleId,
  liters,
  setLiters,
  meterValue,
  setMeterValue,
  tankMeter,
  setTankMeter,
  driver,
  setDriver,
  others,
  setOthers,
  loading,
  onSubmit,
}) {
  const selectedTank = useMemo(
    () => tanks.find((t) => t.id === tankId) || null,
    [tanks, tankId],
  );

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) || null,
    [vehicles, vehicleId],
  );

  const meterType = selectedVehicle?.meterType || "ODOMETER";
  const meterLabel =
    meterType === "HOURMETER" ? "Horímetro (h)" : "Odômetro (km)";
  const meterPlaceholder =
    meterType === "HOURMETER" ? "ex: 1250" : "ex: 123456";

  const showTankMeter = !!company?.requireTankMeter;

  // ====== Validação e "guardrails" ======
  const litersNum = parseNum(liters);
  const meterNum = parseNum(meterValue);
  const tankMeterNum = parseNum(tankMeter);

  const tankCurrent = selectedTank ? Number(selectedTank.currentLit) : NaN;
  const tankMin =
    selectedTank?.minLit != null ? Number(selectedTank.minLit) : null;

  const errors = [];
  const warnings = [];

  if (!tankId) errors.push("Selecione um tanque.");
  if (!vehicleId) errors.push("Selecione um veículo.");

  if (!Number.isFinite(litersNum) || litersNum <= 0) {
    errors.push("Litros inválido (deve ser > 0).");
  }

  if (
    selectedTank &&
    Number.isFinite(litersNum) &&
    Number.isFinite(tankCurrent)
  ) {
    if (litersNum > tankCurrent) {
      errors.push(
        `Litros maior que o saldo do tanque (saldo: ${selectedTank.currentLit} L).`,
      );
    }

    if (tankMin != null) {
      const after = tankCurrent - litersNum;
      if (Number.isFinite(after) && after < tankMin) {
        warnings.push(
          `Atenção: após abastecer ficará abaixo do mínimo (${fmt2(after)} L < ${fmt2(
            tankMin,
          )} L).`,
        );
      }
    }
  }

  // Medidor do veículo (sempre obrigatório no seu fluxo)
  if (!Number.isFinite(meterNum) || meterNum <= 0) {
    errors.push(`${meterLabel} é obrigatório.`);
  }

  // Impedir medidor regressivo (front)
  if (
    selectedVehicle?.lastMeterValue != null &&
    Number.isFinite(meterNum) &&
    meterNum < Number(selectedVehicle.lastMeterValue)
  ) {
    errors.push(
      `Medidor menor que o último registrado (${selectedVehicle.lastMeterValue}).`,
    );
  }

  // Totalizador do tanque (se flag da empresa)
  if (showTankMeter) {
    if (!Number.isFinite(tankMeterNum) || tankMeterNum < 0) {
      errors.push("Totalizador do tanque é obrigatório.");
    }

    // Se você salvar lastTankMeter no tank (AdminTanks já tem), bloqueia regressivo:
    if (
      selectedTank?.lastTankMeter != null &&
      Number.isFinite(tankMeterNum) &&
      tankMeterNum < Number(selectedTank.lastTankMeter)
    ) {
      errors.push(
        `Totalizador do tanque menor que o último registrado (${selectedTank.lastTankMeter}).`,
      );
    }
  }

  const cleanDriver = String(driver || "").trim();
  if (!cleanDriver) errors.push("Motorista é obrigatório.");

  const canSubmit = !loading && errors.length === 0;

  const afterLit =
    selectedTank && Number.isFinite(tankCurrent) && Number.isFinite(litersNum)
      ? tankCurrent - litersNum
      : null;

  return (
    <section style={{ marginTop: 16 }}>
      <div className="card">
        <div className="card__head">
          <div className="card__title">Novo abastecimento</div>
          <div className="card__sub">
            Registro rápido SmartPhone, Tablets, e acompanhe.
          </div>
        </div>

        <div className="card__body">
          {/* Guardrails */}
          {errors.length > 0 ? (
            <div className="alert alert--error" style={{ marginBottom: 12 }}>
              <b>Corrija para continuar:</b>
              <ul style={{ margin: "8px 0 0 18px" }}>
                {errors.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {warnings.length > 0 ? (
            <div className="alert alert--warning" style={{ marginBottom: 12 }}>
              <b>Atenção:</b>
              <ul style={{ margin: "8px 0 0 18px" }}>
                {warnings.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <form onSubmit={onSubmit} className="stack">
            <div className="grid grid-2">
              <div className="field">
                <div className="label">Tanque</div>
                <select
                  className="select"
                  value={tankId}
                  onChange={(e) => setTankId(e.target.value)}
                  disabled={loading}
                >
                  {tanks.length === 0 ? (
                    <option value="">Nenhum tanque</option>
                  ) : (
                    tanks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.currentLit} L)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="field">
                <VehicleCombo
                  vehicles={vehicles}
                  valueId={vehicleId}
                  onChangeId={setVehicleId}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="grid grid-2">
              <div className="field">
                <div className="label">Litros</div>
                <input
                  className="input"
                  value={liters}
                  onChange={(e) => setLiters(e.target.value)}
                  placeholder="ex: 50.00"
                  inputMode="decimal"
                  disabled={loading}
                />
                {selectedTank &&
                Number.isFinite(litersNum) &&
                Number.isFinite(tankCurrent) ? (
                  <div className="card__sub">
                    Após abastecer: <b>{fmt2(tankCurrent - litersNum)} L</b>
                    {tankMin != null ? (
                      <>
                        {" "}
                        • mínimo: <b>{fmt2(Number(tankMin))} L</b>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="field">
                <div className="label">{meterLabel}</div>
                <input
                  className="input"
                  value={meterValue}
                  onChange={(e) => setMeterValue(e.target.value)}
                  placeholder={meterPlaceholder}
                  inputMode="numeric"
                  disabled={loading}
                />
                <div className="card__sub">
                  Último: <b>{selectedVehicle?.lastMeterValue ?? "—"}</b>
                </div>
              </div>
            </div>

            {showTankMeter ? (
              <div className="field">
                <div className="label">Totalizador do tanque (obrigatório)</div>
                <input
                  className="input"
                  value={tankMeter}
                  onChange={(e) => setTankMeter(e.target.value)}
                  placeholder="ex: 10500"
                  inputMode="numeric"
                  disabled={loading}
                />
                <div className="card__sub">
                  Último: <b>{selectedTank?.lastTankMeter ?? "—"}</b>
                </div>
              </div>
            ) : null}

            <div className="grid grid-2">
              <div className="field">
                <div className="label">Motorista</div>
                <input
                  className="input"
                  value={driver}
                  onChange={(e) => setDriver(e.target.value)}
                  placeholder="Nome do motorista"
                  disabled={loading}
                />
              </div>

              <div className="field">
                <div className="label">Outros ocupantes (opcional)</div>
                <input
                  className="input"
                  value={others}
                  onChange={(e) => setOthers(e.target.value)}
                  placeholder="Separe por vírgula: Maria, Pedro"
                  disabled={loading}
                />
              </div>
            </div>

            {selectedTank ? (
              <div className="card" style={{ background: "#f1f5f9" }}>
                <div className="card__body">
                  <div className="card__sub">Saldo atual do tanque</div>
                  <div className="kpi" style={{ marginTop: 6 }}>
                    {selectedTank.currentLit} <small>L</small>
                  </div>

                  {afterLit != null && Number.isFinite(afterLit) ? (
                    <div className="card__sub" style={{ marginTop: 8 }}>
                      Saldo após: <b>{fmt2(afterLit)} L</b>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            <button
              className="button button--primary"
              type="submit"
              disabled={!canSubmit}
              title={
                !canSubmit ? "Corrija os campos acima para habilitar." : ""
              }
            >
              <span className="btn-content">
                {loading ? <span className="spinner" /> : null}
                {loading ? "Registrando..." : "Registrar abastecimento"}
              </span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
