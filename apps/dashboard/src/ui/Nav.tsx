"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV = [
  { href: "/", label: "Overview" },
  { href: "/agents", label: "Agents" },
  { href: "/skills", label: "Skills" },
  { href: "/tasks", label: "Tasks" },
  { href: "/workflows", label: "Workflows" },
  { href: "/tools", label: "Tools" },
];
// Sub-pages hang under a main view (design §3.2). They are not extra top-level views.
export const SUB = [
  { href: "/plan", label: "Plan & progress", parent: "/" },
  { href: "/timeline", label: "Timeline", parent: "/" },
  { href: "/flows", label: "Creative flows", parent: "/workflows" },
];

function active(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

export function Nav() {
  const path = usePathname() ?? "/";
  const item = (href: string, label: string, sub = false) => (
    <li key={href}>
      <Link
        href={href}
        aria-current={active(path, href) && (!sub ? !SUB.some((s) => active(path, s.href) && s.parent === href) : true) ? "page" : undefined}
        className={`block rounded px-3 py-1 ${sub ? "ml-4 text-sm" : ""} ${active(path, href) ? "bg-gray-800 text-white" : "hover:bg-gray-200"}`}
      >
        {label}
      </Link>
    </li>
  );
  return (
    <nav aria-label="Main" className="w-52 shrink-0 border-r p-2">
      <ul className="space-y-1">
        {NAV.flatMap((n) => [item(n.href, n.label), ...SUB.filter((s) => s.parent === n.href).map((s) => item(s.href, s.label, true))])}
      </ul>
    </nav>
  );
}