import { useState } from "react";
import { api } from "../../services/api";

export default function AdminLocations({
  locations = [],
  loading,
  setLoading,
  setError,
  showToast,
  onChanged, // chama loadAll do container
}) {
  const [name, setName] = useState("");

  const handleCreate = async (e) => {
    e.preventDefault();
    const clean = String(name || "").trim();
    if (!clean) return;

    setError?.("");
    setLoading?.(true);
    try {
      await api.adminCreateLocation({ name: clean });
      setName("");
      showToast?.("success", "Unidade criada ✅", "Nova unidade adicionada.");
      await onChanged?.();
    } catch (err) {
      setError?.(err.message);
      showToast?.("error", "Erro ao criar unidade", err.message);
    } finally {
      setLoading?.(false);
    }
  };

  return (
    <div className="stack">
      <div>
        <div className="card__title">Unidades</div>
        <div className="card__sub">
          Gerencie as unidades (fazendas, filiais, locais).
        </div>
      </div>

      <form onSubmit={handleCreate} className="card">
        <div className="card__body grid grid-2">
          <div className="field">
            <div className="label">Nome da unidade</div>
            <input
              className="input"
              placeholder="Ex: Fazenda América"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <button
            className="button button--primary"
            type="submit"
            disabled={loading}
          >
            {loading ? "Criando..." : "Criar unidade"}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="skeleton">
          <div className="shimmer shimmer--md" />
          <div style={{ marginTop: 8 }} className="shimmer shimmer--md" />
        </div>
      ) : (
        <div className="grid grid-2">
          {locations.map((loc) => (
            <div key={loc.id} className="card">
              <div className="card__body">
                <div className="card__title">{loc.name}</div>
                <div className="card__sub">{loc.id}</div>
              </div>
            </div>
          ))}

          {locations.length === 0 ? (
            <div className="card__sub">Nenhuma unidade cadastrada.</div>
          ) : null}
        </div>
      )}
    </div>
  );
}
