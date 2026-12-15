import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { changeUserRole } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole(["ADMIN"]);
  const users = await db.user.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Users</h1>
      <p className="text-sm text-muted-foreground">A role change takes effect when that user next signs in.</p>
      <Table>
        <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead></TableRow></TableHeader>
        <TableBody>
          {users.map((u) => (
            <TableRow key={u.id}>
              <TableCell>{u.name}</TableCell>
              <TableCell>{u.email}</TableCell>
              <TableCell>
                {u.id === me.id ? <span className="text-sm">{u.role} (you)</span> : (
                  <form action={changeUserRole.bind(null, u.id)} className="flex items-center gap-2">
                    <select name="role" defaultValue={u.role} className="h-8 rounded-md border bg-background px-2 text-sm">
                      <option value="ADMIN">Admin</option><option value="MANAGER">Manager</option><option value="FIELD_AGENT">Field Agent</option>
                    </select>
                    <Button size="sm" variant="outline" type="submit">Save</Button>
                  </form>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
