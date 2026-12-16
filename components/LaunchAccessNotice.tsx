import Link from "next/link";
import type { ModuleStatus } from "@/lib/content";
import { moduleReleaseLabel } from "@/lib/curriculum";

export default function LaunchAccessNotice({ signedIn, modules }: {
  signedIn: boolean;
  modules: ModuleStatus[];
}) {
  const [first, second] = modules;
  return (
    <section className="notice" aria-label="Module access">
      <strong>Module access</strong>
      <p>Registered students can start Module 1 without paying tuition upfront. Module 2 and later modules require payment, a verified minister waiver or an approved scholarship covering the module.</p>
      {[first, second].map(({ module, available }) => {
        const destination = `/curriculum/${module.slug}`;
        const href = available && !signedIn ? `/login?next=${destination}` : destination;
        return (
          <p key={module.slug}>
            <Link href={href}>{available && !signedIn ? "Sign in to open" : available ? "Open" : "View"} Module {module.number} · {module.short_title}</Link>
            {" · "}{moduleReleaseLabel(module, available)}
          </p>
        );
      })}
      <a href="/student-guide.pdf" target="_blank" rel="noopener noreferrer">Student quick-start guide (PDF)</a>
    </section>
  );
}
