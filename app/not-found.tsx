import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-display text-5xl font-semibold text-ink-300">404</p>
      <h1 className="font-display text-xl font-semibold text-ink-900">This page does not exist</h1>
      <p className="max-w-sm text-sm text-ink-500">
        The link may be out of date, or the record was removed from this session.
      </p>
      <Link
        href="/resumes"
        className="press mt-2 inline-flex h-10 items-center rounded-[6px] bg-brand-600 px-4 font-display text-sm font-medium text-white hover:bg-brand-700"
      >
        Back to resumes
      </Link>
    </div>
  );
}
