async function request(path, options = {}) {
  const isForm = options.body instanceof FormData;
  const headers = { ...options.headers };
  if (!isForm && options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(path, {
    credentials: "include",
    ...options,
    headers,
  });
  if (res.status === 401) {
    const err = new Error("unauthorized");
    err.status = 401;
    throw err;
  }
  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : await res.text();
  if (!res.ok) {
    const message = typeof data === "string" ? data : data.error || "Request failed";
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  me: () => request("/auth/me"),
  logout: () => request("/auth/logout", { method: "POST" }),
  folders: () => request("/api/folders"),
  createFolder: (name) => request("/api/folders", { method: "POST", body: JSON.stringify({ name }) }),
  renameFolder: (id, name) => request(`/api/folders/${id}`, { method: "PATCH", body: JSON.stringify({ name }) }),
  deleteFolder: (id) => request(`/api/folders/${id}`, { method: "DELETE" }),
  notes: (folderId) => {
    const q = folderId ? `?folderId=${encodeURIComponent(folderId)}` : "";
    return request(`/api/notes${q}`);
  },
  note: (id) => request(`/api/notes/${id}`),
  createNote: (payload) => request("/api/notes", { method: "POST", body: JSON.stringify(payload) }),
  updateNote: (id, payload) => request(`/api/notes/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteNote: (id) => request(`/api/notes/${id}`, { method: "DELETE" }),
  transcribeChunk: (blob, offsetSeconds, filename = "chunk.wav") => {
    const form = new FormData();
    form.append("audio", blob, filename);
    form.append("offsetSeconds", String(offsetSeconds));
    return request("/api/transcribe/chunk", { method: "POST", body: form });
  },
};

export async function downloadExport(id, kind, title) {
  const res = await fetch(`/api/notes/${id}/export/${kind}`, { credentials: "include" });
  if (!res.ok) throw new Error("Export failed");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(title || "note").replace(/[^\w\s-]+/g, "").trim() || "note"}.${kind}`;
  a.click();
  URL.revokeObjectURL(url);
}
