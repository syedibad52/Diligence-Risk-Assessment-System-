import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { HOME_BY_ROLE } from "@/lib/roles";

export default async function Home() {
  const session = await getSession();
  redirect(session?.user ? HOME_BY_ROLE[session.user.role] : "/login");
}
