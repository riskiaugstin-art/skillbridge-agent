import { useState } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  History,
  NotebookPen,
  Send,
  X,
} from "lucide-react";
import type { Home } from "@/lib/study/campus";
import type { Task } from "./Study";
import { Progress } from "./ui";

const runLabels: Record<string, string> = {
  WAITING_FOR_APPROVAL: "Menunggu persetujuan",
  COMPLETED: "Selesai",
  CANCELED: "Dibatalkan",
  FAILED: "Gagal",
  RUNNING: "Diproses",
};
export function AgentPlan({
  agent,
  busy,
  run,
  reload,
}: {
  agent: Home["agent"];
  busy: boolean;
  run: Task;
  reload: () => Promise<void>;
}) {
  const { roadmap, pending, used, limit, recent } = agent;
  const [prompt, set] = useState("");
  const [info, say] = useState("");
  const [edit, toggle] = useState(false);
  function act(path: string, body: object, success: string) {
    run(async () => {
      say(path === "/api/agent/run" ? "Memeriksa riwayat dan jadwal…" : "Menyimpan keputusan…");
      try {
      const r = await fetch(path, {
        method: path === "/api/roadmap" ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const res = await r.json();
      if (!r.ok) throw Error(res.error || "Permintaan gagal. Coba lagi.");
      if (path === "/api/agent/run") set("");
      if (path === "/api/roadmap") toggle(false);
      say(
        res.status === "WAITING_FOR_APPROVAL"
          ? "Usulan dibuat. Tinjau perubahan di panel Persetujuan."
          : res.summary || success,
      );
      await reload();
      if (res.status === "WAITING_FOR_APPROVAL") {
        requestAnimationFrame(() =>
          document.getElementById("panel-persetujuan")?.focus(),
        );
      }
    }catch(e){say("");throw e;}
    });
  }
  return (
    <div className="mentorDesk">
      <section className="mentorBanner">
        <div>
          <h1>Asisten belajar</h1>
          <p>{roadmap?.title || "Belum ada rencana aktif"}</p>
        </div>
        <div className="mentorQuota">
          <b>
            {Math.max(0, limit - used)} dari {limit} permintaan tersisa
          </b>
          <Progress value={Math.min(1, used / limit)} />
          <span>Terpakai bulan ini · {used} permintaan</span>
        </div>
      </section>
      {info && (
        <p role="status" className="paper mentorInfo">
          {info}
        </p>
      )}
      <div className="stack">
        {!roadmap && <p className="paper">Buka Jadwal untuk menyusun rencana atau coba <a href="/juri">demo Asisten</a>.</p>}
        {roadmap && (
          <section className="paper stack">
            <div className="row between wrap">
              <h2>
                <Clock3 /> Target mingguan
              </h2>
              <button onClick={() => toggle(!edit)}>
                {edit ? "Batal" : "Edit rencana"}
              </button>
            </div>
            {edit ? (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  act(
                    "/api/roadmap",
                    {
                      roadmapId: roadmap.id,
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    },
                    "Rencana diperbarui.",
                  );
                }}
              >
                <label>
                  Nama rencana
                  <input
                    name="title"
                    minLength={3}
                    maxLength={120}
                    defaultValue={roadmap.title}
                    required
                  />
                </label>
                <label>
                  Tujuan belajar
                  <input
                    name="targetRole"
                    minLength={2}
                    maxLength={100}
                    defaultValue={roadmap.targetRole}
                    required
                  />
                </label>
                <button disabled={busy} className="yellow">
                  Simpan rencana
                </button>
              </form>
            ) : (
              <div className="goalHours">
                <strong>{roadmap.weeklyHoursTarget} jam</strong>
                <p>{roadmap.targetRole}</p>
              </div>
            )}
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  "/api/agent/run",
                  { roadmapId: roadmap.id, goalPrompt: prompt },
                  "Permintaan diproses.",
                );
              }}
            >
              <label>
                Apa tujuan belajarmu?
                <textarea
                  value={prompt}
                  onChange={(e) => set(e.target.value)}
                  required
                  minLength={3}
                  maxLength={500} placeholder="Contoh, bantu aku mengulang materi yang paling sering salah."
                />
              </label>
              <div className="row wrap">
                <button disabled={busy} type="button" onClick={()=>set("Jadwalkan latihan singkat untuk topik yang sering salah.")}>Ulangi kesalahan</button>
                {[3, 6, 10]
                  .filter((t) => t !== roadmap.weeklyHoursTarget)
                  .map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        set(
                          "Ubah target belajar menjadi " +
                            t +
                            " jam per minggu.",
                        )
                      }
                    >
                      {t} jam
                    </button>
                  ))}
              </div>
              <small>
                Setiap permintaan memakai satu kuota. Perubahan target menunggu
                persetujuanmu. Sesi yang sudah dijadwalkan tetap utuh.
              </small>
              <button
                className="yellow"
                disabled={busy || used >= limit || !prompt.trim()}
              >
                <Send /> Ajukan ke asisten
              </button>
            </form>
          </section>
        )}
        <a className="btn blue" href="#plan">
          Susun jadwal <ArrowRight />
        </a>
      </div>
      <div className="stack">
        <section
          id="panel-persetujuan"
          tabIndex={-1}
          className="paper stack"
          aria-label="Persetujuan target"
        >
          <div className="row between wrap">
            <h2>
              <NotebookPen /> Persetujuan ({pending.length})
            </h2>
            <button disabled={busy} onClick={() => run(reload)}>
              Perbarui
            </button>
          </div>
          {pending.length === 0 ? (
            <p>Semua usulan sudah ditinjau.</p>
          ) : (
            pending.map((g) => (
              <article className="stack mentorEntry" key={g.id}>
                <small>{g.agentRun.toolCalls.map(t=>t.toolName).join(" → ")}</small><p>{g.impactSummary}</p>
                <div className="row wrap">
                  <button
                    disabled={busy}
                    onClick={() =>
                      act(
                        "/api/agent/approvals/" + g.id + "/decision",
                        { decision: "REJECTED" },
                        "Usulan ditolak. Target tetap sama.",
                      )
                    }
                  >
                    <X /> Tolak
                  </button>
                  <button
                    className="yellow"
                    disabled={busy}
                    onClick={() =>
                      act(
                        "/api/agent/approvals/" + g.id + "/decision",
                        { decision: "APPROVED" },
                        "Target disetujui. Buka Jadwal untuk menyesuaikan sesi.",
                      )
                    }
                  >
                    <Check /> Setujui
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
        <section className="paper stack">
          <h2>
            <History /> Riwayat terbaru
          </h2>
          {!recent.length && <p>Permintaan pertamamu akan muncul di sini.</p>}
          {recent.map((r) => (
            <details className="mentorEntry" key={r.id}>
              <summary>
                <b>{r.goalPrompt}</b>
                <small>
                  {runLabels[r.status] || r.status} ·{" "}
                  {new Intl.DateTimeFormat("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "Asia/Jakarta",
                  }).format(new Date(r.createdAt))}
                </small>
              </summary>
              <p>{r.finalSummary}</p>
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
