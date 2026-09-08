import { useCallback, useEffect, useMemo, useState } from "react";
import { Route, Routes, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import Sidebar from "../components/Sidebar.jsx";
import Recorder from "../components/Recorder.jsx";
import NoteList from "../components/NoteList.jsx";
import NoteEditor from "../components/NoteEditor.jsx";

export default function AppShell() {
  const [folders, setFolders] = useState([]);
  const [notes, setNotes] = useState([]);
  const [folderId, setFolderId] = useState(null);
  const [error, setError] = useState("");

  const loadFolders = useCallback(async () => {
    const data = await api.folders();
    setFolders(data);
  }, []);

  const loadNotes = useCallback(async () => {
    const data = await api.notes(folderId);
    setNotes(data);
  }, [folderId]);

  useEffect(() => {
    loadFolders().catch((err) => setError(err.message));
  }, [loadFolders]);

  useEffect(() => {
    loadNotes().catch((err) => setError(err.message));
  }, [loadNotes]);

  const folderLabel = useMemo(() => {
    if (!folderId) return "all notes";
    if (folderId === "unfiled") return "Unfiled";
    return folders.find((f) => f.id === folderId)?.name || "this folder";
  }, [folderId, folders]);

  async function createFolder(name) {
    const folder = await api.createFolder(name);
    await loadFolders();
    setFolderId(folder.id);
  }

  async function renameFolder(id, name) {
    await api.renameFolder(id, name);
    await loadFolders();
  }

  async function deleteFolder(id) {
    await api.deleteFolder(id);
    if (folderId === id) setFolderId(null);
    await loadFolders();
    await loadNotes();
  }

  const navigate = useNavigate();

  function onCreated(note) {
    loadFolders();
    loadNotes();
    navigate(`/n/${note.id}`);
  }

  return (
    <div className="flex h-full">
      <Sidebar
        folders={folders}
        folderId={folderId}
        onSelectFolder={(id) => {
          setFolderId(id);
          navigate("/");
        }}
        onCreateFolder={createFolder}
        onRenameFolder={renameFolder}
        onDeleteFolder={deleteFolder}
      />
      <main className="min-w-0 flex-1">
        {error && <p className="px-6 pt-4 text-sm text-record">{error}</p>}
        <Routes>
          <Route
            path="/"
            element={
              <div className="h-full overflow-y-auto px-8 pb-16">
                <Recorder folderId={folderId} onCreated={onCreated} />
                <div className="mx-auto max-w-xl">
                  <NoteList notes={notes} folderLabel={folderLabel} />
                </div>
              </div>
            }
          />
          <Route
            path="/n/:id"
            element={
              <NoteEditorRoute
                folders={folders}
                onChanged={() => {
                  loadFolders();
                  loadNotes();
                }}
              />
            }
          />
        </Routes>
      </main>
    </div>
  );
}

function NoteEditorRoute({ folders, onChanged }) {
  const { id } = useParams();
  return <NoteEditor key={id} noteId={id} folders={folders} onChanged={onChanged} />;
}
