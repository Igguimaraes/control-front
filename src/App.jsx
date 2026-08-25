import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./services/api";

import Dashboard from "./screens/Dashboard";
import FuelScreen from "./screens/Fuel";
import History from "./screens/History";
import Admin from "./screens/Admin/Admin";
import StockIn from "./screens/StockIn";
import Consumption from "./screens/Consumption";
import Platform from "./screens/Platform";

function getStoredJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  // =========================
  // MODE: platform | company | choose
  // =========================
  const [mode, setMode] = useState(() => {
    const hasPlatform = !!localStorage.getItem("platformToken");
    const hasCompany = !!localStorage.getItem("token");
    if (hasPlatform) return "platform";
    if (hasCompany) return "company";
    return "choose";
  });

  // =========================
  // PLATFORM SESSION
  // =========================
  const [platformToken, setPlatformToken] = useState(
    () => localStorage.getItem("platformToken") || "",
  );
  const [platformUser, setPlatformUser] = useState(() =>
    getStoredJSON("platformUser", null),
  );

  const isPlatformLogged = !!platformToken;

  const savePlatformSession = (res) => {
    localStorage.setItem("platformToken", res.token);
    localStorage.setItem("platformUser", JSON.stringify(res.user));
    setPlatformToken(res.token);
    setPlatformUser(res.user);
    setMode("platform");
  };

  const clearPlatformSession = () => {
    localStorage.removeItem("platformToken");
    localStorage.removeItem("platformUser");
    setPlatformToken("");
    setPlatformUser(null);
    setMode("choose");
  };

  // =========================
  // COMPANY SESSION (seu fluxo atual)
  // =========================
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [company, setCompany] = useState(() => getStoredJSON("company", null));
  const [user, setUser] = useState(() => getStoredJSON("user", null));
  const [locations, setLocations] = useState(() =>
    getStoredJSON("locations", []),
  );
  const [locationId, setLocationId] = useState(
    () => localStorage.getItem("locationId") || "",
  );

  // ui
  const [screen, setScreen] = useState("dashboard"); // dashboard | fuel | history | admin | stockin | consumption
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // company login form
  const [companyCode, setCompanyCode] = useState(
    () => localStorage.getItem("companyCode") || "DEMO",
  );
  const [pin, setPin] = useState("");

  // platform login form
  const [platformEmail, setPlatformEmail] = useState("admin@platform.local");
  const [platformPass, setPlatformPass] = useState("Admin@123");

  // data
  const [tanks, setTanks] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [operators, setOperators] = useState([]);

  // fuel form
  const [tankId, setTankId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [liters, setLiters] = useState("");
  const [tankMeter, setTankMeter] = useState("");
  const [meterValue, setMeterValue] = useState("");
  const [driver, setDriver] = useState("");
  const [others, setOthers] = useState("");

  // submitting
  const [submittingFuel, setSubmittingFuel] = useState(false);

  // toast
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((variant, title, text) => {
    setToast({ variant, title, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const isCompanyLogged = !!token;

  const activeLocation = useMemo(() => {
    return (locations || []).find((l) => l.id === locationId) || null;
  }, [locations, locationId]);

  const handleSelectLocation = (id) => {
    localStorage.setItem("locationId", id);
    setLocationId(id);
    setTankId("");
    setVehicleId("");
    setScreen("dashboard");
    setError("");
  };

  const saveCompanySession = (res) => {
    localStorage.setItem("token", res.token);
    localStorage.setItem("company", JSON.stringify(res.company));
    localStorage.setItem("user", JSON.stringify(res.user));
    localStorage.setItem("locations", JSON.stringify(res.locations));

    setToken(res.token);
    setCompany(res.company);
    setUser(res.user);
    setLocations(res.locations);

    const prevLocId = localStorage.getItem("locationId") || "";
    const hasPrev = !!res.locations?.some((l) => l.id === prevLocId);
    const nextLocId = (hasPrev ? prevLocId : res.locations?.[0]?.id) || "";

    localStorage.setItem("locationId", nextLocId);
    setLocationId(nextLocId);

    setTanks([]);
    setVehicles([]);
    setOperators([]);
    setTankId("");
    setVehicleId("");
    setLiters("");
    setMeterValue("");
    setTankMeter("");
    setDriver("");
    setOthers("");

    setMode("company");
  };

  const clearCompanySession = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("company");
    localStorage.removeItem("user");
    localStorage.removeItem("locations");
    localStorage.removeItem("locationId");

    setToken("");
    setCompany(null);
    setUser(null);
    setLocations([]);
    setLocationId("");

    setTanks([]);
    setVehicles([]);
    setOperators([]);
    setScreen("dashboard");

    setMode("choose");
  };

  const loadBaseData = async () => {
    setError("");
    setLoading(true);
    try {
      const [t, v, o] = await Promise.all([
        api.getTanks(),
        api.getVehicles(),
        api.getOperators(),
      ]);

      setTanks(t.tanks || []);
      setVehicles(v.vehicles || []);
      setOperators(o.operators || []);

      if (!tankId && t.tanks?.[0]) setTankId(t.tanks[0].id);
      if (!vehicleId && v.vehicles?.[0]) setVehicleId(v.vehicles[0].id);
    } catch (e) {
      setError(e.message);
      showToast("error", "Falha ao carregar dados", e.message);
    } finally {
      setLoading(false);
    }
  };

  const refreshTanks = async () => {
    try {
      const t = await api.getTanks();
      setTanks(t.tanks || []);
    } catch (e) {
      setError(e.message);
    }
  };

  const searchTransactions = async (params) => {
    setError("");
    setLoading(true);
    try {
      const res = await api.getTransactions(params);
      return res;
    } catch (e) {
      setError(e.message);
      return {
        items: [],
        total: 0,
        take: params.take || 20,
        skip: params.skip || 0,
      };
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === "company" && isCompanyLogged && locationId) loadBaseData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, isCompanyLogged, locationId]);

  // =========================
  // LOGIN HANDLERS
  // =========================
  const handleCompanyLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const payload = {
        companyCode: String(companyCode || "")
          .trim()
          .toUpperCase(),
        pin: String(pin || "").trim(),
      };
      localStorage.setItem("companyCode", payload.companyCode);

      const res = await api.loginPin(payload);
      saveCompanySession(res);
      setPin("");
      setScreen("dashboard");

      showToast(
        "success",
        "Login OK ✅",
        `Bem-vindo, ${res.user?.name || "usuário"}!`,
      );
    } catch (e2) {
      setError(e2.message);
      showToast("error", "Falha no login", e2.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePlatformLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const payload = {
        email: String(platformEmail || "")
          .trim()
          .toLowerCase(),
        password: String(platformPass || ""),
      };

      const res = await api.platformLogin(payload);
      savePlatformSession(res);

      showToast(
        "success",
        "Plataforma ✅",
        `Bem-vindo, ${res.user?.name || res.user?.email || "admin"}!`,
      );
    } catch (e2) {
      setError(e2.message);
      showToast("error", "Falha no login (plataforma)", e2.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitFuel = async (e) => {
    e.preventDefault();
    if (submittingFuel) return;

    setError("");
    setSubmittingFuel(true);

    try {
      const payload = {
        tankId,
        vehicleId,
        liters,
        meterValue: meterValue ? Number(meterValue) : null,
        tankMeter: tankMeter ? Number(tankMeter) : null,
        occupants:
          driver || others
            ? {
                driver: driver || null,
                others: others
                  ? others
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                  : [],
              }
            : null,
      };

      await api.createTransaction(payload);

      setTankMeter("");
      setLiters("");
      setMeterValue("");
      setDriver("");
      setOthers("");

      showToast(
        "success",
        "Abastecimento registrado ✅",
        "Saldo atualizado e histórico salvo.",
      );
      window.scrollTo({ top: 0, behavior: "smooth" });

      await refreshTanks();
      setScreen("dashboard");
    } catch (e2) {
      setError(e2.message);
      showToast("error", "Falha ao registrar", e2.message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmittingFuel(false);
    }
  };

  // =========================
  // UI: TOAST
  // =========================
  const ToastUI = toast ? (
    <div className={`toast toast--${toast.variant}`}>
      <div className="toast__row">
        <div>
          <div className="toast__title">{toast.title}</div>
          {toast.text ? <div className="toast__text">{toast.text}</div> : null}
        </div>

        <button
          type="button"
          className="toast__close"
          onClick={() => setToast(null)}
          aria-label="Fechar"
        >
          ×
        </button>
      </div>
    </div>
  ) : null;

  // =========================
  // RENDER: CHOOSE
  // =========================
  if (mode === "choose") {
    return (
      <div className="page">
        {ToastUI}
        <div className="container">
          <div className="stack" style={{ maxWidth: 520, margin: "0 auto" }}>
            <div>
              <div className="header__title">Controle de Combustível</div>
              <div className="header__subtitle">Escolha o tipo de acesso</div>
            </div>

            {error ? (
              <div className="alert alert--error">
                <b>Erro:</b> {error}
              </div>
            ) : null}

            <div className="card">
              <div className="card__head">
                <div className="card__title">Acesso</div>
                <div className="card__sub">
                  Plataforma é separada do login das empresas.
                </div>
              </div>
              <div className="card__body">
                <div className="grid grid-2">
                  <button
                    className="button button--primary"
                    type="button"
                    onClick={() => {
                      setError("");
                      setMode("company");
                    }}
                  >
                    Entrar na Empresa
                  </button>

                  <button
                    className="button button--secondary"
                    type="button"
                    onClick={() => {
                      setError("");
                      setMode("platform");
                    }}
                  >
                    Espaço Plataforma
                  </button>
                </div>
              </div>
            </div>

            <div className="card__sub"></div>
          </div>
        </div>
      </div>
    );
  }

  // =========================
  // RENDER: PLATFORM
  // =========================
  if (mode === "platform") {
    if (!isPlatformLogged) {
      return (
        <div className="page">
          {ToastUI}
          <div className="container">
            <div className="stack" style={{ maxWidth: 520, margin: "0 auto" }}>
              <div>
                <div className="header__title">Plataforma</div>
                <div className="header__subtitle">Login do Super Admin</div>
              </div>

              {error ? (
                <div className="alert alert--error">
                  <b>Erro:</b> {error}
                </div>
              ) : null}

              <div className="card">
                <div className="card__head">
                  <div className="card__title">Acesso Plataforma</div>
                  <div className="card__sub">Email e senha</div>
                </div>
                <div className="card__body">
                  <form onSubmit={handlePlatformLogin} className="stack">
                    <div className="field">
                      <div className="label">Email</div>
                      <input
                        className="input"
                        value={platformEmail}
                        onChange={(e) => setPlatformEmail(e.target.value)}
                        placeholder="admin@platform.local"
                        required
                        disabled={loading}
                      />
                    </div>

                    <div className="field">
                      <div className="label">Senha</div>
                      <input
                        className="input"
                        type="password"
                        value={platformPass}
                        onChange={(e) => setPlatformPass(e.target.value)}
                        placeholder="********"
                        required
                        disabled={loading}
                      />
                    </div>

                    <div className="grid grid-2">
                      <button
                        className="button button--primary"
                        disabled={loading}
                        type="submit"
                      >
                        {loading ? "Entrando..." : "Entrar"}
                      </button>

                      <button
                        className="button button--secondary"
                        type="button"
                        onClick={() => {
                          setError("");
                          setMode("choose");
                        }}
                        disabled={loading}
                      >
                        Voltar
                      </button>
                    </div>
                  </form>
                </div>
              </div>

              {loading ? (
                <div className="skeleton">
                  <div className="shimmer shimmer--lg" />
                  <div
                    style={{ marginTop: 10 }}
                    className="shimmer shimmer--md"
                  />
                  <div
                    style={{ marginTop: 8 }}
                    className="shimmer shimmer--md"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      );
    }

    // logado: renderiza Platform.jsx direto (sem depender de empresa)
    return (
      <div className="page">
        {ToastUI}
        <Platform
          platformUser={platformUser}
          onLogout={clearPlatformSession}
          loading={loading}
          setLoading={setLoading}
          setError={setError}
          showToast={showToast}
        />
      </div>
    );
  }

  // =========================
  // RENDER: COMPANY
  // =========================
  if (!isCompanyLogged) {
    return (
      <div className="page">
        {ToastUI}
        <div className="container">
          <div className="stack" style={{ maxWidth: 520, margin: "0 auto" }}>
            <div>
              <div className="header__title">Controle de Combustível</div>
              <div className="header__subtitle">Login por empresa + PIN</div>
            </div>

            {error ? (
              <div className="alert alert--error">
                <b>Erro:</b> {error}
              </div>
            ) : null}

            <div className="card">
              <div className="card__head">
                <div className="card__title">Acesso</div>
                <div className="card__sub">
                  Digite o código da empresa e seu PIN.
                </div>
              </div>
              <div className="card__body">
                <form onSubmit={handleCompanyLogin} className="stack">
                  <div className="field">
                    <div className="label">Código da empresa</div>
                    <input
                      className="input"
                      value={companyCode}
                      onChange={(e) => setCompanyCode(e.target.value)}
                      placeholder="Ex: MINHA EMPRESA"
                      required
                      disabled={loading}
                    />
                  </div>

                  <div className="field">
                    <div className="label">PIN</div>
                    <input
                      className="input"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Ex: 1111"
                      inputMode="numeric"
                      required
                      disabled={loading}
                    />
                  </div>

                  <div className="grid grid-2">
                    <button
                      className="button button--primary"
                      disabled={loading}
                      type="submit"
                    >
                      {loading ? "Entrando..." : "Entrar"}
                    </button>

                    <button
                      className="button button--secondary"
                      type="button"
                      onClick={() => {
                        setError("");
                        setMode("choose");
                      }}
                      disabled={loading}
                    >
                      Voltar
                    </button>
                  </div>

                  <div className="card__sub">
                    Digite nome da empresa e senha.
                  </div>
                </form>
              </div>
            </div>

            {loading ? (
              <div className="skeleton">
                <div className="shimmer shimmer--lg" />
                <div
                  style={{ marginTop: 10 }}
                  className="shimmer shimmer--md"
                />
                <div style={{ marginTop: 8 }} className="shimmer shimmer--md" />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // logged company UI
  return (
    <div className="page">
      {ToastUI}

      <div className="container">
        <div className="header">
          <div>
            <div className="header__title">Controle de Combustível</div>
            <div className="header__subtitle">
              {company?.name} •{" "}
              {user?.role === "ADMIN" ? (
                <span
                  style={{
                    display: "inline-flex",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <span>Unidade:</span>
                  <select
                    className="select"
                    value={locationId}
                    onChange={(e) => handleSelectLocation(e.target.value)}
                    style={{ padding: "8px 10px", borderRadius: 10 }}
                  >
                    {(locations || []).map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </span>
              ) : (
                <span>{activeLocation?.name || "Unidade"}</span>
              )}{" "}
              • {user?.name} ({user?.role})
            </div>
          </div>

          <div className="nav">
            {user?.role === "ADMIN" ? (
              <button
                className={`button ${screen === "admin" ? "button--primary" : "button--secondary"}`}
                onClick={() => setScreen("admin")}
              >
                Admin
              </button>
            ) : null}

            <button
              className={`button ${screen === "dashboard" ? "button--primary" : "button--secondary"}`}
              onClick={() => setScreen("dashboard")}
            >
              Dashboard
            </button>

            <button
              className={`button ${screen === "fuel" ? "button--primary" : "button--secondary"}`}
              onClick={() => setScreen("fuel")}
            >
              Abastecer
            </button>

            <button
              className="button button--secondary"
              onClick={loadBaseData}
              disabled={loading}
            >
              Atualizar
            </button>

            <button
              className={`button ${screen === "history" ? "button--primary" : "button--secondary"}`}
              onClick={() => {
                setError("");
                setScreen("history");
              }}
            >
              Histórico
            </button>

            <button
              className={`button ${screen === "stockin" ? "button--primary" : "button--secondary"}`}
              onClick={() => setScreen("stockin")}
            >
              Entrada (Estoque)
            </button>

            <button
              className={`button ${screen === "consumption" ? "button--primary" : "button--secondary"}`}
              onClick={() => {
                setError("");
                setScreen("consumption");
              }}
            >
              Consumo
            </button>

            <button
              className="button button--ghost"
              onClick={clearCompanySession}
            >
              Sair
            </button>
          </div>
        </div>

        {error ? (
          <div style={{ marginTop: 12 }} className="alert alert--error">
            <b>Erro:</b> {error}
          </div>
        ) : null}

        {loading ? (
          <div style={{ marginTop: 12 }} className="skeleton">
            <div className="shimmer shimmer--lg" />
            <div style={{ marginTop: 10 }} className="shimmer shimmer--md" />
            <div style={{ marginTop: 8 }} className="shimmer shimmer--md" />
            <div
              style={{ marginTop: 8, width: "70%" }}
              className="shimmer shimmer--md"
            />
          </div>
        ) : null}

        {screen === "dashboard" ? (
          <Dashboard tanks={tanks} />
        ) : screen === "fuel" ? (
          <FuelScreen
            company={company}
            tankMeter={tankMeter}
            setTankMeter={setTankMeter}
            tanks={tanks}
            vehicles={vehicles}
            tankId={tankId}
            setTankId={setTankId}
            vehicleId={vehicleId}
            setVehicleId={setVehicleId}
            liters={liters}
            setLiters={setLiters}
            meterValue={meterValue}
            setMeterValue={setMeterValue}
            driver={driver}
            setDriver={setDriver}
            others={others}
            setOthers={setOthers}
            loading={submittingFuel}
            onSubmit={handleSubmitFuel}
            submitting={submittingFuel}
          />
        ) : screen === "stockin" ? (
          <StockIn
            tanks={tanks}
            tankId={tankId}
            setTankId={setTankId}
            loading={loading}
            setLoading={setLoading}
            setError={setError}
            showToast={showToast}
            onDone={async () => {
              await refreshTanks();
              setScreen("dashboard");
            }}
          />
        ) : screen === "history" ? (
          <History
            tanks={tanks}
            vehicles={vehicles}
            operators={operators}
            loading={loading}
            error={error}
            onSearch={searchTransactions}
          />
        ) : screen === "consumption" ? (
          <Consumption
            vehicles={vehicles}
            loading={loading}
            setLoading={setLoading}
            setError={setError}
            showToast={showToast}
          />
        ) : (
          <Admin
            loading={loading}
            setLoading={setLoading}
            setError={setError}
            showToast={showToast}
          />
        )}
      </div>
    </div>
  );
}
