import Link from "next/link";
import { PageHeader } from "./AppShell";

/** Nav destinations that exist in the wider product but sit outside
    the Resume Builder module this prototype covers. */
export function ModulePlaceholder({ title, blurb }: { title: string; blurb: string }) {
  return (
    <>
      <PageHeader title={title} subtitle={blurb} />
      <div className="px-4 py-8 md:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col items-center gap-4 rounded-[8px] border border-dashed border-line bg-white px-6 py-20 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-line-soft text-ink-400">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
                <path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <div>
              <p className="font-display text-base font-semibold text-ink-900">
                Outside this module
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">
                {title} belongs to another part of the product. This prototype covers the Resume
                Builder module only.
              </p>
            </div>
            <Link
              href="/resumes"
              className="press mt-2 inline-flex h-10 items-center rounded-[6px] border border-line bg-white px-4 font-display text-sm font-medium text-ink-700 hover:bg-line-soft"
            >
              Go to Resumes
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
