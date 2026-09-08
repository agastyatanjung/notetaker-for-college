import { useSearchParams } from "react-router-dom";

export default function Login() {
  const [params] = useSearchParams();
  const error = params.get("error");

  return (
    <div className="grid h-full place-items-center px-6">
      <div className="w-full max-w-md text-center">
        <p className="text-sm font-medium tracking-wide text-accent">NoteTaker</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight">
          Hit record.
          <br />
          Get notes.
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-muted">
          Capture a lecture or study session. We’ll transcribe it and turn it into
          exam-ready notes you can edit and keep.
        </p>
        {error && (
          <p className="mt-4 text-sm text-record">Google sign-in didn’t complete. Try again.</p>
        )}
        <a
          href="/auth/google"
          className="mt-8 inline-flex h-12 items-center justify-center rounded-full bg-ink px-8 text-sm font-medium text-paper transition hover:bg-accent"
        >
          Continue with Google
        </a>
      </div>
    </div>
  );
}
