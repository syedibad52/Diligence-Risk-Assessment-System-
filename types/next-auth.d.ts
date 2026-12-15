import type { DefaultSession } from "next-auth";

type Role = "ADMIN" | "MANAGER" | "FIELD_AGENT";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
  interface User {
    role: Role;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
  }
}
