import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Demo@1234", 10);
  const users = [
    { name: "Aarav Agent", email: "agent@demo.com", role: "FIELD_AGENT" as const },
    { name: "Meera Manager", email: "manager@demo.com", role: "MANAGER" as const },
    { name: "Arjun Admin", email: "admin@demo.com", role: "ADMIN" as const },
  ];
  for (const u of users) {
    await db.user.upsert({ where: { email: u.email }, update: { ...u, passwordHash }, create: { ...u, passwordHash } });
  }
  console.log("Seeded users:", users.map((u) => u.email).join(", "));
}

main().finally(() => db.$disconnect());
