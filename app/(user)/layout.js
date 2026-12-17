import { requireUser } from "@/lib/auth";
import AppShell from "@/components/common/AppShell";

export const dynamic = "force-dynamic";

export default async function UserLayout({ children }) {
  const user = await requireUser();
  return <AppShell user={user}>{children}</AppShell>;
}
