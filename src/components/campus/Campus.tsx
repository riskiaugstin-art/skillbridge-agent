"use client";
import { useEffect, useState } from "react";
import { Board, Missions } from "./Board";
import type { Home } from "@/lib/study/campus";
import { Shell, Tabs } from "./ui";
import { Demo, useModel, go, friends } from "./model";
import dynamic from "next/dynamic";
const ProfileEditor = dynamic(() => import("./ProfileEditor"));
const Social = dynamic(() => import("./Social"));
const Community = dynamic(() => import("./community").then((m) => m.Community));
import { Setup, Waiting, Duel, BattleResult, Videos } from "./learn";
import { Study, api, type Task } from "./Study";
const Library = dynamic(() => import("./Library").then(m => m.Library));

const AgentPlan = dynamic(() => import("./AgentPlan").then(m => m.AgentPlan));
const Planner = dynamic(() => import("./Planner").then(m => m.Planner));
const studyPages = ["latihan", "tinjau", "soal", "hasil"];
export default function Campus({ initial }: { initial: Home }) {
  const model = useModel();
  const [data, update] = useState(initial),
    [route, show] = useState("profil"),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  const [focus, setFocus] = useState<string[]>([]);
  const [page, id, index] = route.split("/");
  const { user, lessons, last } = data;
  const guest=user.id.startsWith("guest_");
  const videoKey = "video:" + user.id;
  const { setFriend } = model;
  useEffect(() => {
    function change() {
      const next = location.hash.slice(1) || "profil";
      const [screen, ref] = next.split("/");
      if (screen === "pengguna" && friends[Number(ref)]) setFriend(Number(ref));
      if (next === "latihan-adaptif-xp-kuis") {
        location.replace("#latihan");
        return;
      }
      show(next);
      warn("");
      window.scrollTo(0, 0);
      if (next.startsWith("latihan/")) setFocus(next.split("/").slice(1));
      else if(next==="latihan")setFocus([]);
    }
    change();
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [setFriend]);
  const { setVideos } = model;
  useEffect(() => {
    const cloud = data.saved.find((x) => x.slot === "videos");
    try {
      setVideos(
        cloud
          ? (cloud.data as typeof model.videos)
          : JSON.parse(localStorage.getItem(videoKey) || "[]"),
      );
    } catch {
      setVideos([]);
    }
  }, [videoKey, setVideos, data.saved]);
  const waiting=lessons.filter(l=>l.status==="PROCESSING");
  const pendingIds=JSON.stringify(waiting.map(l=>l.id));
  const [notice,notify]=useState("");
  useEffect(()=>{
    const ids:string[]=JSON.parse(pendingIds);
    if(!ids.length||busy)return;
    let active=true,checking=false;
    const timer=setInterval(async()=>{
      if(document.hidden||checking)return;
      checking=true;
      try{
        const res=await fetch("/api/study/documents",{cache:"no-store"});
        if(!res.ok)throw Error();
        const {documents}=await res.json();
        const changes=documents.filter((d:{id:string;status:string;processedAt:string|null})=>ids.includes(d.id)&&
          (["FAILED","READY"].includes(d.status)||(d.status==="UPLOADED"&&d.processedAt)));
        if(changes.length&&active){
          const fresh=await api();
          if(active){
            update(fresh);
            notify(changes.some((d:{status:string})=>d.status==="FAILED")?"Periksa dokumen gagal di Materi":"Dokumen selesai diproses · Buka Materi");
          }
        }
      }catch{if(active)notify("Status belum tersambung. Mencoba lagi…");}
      finally{checking=false;}
    },8000);
    return ()=>{active=false;clearInterval(timer)};
  },[pendingIds,busy]);
  const ready = lessons.filter((l) => l.status === "READY");
  const run: Task = async (f) => {
    if (busy) return;
    lock(true);
    warn("");
    try {
      await f();
    } catch (e) {
      warn((e as Error).message);
      window.scrollTo(0, 0);
    } finally {
      lock(false);
    }
  };
  async function reload() {
    update(await api());
  }
  const needsText = (page==="materi"&&id==="READY")||(page==="latihan"&&id!=="buku")||[
    "review",
    "periksa",
    "ai",
    "tinjau",
    "soal",
    "plan",
  ].includes(page);
  useEffect(() => {
    if (!needsText || !data.light) return;
    let active = true;
    api()
      .then((res) => {
        if (active) update(res);
      })
      .catch(() => {
        if (active) warn("Gagal memuat materi. Coba lagi.");
      });
    return () => {
      active = false;
    };
  }, [needsText, data.light]);
  const logout = () =>
    run(async () => {
      if (!(await fetch("/api/auth/logout", { method: "POST" })).ok)
        throw Error("Coba keluar lagi.");
      location.replace(guest?"/":"/auth");
    });
  function screen() {
    if (data.light && needsText)
      return (
        <section className="paper" role="status">
          {error ? (
            <button onClick={() => run(reload)}>Muat ulang</button>
          ) : (
            "Membuka materi…"
          )}
        </section>
      );
    if (["materi", "upload", "review", "periksa", "ai"].includes(page))
      return <Library key={page+"/"+id} {...{ page, id, index, data, run, busy, reload }} />;
    if (!data.attemptsReady && studyPages.includes(page) && !(page==="latihan"&&id==="buku"))
      return (
        <section className="paper stack">
          <h2>Riwayat latihan sedang disiapkan</h2>
          <a className="btn yellow" href="#latihan/buku">Latihan buku bawaan</a>
          <p>
            Kamu bisa membaca materi sambil menunggu latihan tersedia.
          </p>
          <a className="btn blue" href="#materi/READY">
            Buka materi
          </a>
        </section>
      );
    if (studyPages.includes(page))
      return (
        <Study
          key={focus.join("-")}
          {...{
            page,
            ready,
            last,
            focus,
            run,
            ai: data.ai,
            busy,
            reload,
            error,
          }}
        />
      );
    if (page === "plan" || page === "agen")
      return (
        <>
          <nav className="tabs planTabs" aria-label="Menu Plan">
            <a className={page === "plan" ? "btn blue" : "btn"} aria-current={page === "plan" ? "page" : undefined} href="#plan">
              Jadwal
            </a>
            <a className={page === "agen" ? "btn blue" : "btn"} aria-current={page === "agen" ? "page" : undefined} href="#agen">
              Asisten{" "}
              {data.agent.pending.length > 0
                ? "(" + data.agent.pending.length + ")"
                : ""}
            </a>
          </nav>
          {page === "plan" ? (
            <Planner
              key={id}
              mentor={id === "mentor"}
              data={data}
              reload={reload}
            />
          ) : (
            <AgentPlan
              agent={data.agent}
              run={run}
              busy={busy}
              reload={reload}
            />
          )}
        </>
      );
    if (page === "video" || page === "tambah-video")
      return (
        <Videos
          sync={async (list) => {
            await api({
              action: "sync",
              slot: "videos",
              version:
                data.saved.find((x) => x.slot === "videos")?.version || 0,
              data: list,
            });
            await reload();
          }}
          add={page === "tambah-video"}
        />
      );
    if (page === "battle") return <Setup key={id} peer={id} player={guest?undefined:user} />;
    if (page === "lawan") return <Waiting />;
    if (page === "duel")
      return <Duel storageKey={"duel:" + user.id + data.week} />;
    if (page === "hasil-battle")
      return <BattleResult storageKey={"duel:" + user.id + data.week} />;
    if (["beranda", "diskusi", "chat", "teman-belajar"].includes(page))
      return guest?<Community page={page==="diskusi"?"beranda":page==="teman-belajar"?"pengguna":page} weekXP={data.activity.reduce((n,d)=>n+d.xp,0)} origin={index}/>:<Social page={page} me={user.id} id={id} origin={index} />;
    if (
      [
        "contoh",
        "arena",
        "pengguna",
        "pesan",
        "interaksi",
        "aturan",
        "asli",
      ].includes(page)
    )
      return (
        <>
          {!["contoh", "arena", "aturan"].includes(page) && (
            <div className="demoFlag">
              Demo komunitas · Pesan dan kartu hanya terlihat di tab ini sampai
              halaman dimuat ulang.
            </div>
          )}
          {page === "asli" ? (
            <section className="paper stack">
              <a href="#interaksi">← Kembali</a>
              <h1>{model.lesson.title}</h1>
              {model.lesson.points.map((t) => (
                <article key={t.name}>
                  <h3>{t.name}</h3>
                  <p>
                    {t.detail} {t.example}
                  </p>
                </article>
              ))}
            </section>
          ) : (
            <Community
              key={page}
              weekXP={data.activity.reduce((n, day) => n + day.xp, 0)}
              page={page === "contoh" ? "beranda" : page}
              origin={page === "interaksi" ? id : index}
            />
          )}
        </>
      );
    if (page === "belajar") return <Missions data={data} />;
    if (page === "edit-profil")
      return <ProfileEditor user={user} run={run} busy={busy} reload={reload} />;
    return <Board data={data} page={page} />;
  }
  return (
    <Demo.Provider
      value={{
        ...model,
        guest,
        profile: user,
        xp: user.xp,
      }}
    >
      <Shell page={page} logout={logout}>
        {guest&&<div className="guestStrip"><span><b>Tamu · 2 jam</b> Data contoh dan teman bot. Progres sementara.</span><a href="/auth">Masuk</a></div>}
        {error && page !== "tinjau" && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
        {waiting.length>0&&<a className="processingChip" role="status" href="#materi/PROCESSING">
          <i aria-hidden="true"/> {waiting.length} dokumen diterima · Sedang diproses. Kamu bisa lanjut belajar.
        </a>}
        {notice&&<div className="row wrap" role="status"><a href="#materi">{notice}</a><button aria-label="Tutup kabar dokumen" onClick={()=>notify("")}>×</button></div>}
        {busy && (
          <p role="status" className="demoFlag">
            Sedang diproses…
          </p>
        )}
        {[
          "belajar",
          "latihan",
          "tinjau",
          "battle",
          "video",
          "tambah-video",
        ].includes(page) && (
          <Tabs
            page={
              page === "tambah-video"
                ? "video"
                : page === "tinjau"
                  ? "latihan"
                  : page
            }
            items={[
              ["belajar", "Misi"],
              ["latihan", "Latihan modul"],
              ["battle", "Battle soal"],
              ["video", "Link"],
            ]}
          />
        )}
        {page === "profil" && data.agent.pending.length > 0 && (
          <a className="btn yellow" href="#agen">
            {data.agent.pending.length} usulan menunggu persetujuanmu
          </a>
        )}
        {page === "profil" && last && (
          <a href="#hasil" className="btn yellow">
            Mentor belajar · Tinjau hasil dan rencanakan sesi
          </a>
        )}
        {screen()}
      </Shell>
    </Demo.Provider>
  );
}
