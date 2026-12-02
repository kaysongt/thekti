"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ADMIN_NAV_ITEMS, isAdminRouteActive } from "@/lib/admin-navigation";

export default function AdminNav({
  pendingScholarshipCount,
  pendingGradingCount = 0,
}: {
  pendingScholarshipCount: number;
  pendingGradingCount?: number;
}) {
  const pathname = usePathname();

  return (
    <nav className="staff-sections" aria-label="Staff operations sections">
      {(["Workspace", "Students", "Academic review"] as const).map(group => <div className="staff-nav-group" key={group}>
        <strong>{group}</strong>
        <div>{ADMIN_NAV_ITEMS.filter(item => item.group === group).map((item) => {
        const active = isAdminRouteActive(pathname, item.href);
        const count = item.href === "/admin/scholarships" ? pendingScholarshipCount : item.href === "/admin/grading" ? pendingGradingCount : 0;
        const showCount = count > 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`admin-tab${active ? " on" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
            {showCount ? (
              <span className="admin-tab-count">{count}</span>
            ) : null}
          </Link>
        );
      })}</div></div>)}
    </nav>
  );
}
