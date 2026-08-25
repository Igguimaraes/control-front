const RAW_BASE = import.meta.env.VITE_API_URL;

const BASE = String(RAW_BASE || "")
  .trim()
  .replace(/\/+$/, "");

function getCompanyToken() {
  return localStorage.getItem("token") || "";
}
function getPlatformToken() {
  return localStorage.getItem("platformToken") || "";
}
function getLocationId() {
  return localStorage.getItem("locationId") || "";
}

function isPlatformPath(path) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return cleanPath.startsWith("/platform/");
}

/**
 * request(path, options, meta)
 * meta:
 *  - skipAuth: não envia Authorization
 *  - skipTenant: não envia x-location-id
 *  - authMode: "company" | "platform" (força token)
 */
async function request(path, options = {}, meta = {}) {
  if (!BASE) {
    throw new Error(
      "VITE_API_URL não definido. Configure no .env: VITE_API_URL=http://SEU_IP:5010",
    );
  }

  const cleanPath = path.startsWith("/") ? path : `/${path}`;

  // Decide qual token usar
  let token = "";
  const forced = meta.authMode;

  if (meta.skipAuth) {
    token = "";
  } else if (forced === "platform") {
    token = getPlatformToken();
  } else if (forced === "company") {
    token = getCompanyToken();
  } else {
    // auto
    token = isPlatformPath(cleanPath) ? getPlatformToken() : getCompanyToken();
  }

  const locationId = getLocationId();

  // Para /platform/*, tenant nunca deve ir
  const autoSkipTenant = isPlatformPath(cleanPath);

  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(meta.skipAuth ? {} : token ? { Authorization: `Bearer ${token}` } : {}),
    ...(meta.skipTenant || autoSkipTenant
      ? {}
      : locationId
        ? { "x-location-id": locationId }
        : {}),
    ...(options.headers || {}),
  };

  const url = `${BASE}${cleanPath}`;
  const res = await fetch(url, { ...options, headers });

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json().catch(() => null)
    : await res.text().catch(() => "");

  if (!res.ok) {
    const backendMsg =
      typeof data === "string" ? data : data?.error || data?.message || "";

    const msg =
      backendMsg ||
      `Erro HTTP ${res.status} em ${cleanPath} (verifique CORS / credenciais)`;

    const err = new Error(msg);
    err.status = res.status;
    err.url = url;
    err.payload = data;
    throw err;
  }

  return data;
}

async function downloadFile(path, params = {}, meta = {}) {
  if (!BASE) {
    throw new Error(
      "VITE_API_URL não definido. Configure no .env: VITE_API_URL=http://SEU_IP:5010",
    );
  }

  const cleanPath = path.startsWith("/") ? path : `/${path}`;

  // Decide qual token usar (mesma regra do request)
  let token = "";
  const forced = meta.authMode;

  if (meta.skipAuth) {
    token = "";
  } else if (forced === "platform") {
    token = getPlatformToken();
  } else if (forced === "company") {
    token = getCompanyToken();
  } else {
    token = isPlatformPath(cleanPath) ? getPlatformToken() : getCompanyToken();
  }

  const locationId = getLocationId();

  // Para /platform/*, tenant nunca deve ir
  const autoSkipTenant = isPlatformPath(cleanPath);

  const headers = {
    ...(meta.skipAuth ? {} : token ? { Authorization: `Bearer ${token}` } : {}),
    ...(meta.skipTenant || autoSkipTenant
      ? {}
      : locationId
        ? { "x-location-id": locationId }
        : {}),
  };

  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "") return;
    qs.set(k, String(v));
  });

  const url = `${BASE}${cleanPath}${qs.toString() ? `?${qs.toString()}` : ""}`;

  const res = await fetch(url, { method: "GET", headers });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Erro HTTP ${res.status} ao baixar arquivo.`);
  }

  const blob = await res.blob();

  // tenta pegar filename do header
  const disp = res.headers.get("content-disposition") || "";
  const match = disp.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || "export.csv";

  const link = document.createElement("a");
  link.href = window.URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(link.href);

  return { ok: true, filename };
}

export const api = {
  // ============ COMPANY AUTH ============
  loginPin: (payload) =>
    request(
      "/auth/pin",
      { method: "POST", body: JSON.stringify(payload) },
      { skipAuth: true, skipTenant: true },
    ),

  // tenant routes
  getTanks: () => request("/tanks", { method: "GET" }),
  getVehicles: () => request("/vehicles", { method: "GET" }),
  getOperators: () => request("/users/operators", { method: "GET" }),

  createTransaction: (payload) =>
    request("/transactions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getTransactions: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v === undefined || v === null || v === "") return;
      qs.set(k, String(v));
    });
    const query = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/transactions${query}`, { method: "GET" });
  },

  // ===== ADMIN (tenant admin) =====
  adminGetLocations: () => request("/admin/locations", { method: "GET" }),
  adminCreateLocation: (payload) =>
    request("/admin/locations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  adminGetUsers: () => request("/admin/users", { method: "GET" }),
  adminCreateUser: (payload) =>
    request("/admin/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  adminGetUserLocations: (userId) =>
    request(`/admin/users/${userId}/locations`, { method: "GET" }),

  adminSetUserLocations: (userId, payload) =>
    request(`/admin/users/${userId}/locations`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // ===== ADMIN TANKS =====
  adminGetTanks: (locationId) =>
    request(`/admin/tanks?locationId=${encodeURIComponent(locationId)}`, {
      method: "GET",
    }),

  adminCreateTank: (payload) =>
    request("/admin/tanks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  adminUpdateTank: (tankId, payload) =>
    request(`/admin/tanks/${tankId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // ADMIN - Vehicles
  adminGetVehicles: (locationId) =>
    request(`/admin/vehicles?locationId=${encodeURIComponent(locationId)}`, {
      method: "GET",
    }),

  adminCreateVehicle: (payload) =>
    request("/admin/vehicles", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  adminUpdateVehicle: (id, payload) =>
    request(`/admin/vehicles/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Tanque historico (tenant)
  createStockIn: (payload) =>
    request("/stock/in", { method: "POST", body: JSON.stringify(payload) }),

  getStockIn: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v === undefined || v === null || v === "") return;
      qs.set(k, String(v));
    });
    const query = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/stock/in${query}`, { method: "GET" });
  },

  // Reports consumo (tenant)
  getVehicleConsumption: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v === undefined || v === null || v === "") return;
      qs.set(k, String(v));
    });
    const query = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/reports/vehicle-consumption${query}`, { method: "GET" });
  },

  // ============ PLATFORM AUTH ============
  // ⚠️ ajuste conforme seu backend real:
  // Se sua rota é /platform/auth/login (como você mostrou), use ela.
  platformLogin: (payload) =>
    request(
      "/platform/auth/login",
      { method: "POST", body: JSON.stringify(payload) },
      { skipAuth: true, skipTenant: true },
    ),

  // ============ PLATFORM COMPANIES ============
  platformGetCompanies: () =>
    request("/platform/companies", { method: "GET" }, { authMode: "platform" }),

  platformCreateCompany: (payload) =>
    request(
      "/platform/companies",
      { method: "POST", body: JSON.stringify(payload) },
      { authMode: "platform" },
    ),

  platformUpdateCompany: (id, payload) =>
    request(
      `/platform/companies/${id}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      { authMode: "platform" },
    ),

  // export CSV

  downloadTransactionsCSV: (params = {}) =>
    downloadFile("/reports/transactions.csv", params, { skipTenant: false }),
};
