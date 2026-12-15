"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { ClipboardList, LayoutDashboard, LogOut, PlusCircle, ScrollText, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/roles";

const NAV: { href: string; label: string; icon: typeof Users; roles: Role[] }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["MANAGER", "ADMIN"] },
  { href: "/suppliers", label: "Suppliers", icon: ClipboardList, roles: ["MANAGER", "ADMIN", "FIELD_AGENT"] },
  { href: "/suppliers/new", label: "Register supplier", icon: PlusCircle, roles: ["FIELD_AGENT", "ADMIN"] },
  { href: "/agent/queue", label: "My queue", icon: ClipboardList, roles: ["FIELD_AGENT"] },
  { href: "/admin/approvals", label: "L2 approvals", icon: ShieldCheck, roles: ["ADMIN"] },
  { href: "/admin/risk-policy", label: "Risk policy", icon: ScrollText, roles: ["ADMIN"] },
  { href: "/admin/users", label: "Users", icon: Users, roles: ["ADMIN"] },
  { href: "/admin/audit", label: "Audit log", icon: ClipboardList, roles: ["ADMIN"] },
];

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  MANAGER: "Procurement Manager",
  FIELD_AGENT: "Field Agent",
};

export function Sidebar({ name, role }: { name: string; role: Role }) {
  const pathname = usePathname();
  const items = NAV.filter((n) => n.roles.includes(role));
  // most specific matching nav item is the active one
  const active = [...items].sort((a, b) => b.href.length - a.href.length).find(
    (n) => pathname === n.href || pathname.startsWith(n.href + "/"),
  )?.href;

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r bg-muted/30 p-4">
      <div className="mb-6 flex items-center gap-2 font-semibold">
        <ShieldCheck className="h-5 w-5" /> SupplierShield
      </div>
      <nav className="flex-1 space-y-1">
        {items.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
              active === n.href ? "bg-primary text-primary-foreground" : "hover:bg-muted"
            }`}
          >
            <n.icon className="h-4 w-4" /> {n.label}
          </Link>
        ))}
      </nav>
      <div className="space-y-2 border-t pt-4">
        <div className="text-sm font-medium">{name}</div>
        <div className="text-xs text-muted-foreground">{ROLE_LABEL[role]}</div>
        <Button variant="outline" size="sm" className="w-full" onClick={() => signOut({ callbackUrl: "/login" })}>
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>
    </aside>
  );
}
