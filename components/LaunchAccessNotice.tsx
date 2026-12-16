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
      <p>Everyone with Module 1 access can start Module 2 without finishing Module 1 or paying upfront. Modules 3–5 require payment, a verified minister waiver or an approved scholarship.</p>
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
