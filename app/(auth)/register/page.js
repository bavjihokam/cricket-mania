import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { RegisterForm } from "@/components/auth/AuthForms";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect("/home");
  return (
    <Suspense fallback={<div className="p-4 text-center text-xs text-slate-500">Loading...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
