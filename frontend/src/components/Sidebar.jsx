import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

export default function Sidebar({
  folders,
  folderId,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
}) {
  const { user, logout } = useAuth();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");

  async function submitNew(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    await onCreateFolder(name);
    setNewName("");
    setCreating(false);
  }

  async function submitRename(e) {
    e.preventDefault();
    const name = editName.trim();
    if (!name || !editingId) return;
    await onRenameFolder(editingId, name);
    setEditingId(null);
  }

  const itemClass = (active) =>
    `flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
      active ? "bg-white text-ink" : "text-muted hover:bg-white/60 hover:text-ink"
    }`;

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-sidebar">
      <div className="px-5 pt-6 pb-4">
        <NavLink to="/" className="font-serif text-xl tracking-tight">
          NoteTaker
        </NavLink>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <button type="button" className={itemClass(!folderId)} onClick={() => onSelectFolder(null)}>
          All notes
        </button>
        <button
          type="button"
          className={itemClass(folderId === "unfiled")}
          onClick={() => onSelectFolder("unfiled")}
        >
          Unfiled
        </button>

        <div className="mt-6 mb-2 flex items-center justify-between px-3">
          <span className="text-xs font-medium uppercase tracking-wider text-muted">Folders</span>
          <button
            type="button"
            className="text-lg leading-none text-muted hover:text-ink"
            onClick={() => setCreating(true)}
            aria-label="New folder"
          >
            +
          </button>
        </div>

        {creating && (
          <form onSubmit={submitNew} className="px-1 pb-2">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onBlur={() => {
                if (!newName.trim()) setCreating(false);
              }}
              placeholder="Biology, History…"
              className="w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm outline-none focus:border-accent"
            />
          </form>
        )}

        {folders.map((folder) =>
          editingId === folder.id ? (
            <form key={folder.id} onSubmit={submitRename} className="px-1 py-1">
              <input
                autoFocus
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onBlur={submitRename}
                className="w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm outline-none focus:border-accent"
              />
            </form>
          ) : (
            <div key={folder.id} className="group flex items-center">
              <button
                type="button"
                className={itemClass(folderId === folder.id)}
                onClick={() => onSelectFolder(folder.id)}
                onDoubleClick={() => {
                  setEditingId(folder.id);
                  setEditName(folder.name);
                }}
              >
                <span className="truncate">{folder.name}</span>
                <span className="ml-2 text-xs text-muted">{folder.noteCount || 0}</span>
              </button>
              <button
                type="button"
                className="invisible px-1 text-xs text-muted group-hover:visible hover:text-record"
                onClick={() => {
                  if (confirm(`Delete folder “${folder.name}”? Notes will move to Unfiled.`)) {
                    onDeleteFolder(folder.id);
                  }
                }}
                aria-label={`Delete ${folder.name}`}
              >
                ×
              </button>
            </div>
          )
        )}
      </nav>

      <div className="border-t border-line px-4 py-4">
        <p className="truncate text-sm">{user?.name || user?.email}</p>
        <button type="button" onClick={logout} className="mt-1 text-xs text-muted hover:text-ink">
          Sign out
        </button>
      </div>
    </aside>
  );
}
