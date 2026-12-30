// src/app/auth/page.tsx
import { Suspense } from "react";
import { SumuhunAuthForm } from "@/components/auth/SumuhunAuthForm";

async function AuthContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const initialMode = params.mode === "signup" || params.mode === "forgot" ? params.mode : "login";
  return <SumuhunAuthForm initialMode={initialMode} />;
}

export default function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm font-medium text-slate-600">
          Memuat halaman autentikasi SUMUHUN...
        </div>
      }
    >
      <AuthContent searchParams={searchParams} />
    </Suspense>
  );
}