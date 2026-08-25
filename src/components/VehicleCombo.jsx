import { useEffect, useMemo, useRef, useState } from "react";

function norm(s) {
  return String(s || "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

export default function VehicleCombo({
  vehicles = [],
  valueId,
  onChangeId,
  disabled,
  placeholder = "Buscar por placa ou nome…",
  maxItems = 8,
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const blurTimer = useRef(null);

  const selected = useMemo(() => {
    return vehicles.find((v) => v.id === valueId) || null;
  }, [vehicles, valueId]);

  // Quando trocar vehicleId por fora (ex.: troca de unidade), reflete no input
  useEffect(() => {
    if (!valueId) {
      setQuery("");
      return;
    }
    if (selected) {
      const label = `${selected.plate}${selected.name ? ` — ${selected.name}` : ""}`;
      setQuery(label);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueId]);

  const filtered = useMemo(() => {
    const q = norm(query);
    if (!q) return vehicles.slice(0, maxItems);

    const scored = vehicles
      .map((v) => {
        const plate = norm(v.plate);
        const name = norm(v.name);
        const hay = `${plate} ${name}`.trim();

        // scoring simples: começa com -> melhor
        let score = 0;
        if (plate.startsWith(q)) score += 3;
        if (name && name.startsWith(q)) score += 2;
        if (hay.includes(q)) score += 1;

        return { v, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxItems)
      .map((x) => x.v);

    return scored;
  }, [vehicles, query, maxItems]);

  const pick = (v) => {
    onChangeId?.(v.id);
    const label = `${v.plate}${v.name ? ` — ${v.name}` : ""}`;
    setQuery(label);
    setOpen(false);
  };

  const clear = () => {
    onChangeId?.("");
    setQuery("");
    setOpen(false);
  };

  const onBlur = () => {
    // delay p/ permitir click na lista antes de fechar
    blurTimer.current = window.setTimeout(() => setOpen(false), 150);
  };

  const onFocus = () => {
    if (blurTimer.current) window.clearTimeout(blurTimer.current);
    setOpen(true);
  };

  return (
    <div style={{ position: "relative" }}>
      <div className="field">
        <div className="label">Veículo</div>

        <div style={{ display: "flex", gap: 8 }}>
          <input
            className="input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              // se usuário começa a digitar algo diferente do selecionado, “desseleciona”
              if (valueId) onChangeId?.("");
            }}
            onFocus={onFocus}
            onBlur={onBlur}
            placeholder={placeholder}
            disabled={disabled}
            autoComplete="off"
          />

          <button
            type="button"
            className="button button--secondary"
            onClick={clear}
            disabled={disabled || (!query && !valueId)}
            title="Limpar"
          >
            Limpar
          </button>
        </div>

        {valueId && selected ? (
          <div className="card__sub">
            Selecionado: <b>{selected.plate}</b>
            {selected.name ? ` — ${selected.name}` : ""}
          </div>
        ) : (
          <div className="card__sub">
            Digite para filtrar e selecione na lista.
          </div>
        )}
      </div>

      {open && !disabled ? (
        <div
          className="card"
          style={{
            position: "absolute",
            zIndex: 20,
            left: 0,
            right: 0,
            marginTop: 6,
          }}
        >
          <div className="card__body" style={{ padding: 8 }}>
            {filtered.length === 0 ? (
              <div className="card__sub">Nenhum veículo encontrado.</div>
            ) : (
              <div className="stack" style={{ gap: 6 }}>
                {filtered.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className="button button--secondary"
                    style={{
                      justifyContent: "space-between",
                      display: "flex",
                      width: "100%",
                    }}
                    onMouseDown={(e) => e.preventDefault()} // evita perder foco antes do click
                    onClick={() => pick(v)}
                  >
                    <span>
                      <b>{v.plate}</b>
                      {v.name ? ` — ${v.name}` : ""}
                    </span>
                    <span className="badge">Selecionar</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
