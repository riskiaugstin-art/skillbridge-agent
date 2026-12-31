import { type ReactNode } from "react";
import {
  ArrowLeft,
  BookOpen,
  Target,
  House,
  LogOut,
  Search,
  UserRound,
  GraduationCap,
  Swords,
  ListChecks,
  Medal,
  Trophy,
  MessagesSquare,
  Users,
  Play,
  type LucideIcon,
} from "lucide-react";
import { BellMenu } from "./Activity";
import { Sidekick } from "./Rewards";
import { assets, useApp } from "./model";
export function Logo({ inside = false }: { inside?: boolean }) {
  return (
    <a className="logo" href={inside ? "#profil" : "/"}>
      <img src={assets.logo} alt="" />
      SUMUHUN
    </a>
  );
}
export function Rank({ index, size = 72 }: { index: number; size?: number }) {
  return (
    <span
      className="rank"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundImage: "url(/tiers/" + index + ".png)",
      }}
    />
  );
}
export function Photo({
  src,
  name = "",
  size = 43,
}: {
  src?: string;
  name?: string;
  size?: number;
}) {
  return (
    <span
      className="photo"
      style={{ width: size, height: size, fontSize: Math.round(size / 2) }}
    >
      {src ? <img src={src} alt={name} /> : name[0]}
    </span>
  );
}
export function Progress({
  value,
  theme = "sun",
}: {
  value: number;
  theme?: string;
}) {
  return (
    <div
      className={"progress " + theme}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.min(100, 100 * value))}
    >
      <span style={{ width: Math.max(0, Math.min(value, 1)) * 100 + "%" }} />
    </div>
  );
}
const tabIcons: Record<string, LucideIcon> = {
  belajar: Medal,
  beranda: Users,
  arena: Trophy,
  chat: MessagesSquare,
  latihan: ListChecks,
  battle: Swords,
  video: Play,
};
export function Tabs({ items, page }: { items: string[][]; page: string }) {
  return (
    <nav className="tabs" aria-label="Pilihan menu">
      {items.map(([id, title]) => {
        const Icon = tabIcons[id];
        return (
          <a
            href={"#" + id}
            className={"btn " + (id === page ? "blue" : "")}
            aria-current={id === page ? "page" : undefined}
            key={id}
          >
            {Icon && <Icon />}
            {title}
          </a>
        );
      })}
    </nav>
  );
}
export function Back({
  to,
  label = "Kembali",
}: {
  to: string;
  label?: string;
}) {
  return (
    <a className="btn compact" href={"#" + to}>
      <ArrowLeft />
      {label}
    </a>
  );
}
export function Header({
  title,
  to,
  children,
}: {
  title: string;
  to: string;
  children?: ReactNode;
}) {
  return (
    <div className="topbar">
      <a className="btn circle" aria-label="Kembali" href={"#" + to}>
        <ArrowLeft />
      </a>
      <h1>{title}</h1>
      {children}
    </div>
  );
}
export function SearchBox({
  value,
  set,
  placeholder,
}: {
  value: string;
  set: (s: string) => void;
  placeholder: string;
}) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export { Modal } from "./Modal";
export const navigation = [
  {
    id: "profil",
    label: "Profil",
    icon: UserRound,
    pages: "edit-profil koleksi teman mengikuti rank level runtunan total-xp",
  },
  {
    id: "materi",
    label: "Materi",
    icon: BookOpen,
    pages:
      "selesai diproses ditolak upload file periksa asli asli-unggahan review ai riwayat",
  },
  {
    id: "belajar",
    label: "Belajar",
    icon: GraduationCap,
    pages:
      "latihan tinjau soal hasil pembahasan battle lawan duel hasil-battle video tambah-video",
  },
  {
    id: "beranda",
    label: "Beranda",
    icon: House,
    pages:
      "contoh diskusi arena chat pesan interaksi pengguna aturan teman-belajar",
  },
  {
    id: "plan",
    label: "Plan",
    icon: Target,
    pages: "usulan target sesi progres agen",
  },
];
export function Shell({
  logout,
  page,
  children,
}: {
  page: string;

  logout: () => void;
  children: ReactNode;
}) {
  const { profile,guest } = useApp();
  const group =
    navigation.find(
      (m) => m.id === page || m.pages.split(" ").includes(page),
    ) || navigation[0];
  return (
    <div className="app-frame" data-section={group.id} data-screen={page}>
      <aside>
        <div className="suBrand">
          <Logo inside />
          {guest?<a href="#chat" className="btn compact" aria-label="Chat bot">Bot</a>:<BellMenu />}
        </div>
        <div className="sidebar">
          <nav aria-label="Menu utama">
            {navigation.map(({ id, label, icon: Icon }) => (
              <a
                key={id}
                href={"#" + id}
                aria-current={id === group.id ? "page" : undefined}
              >
                <Icon />
                {label}
              </a>
            ))}
          </nav>
          <Sidekick key={page} page={page} />
          <div className="side-bottom">
            <a href="#profil" className="side-user">
              <Photo src={profile.avatar} size={35} />
              <span>{profile.name}</span>
            </a>
            <a
              href="/auth"
              onClick={(e) => {
                e.preventDefault();
                logout();
              }}
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut />
            </a>
          </div>
        </div>
      </aside>
      <main>
        <div className="page stack">{children}

        </div>
      </main>
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function Cake() {
  return (
    <svg
      viewBox="0 0 200 149"
      className="cake"
      aria-label="Tiga dari empat potong kue"
      role="img"
    >
      <ellipse cx="99" cy="88" rx="93" ry="54" fill="#90b9e6" />
      <ellipse
        cx="99"
        cy="80"
        rx="93"
        ry="54"
        fill="white"
        stroke="#204060"
        strokeWidth="3"
      />
      {[19, 13, 6, 0].map((v, i) => (
        <path
          key={i}
          d="M99 74V27 A73 47 0 1 0 172 74Z"
          transform={"translate(0 " + v + ")"}
          fill={["#c45c27", "#ffcc62", "#fa9359", "#ffe184"][i]}
          stroke={i === 0 || i === 3 ? "#263246" : "none"}
          strokeWidth="2.5"
        />
      ))}
      <path d="M28 74H99V122" fill="none" stroke="white" strokeWidth="5" />
      {[
        [65, 51],
        [62, 96],
        [133, 95],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="8" fill="#e84252" />
          <circle cx={x + 2} cy={y - 2} r="2.5" fill="white" />
        </g>
      ))}
    </svg>
  );
}
export { Ring } from "./ring";
