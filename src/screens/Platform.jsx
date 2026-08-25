import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";

function badgeClass(active) {
  return active ? "badge" : "badge badge--danger";
}

function normalizeCode(v) {
  return String(v || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function isValidCode(code) {
  return /^[A-Z0-9_]{2,20}$/.test(code);
}

function isValidPin(pin) {
  return /^\d{4,8}$/.test(String(pin || "").trim());
}

export default function Platform({ loading, setLoading, setError, showToast }) {
  // auth (plataforma)
  const [platformToken, setPlatformToken] = useState(
    () => localStorage.getItem("platformToken") || "",
  );
  const isLogged = !!platformToken;

  // login form
  const [email, setEmail] = useState("admin@platform.local");
  const [password, setPassword] = useState("Admin@123");

  // data
  const [companies, setCompanies] = useState([]);

  // filters
  const [q, setQ] = useState("");

  // create form
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  // ✅ novos campos: bootstrap admin + unidade
  const [adminName, setAdminName] = useState("Administrador");
  const [adminPin, setAdminPin] = useState("1111");
  const [locationName, setLocationName] = useState("Matriz");

  const [requireTankMeter, setRequireTankMeter] = useState(false);

  const applyToken = (t) => {
    localStorage.setItem("platformToken", t);
    setPlatformToken(t);
  };

  const logout = () => {
    localStorage.removeItem("platformToken");
    setPlatformToken("");
    setCompanies([]);
  };

  const loadCompanies = async () => {
    setError?.("");
    setLoading?.(true);
    try {
      const res = await api.platformGetCompanies();
      setCompanies(res.companies || []);
    } catch (e) {
      setCompanies([]);
      setError?.(e.message);
      showToast?.("error", "Erro ao carregar empresas", e.message);
    } finally {
      setLoading?.(false);
    }
  };

  useEffect(() => {
    if (isLogged) loadCompanies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLogged]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError?.("");
    setLoading?.(true);
    try {
      const res = await api.platformLogin({
        email: String(email || "")
          .trim()
          .toLowerCase(),
        password: String(password || ""),
      });

      applyToken(res.token);
      showToast?.("success", "Login plataforma ✅", res.user?.email || "ok");

      // já carrega lista
      await loadCompanies();
    } catch (e2) {
      setError?.(e2.message);
      showToast?.("error", "Falha no login plataforma", e2.message);
    } finally {
      setLoading?.(false);
    }
  };

  const canCreate = useMemo(() => {
    const cleanName = String(name || "").trim();
    const cleanCode = normalizeCode(code);
    const cleanAdminName = String(adminName || "").trim();
    const cleanAdminPin = String(adminPin || "").trim();
    return (
      cleanName.length > 0 &&
      isValidCode(cleanCode) &&
      cleanAdminName.length > 0 &&
      isValidPin(cleanAdminPin)
    );
  }, [name, code, adminName, adminPin]);

  const handleCreateCompany = async (e) => {
    e.preventDefault();

    const cleanName = String(name || "").trim();
    const cleanCode = normalizeCode(code);

    const cleanAdminName = String(adminName || "Admin").trim();
    const cleanAdminPin = String(adminPin || "").trim();
    const cleanLocationName =
      String(locationName || "Matriz").trim() || "Matriz";

    // validações firmes (evita erros do backend)
    if (!cleanName) {
      const msg = "Nome da empresa é obrigatório.";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }
    if (!isValidCode(cleanCode)) {
      const msg = "Code inválido. Use 2-20 chars: A-Z, 0-9 ou _";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }
    if (!cleanAdminName) {
      const msg = "Nome do admin inicial é obrigatório.";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }
    if (!isValidPin(cleanAdminPin)) {
      const msg = "PIN do admin inválido. Use 4 a 8 dígitos (ex: 1234).";
      setError?.(msg);
      showToast?.("error", "Erro", msg);
      return;
    }

    setError?.("");
    setLoading?.(true);
    try {
      const res = await api.platformCreateCompany({
        name: cleanName,
        code: cleanCode,
        requireTankMeter,
        adminName: cleanAdminName,
        adminPin: cleanAdminPin,
        locationName: cleanLocationName,
      });

      // reset form
      setName("");
      setCode("");
      setRequireTankMeter(false);

      // mantém admin/unidade como padrão (facilita criar várias empresas)
      // setAdminName("Administrador");
      // setAdminPin("1111");
      // setLocationName("Matriz");

      showToast?.(
        "success",
        "Empresa criada ✅",
        `Code: ${cleanCode} | Admin PIN: ${cleanAdminPin}`,
      );

      await loadCompanies();

      // dica útil: se backend devolver bootstrap, você pode mostrar também:
      // res.bootstrap?.adminUser?.id etc.
      return res;
    } catch (e2) {
      setError?.(e2.message);
      showToast?.("error", "Erro ao criar empresa", e2.message);
    } finally {
      setLoading?.(false);
    }
  };

  const toggleActive = async (c) => {
    setError?.("");
    setLoading?.(true);
    try {
      await api.platformUpdateCompany(c.id, { isActive: !c.isActive });
      showToast?.(
        "success",
        "Atualizado ✅",
        `${c.code} ${!c.isActive ? "ativada" : "desativada"}`,
      );
      await loadCompanies();
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Erro ao atualizar", e.message);
    } finally {
      setLoading?.(false);
    }
  };

  const toggleRequireTankMeter = async (c) => {
    setError?.("");
    setLoading?.(true);
    try {
      await api.platformUpdateCompany(c.id, {
        requireTankMeter: !c.requireTankMeter,
      });
      showToast?.(
        "success",
        "Atualizado ✅",
        `${c.code} requireTankMeter=${!c.requireTankMeter}`,
      );
      await loadCompanies();
    } catch (e) {
      setError?.(e.message);
      showToast?.("error", "Erro ao atualizar", e.message);
    } finally {
      setLoading?.(false);
    }
  };

  const filtered = useMemo(() => {
    const term = String(q || "")
      .trim()
      .toUpperCase();
    if (!term) return companies;

    return (companies || []).filter((c) => {
      const a = String(c.code || "").toUpperCase();
      const b = String(c.name || "").toUpperCase();
      return a.includes(term) || b.includes(term);
    });
  }, [companies, q]);

  const total = companies.length;
  const codePreview = normalizeCode(code);
  const codeOk = codePreview ? isValidCode(codePreview) : true;
  const pinOk = adminPin ? isValidPin(adminPin) : true;

  return (
    <section style={{ marginTop: 16 }}>
      <div className="card">
        <div className="card__head">
          <div className="card__title">Plataforma</div>
          <div className="card__sub">
            Acesso global: criar empresas, ativar/desativar e flags.
          </div>
        </div>

        <div className="card__body">
          {!isLogged ? (
            <form
              onSubmit={handleLogin}
              className="stack"
              style={{ maxWidth: 520 }}
            >
              <div className="field">
                <div className="label">Email</div>
                <input
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@platform.local"
                  disabled={loading}
                  required
                />
              </div>

              <div className="field">
                <div className="label">Senha</div>
                <input
                  className="input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>

              <button
                className="button button--primary"
                disabled={loading}
                type="submit"
              >
                {loading ? "Entrando..." : "Entrar (Plataforma)"}
              </button>

              <div className="card__sub"> Somente pessoas Autorizadas </div>
            </form>
          ) : (
            <div className="stack">
              <div className="nav" style={{ justifyContent: "space-between" }}>
                <div className="card__sub">Total: {total}</div>

                <div className="nav">
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={loadCompanies}
                    disabled={loading}
                  >
                    Atualizar
                  </button>

                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={logout}
                    disabled={loading}
                  >
                    Sair
                  </button>
                </div>
              </div>

              <div className="card">
                <div className="card__head">
                  <div className="card__title">Criar empresa</div>
                  <div className="card__sub">
                    Cria empresa + primeira unidade + admin inicial (PIN) para
                    já conseguir logar.
                  </div>
                </div>

                <div className="card__body">
                  <form onSubmit={handleCreateCompany} className="stack">
                    <div className="grid grid-3" style={{ alignItems: "end" }}>
                      <div className="field">
                        <div className="label">Nome</div>
                        <input
                          className="input"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Ex: Agro S/A"
                          disabled={loading}
                          required
                        />
                      </div>

                      <div className="field">
                        <div className="label">Code</div>
                        <input
                          className="input"
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                          placeholder="Ex: AGROABC"
                          disabled={loading}
                          required
                        />
                        <div className="card__sub">
                          Somente A-Z / 0-9 / _ (2 a 20 chars) • Preview:{" "}
                          <b>{codePreview || "—"}</b>{" "}
                          {!codeOk ? (
                            <span className="badge badge--danger">
                              inválido
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="field">
                        <label
                          className="card__sub"
                          style={{
                            display: "flex",
                            gap: 10,
                            alignItems: "center",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={requireTankMeter}
                            onChange={(e) =>
                              setRequireTankMeter(e.target.checked)
                            }
                            disabled={loading}
                          />
                          Exigir totalizador do tanque
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-3" style={{ alignItems: "end" }}>
                      <div className="field">
                        <div className="label">Unidade inicial</div>
                        <input
                          className="input"
                          value={locationName}
                          onChange={(e) => setLocationName(e.target.value)}
                          placeholder="Ex: Matriz"
                          disabled={loading}
                        />
                        <div className="card__sub">
                          Se deixar vazio, usamos “Matriz”.
                        </div>
                      </div>

                      <div className="field">
                        <div className="label">Nome do admin inicial</div>
                        <input
                          className="input"
                          value={adminName}
                          onChange={(e) => setAdminName(e.target.value)}
                          placeholder="Ex: Admin"
                          disabled={loading}
                          required
                        />
                      </div>

                      <div className="field">
                        <div className="label">PIN do admin (4-8 dígitos)</div>
                        <input
                          className="input"
                          value={adminPin}
                          onChange={(e) => setAdminPin(e.target.value)}
                          placeholder="Ex: 1234"
                          inputMode="numeric"
                          disabled={loading}
                          required
                        />
                        <div className="card__sub">
                          {!pinOk ? (
                            <span className="badge badge--danger">
                              PIN inválido
                            </span>
                          ) : (
                            "Use números. Ex: 1234"
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="nav" style={{ marginTop: 6 }}>
                      <button
                        className="button button--primary"
                        type="submit"
                        disabled={loading || !canCreate}
                        title={
                          canCreate
                            ? "Criar empresa"
                            : "Preencha corretamente (code e PIN válidos)"
                        }
                      >
                        {loading ? "Criando..." : "Criar empresa"}
                      </button>

                      <div className="card__sub">
                        Depois do create, você consegue logar na empresa usando{" "}
                        <b>Code</b> + <b>PIN do admin</b>.
                      </div>
                    </div>
                  </form>
                </div>
              </div>

              <div className="grid grid-2" style={{ alignItems: "end" }}>
                <div className="field">
                  <div className="label">Buscar (nome ou code)</div>
                  <input
                    className="input"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Ex: DEMO ou AGRO"
                    disabled={loading}
                  />
                </div>
                <div className="card__sub" style={{ textAlign: "right" }}>
                  Mostrando: <b>{filtered.length}</b>
                </div>
              </div>

              <div className="grid grid-2">
                {filtered.map((c) => (
                  <div key={c.id} className="card">
                    <div className="card__body stack">
                      <div className="card__title">
                        {c.name} <span className="badge">{c.code}</span>{" "}
                        <span className={badgeClass(c.isActive)}>
                          {c.isActive ? "ATIVA" : "INATIVA"}
                        </span>
                      </div>

                      <div className="card__sub">
                        Unidades: <b>{c._count?.locations ?? 0}</b> • Usuários:{" "}
                        <b>{c._count?.users ?? 0}</b>
                      </div>

                      <div className="card__sub">
                        requireTankMeter: <b>{String(!!c.requireTankMeter)}</b>
                      </div>

                      <div className="nav" style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="button button--secondary"
                          onClick={() => toggleRequireTankMeter(c)}
                          disabled={loading}
                        >
                          Toggle totalizador
                        </button>

                        <button
                          type="button"
                          className={`button ${
                            c.isActive ? "button--secondary" : "button--primary"
                          }`}
                          onClick={() => toggleActive(c)}
                          disabled={loading}
                        >
                          {c.isActive ? "Desativar" : "Ativar"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {filtered.length === 0 ? (
                  <div className="card__sub">Nenhuma empresa encontrada.</div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
