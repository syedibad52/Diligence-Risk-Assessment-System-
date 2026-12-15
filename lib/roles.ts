export type Role = "ADMIN" | "MANAGER" | "FIELD_AGENT";

export const HOME_BY_ROLE: Record<Role, string> = {
  ADMIN: "/dashboard",
  MANAGER: "/dashboard",
  FIELD_AGENT: "/agent/queue",
};

/** Route prefix -> roles allowed. Longest prefix wins. */
export const ROUTE_ROLES: [string, Role[]][] = [
  ["/admin", ["ADMIN"]],
  ["/dashboard", ["MANAGER", "ADMIN"]],
  ["/agent", ["FIELD_AGENT", "ADMIN"]],
  ["/suppliers/new", ["FIELD_AGENT", "ADMIN"]],
  ["/suppliers", ["MANAGER", "ADMIN", "FIELD_AGENT"]],
];

export function allowedRoles(pathname: string): Role[] | null {
  const hit = ROUTE_ROLES.filter(([p]) => pathname === p || pathname.startsWith(p + "/")).sort(
    (a, b) => b[0].length - a[0].length,
  )[0];
  return hit ? hit[1] : null;
}
