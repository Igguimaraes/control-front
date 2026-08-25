import { useState } from "react";
import { api } from "../../services/api";

function roleLabel(r) {
  if (r === "ADMIN") return "Admin";
  if (r === "SUPERVISOR") return "Supervisor";
  return "Operador";
}

export default function AdminUsers({
  users = [],
  loading,
  setLoading,
  setError,
  showToast,
  onChanged, // chama loadAll do container
}) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [role, setRole] = useState("OPERATOR");

  const handleCreate = async (e) => {
    e.preventDefault();

    const cleanName = String(name || "").trim();
    const cleanPin = String(pin || "").trim();

    if (!cleanName) {
      const msg = "Nome é obrigatório.";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }
    if (!cleanPin || cleanPin.length < 4) {
      const msg = "PIN obrigatório (mín. 4 dígitos).";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }

    setError?.("");
    setLoading?.(true);
    try {
      await api.adminCreateUser({
        name: cleanName,
        pin: cleanPin,
        role,
        isActive: true,
      });

      setName("");
      setPin("");
      setRole("OPERATOR");

      showToast?.("success", "Usuário criado ✅", "Novo usuário cadastrado.");
      await onChanged?.();
    } catch (err) {
      setError?.(err.message);
      showToast?.("error", "Erro ao criar usuário", err.message);
    } finally {
      setLoading?.(false);
    }
  };

  return (
    <div className="stack">
      <div>
        <div className="card__title">Usuários</div>
        <div className="card__sub">
          Crie usuários e defina o tipo de acesso.
        </div>
      </div>

      <form onSubmit={handleCreate} className="card">
        <div className="card__body grid grid-3">
          <div className="field">
            <div className="label">Nome</div>
            <input
              className="input"
              placeholder="Ex: Operador João"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="field">
            <div className="label">PIN</div>
            <input
              className="input"
              placeholder="Ex: 1234"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
            />
          </div>

          <div className="field">
            <div className="label">Role</div>
            <select
              className="select"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="OPERATOR">OPERATOR</option>
              <option value="SUPERVISOR">SUPERVISOR</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>

          <button
            className="button button--primary"
            type="submit"
            disabled={loading}
          >
            {loading ? "Criando..." : "Criar usuário"}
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
          {users.map((u) => (
            <div key={u.id} className="card">
              <div className="card__body">
                <div className="card__title">
                  {u.name} <span className="badge">{roleLabel(u.role)}</span>
                </div>
                <div className="card__sub">
                  {u.id} • {u.isActive ? "Ativo" : "Inativo"}
                </div>
              </div>
            </div>
          ))}

          {users.length === 0 ? (
            <div className="card__sub">Nenhum usuário cadastrado.</div>
          ) : null}
        </div>
      )}
    </div>
  );
}
