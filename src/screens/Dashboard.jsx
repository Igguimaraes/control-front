function fuelLabel(fuelType) {
  if (fuelType === "DIESEL_S500") return "Diesel S500";
  if (fuelType === "DIESEL_S10") return "Diesel S10";
  if (fuelType === "GASOLINA") return "Gasolina";
  return fuelType || "-";
}

export default function Dashboard({ tanks = [] }) {
  return (
    <section style={{ marginTop: 16 }}>
      <div className="stack" style={{ marginBottom: 10 }}>
        <div className="card__title">Tanques</div>
        <div className="card__sub">Saldo em tempo real por unidade.</div>
      </div>

      <div className="grid grid-3">
        {tanks.map((t) => {
          const current = Number(t.currentLit);
          const min =
            t.minLit !== null && t.minLit !== undefined
              ? Number(t.minLit)
              : null;
          const low = min !== null ? current <= min : false;

          return (
            <div key={t.id} className="card">
              <div className="card__head">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <div className="card__title">{t.name}</div>
                  <span className="badge">{fuelLabel(t.fuelType)}</span>
                </div>
                <div className="card__sub">
                  Mínimo: <b>{t.minLit ?? "-"}</b> L
                </div>
              </div>

              <div className="card__body">
                <div className="kpi">
                  {t.currentLit} <small>L</small>
                </div>

                <div className="card__sub" style={{ marginTop: 8 }}>
                  Atualizado:{" "}
                  <b>
                    {t.updatedAt ? new Date(t.updatedAt).toLocaleString() : "-"}
                  </b>
                </div>

                {low ? (
                  <div className="warnBox">
                    ⚠ Abaixo do mínimo — reabastecer em breve
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
