import "./coach.css";
import type { Metadata } from "next";
import "./globals.css";
import "../components/campus/style.css";
import "../components/campus/battle.css";
import "./campus.css";
import "./universe.css";
import "./study-space.css";
import "./preview.css";
import "./postcards.css";
import "./mentor.css";
import "./social.css";
import "./peer.css";
import "./profile-editor.css";
export const metadata: Metadata = {
  title: "SUMUHUN · Ruang belajar",
  description:
    "Baca ulang modulmu, latihan, dan pantau perkembangan belajarmu.",
  icons: { icon: "/sumuhun.svg" },
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
