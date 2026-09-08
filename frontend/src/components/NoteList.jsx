import { Link } from "react-router-dom";

export default function NoteList({ notes, folderLabel }) {
  if (!notes.length) {
    return (
      <p className="mt-16 text-center text-sm text-muted">
        No notes in {folderLabel} yet.
      </p>
    );
  }

  return (
    <ul className="mt-12 divide-y divide-line border-t border-line">
      {notes.map((note) => (
        <li key={note.id}>
          <Link to={`/n/${note.id}`} className="flex items-baseline justify-between gap-4 py-3 hover:text-accent">
            <span className="truncate font-medium">{note.title}</span>
            <time className="shrink-0 text-xs text-muted">
              {new Date(note.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  );
}
