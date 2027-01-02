import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { home } from "@/lib/study/campus";
import Campus from "@/components/campus/Campus";

async function StudentDashboard() {
  await connection();
  const session = await getSession(true);
  const id = session?.userId;
  if (!id) redirect("/auth");
  return <>{session.role==="ADMIN" && <a href="/dashboard/admin" style={{display:"block",textAlign:"center",padding:12,background:"#ffd334",color:"#142642"}}>Keamanan admin →</a>}<Campus key={id} initial={await home(id,true)} /></>;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main role="status" style={{minHeight:"100dvh",background:"#fff4f1 url(/angkasa.svg)",color:"#123452",display:"grid",placeContent:"center",textAlign:"center",gap:16}}>
          <img alt="" width="96" height="96" style={{margin:"auto"}} src="/maskot.svg"/>
          <strong>Menyiapkan ruang belajarmu…</strong>
        </main>
      }
    >
      <StudentDashboard />
    </Suspense>
  );
}
