import { useState } from "react";
import type { StudyMaterialAnalysis } from "@/lib/study/analysis-types";

type Section = { title: string; body: string[] };
function sections(data: StudyMaterialAnalysis) {
  const groups: [string, Section[]][] = [
    ["Konsep", data.concepts?.map(x => ({ title: x.title, body: [x.keyTakeaway] })) ?? []],
    ["Penjelasan", data.teachingSections?.map(x => ({
      title: x.title, body: [x.simpleExplanation, x.deeperExplanation ?? "", x.analogy ?? ""]
    })) ?? []],
    ["Contoh", data.examples?.map(x => ({ title: x.title, body: [x.scenario, x.explanation] })) ?? []],
    ["Rumus", data.formulaGuides?.map(x => ({
      title: x.title, body: [x.formula, ...x.symbols.map(s => s.symbol + " = " + s.meaning), ...x.steps, x.example ?? ""]
    })) ?? []],
    ["Gambar dan tabel", data.visualInsights?.map(x => ({
      title: "Hal. " + x.pageNumber + " · " + x.title, body: [x.explanation, ...x.observations]
    })) ?? []],
    ["Kesalahan umum", data.commonMisconceptions?.map(x => ({ title: x.misconception, body: [x.correction] })) ?? []],
    ["Cek pemahaman", data.knowledgeChecks?.map(x => ({ title: x.question, body: [x.answer, x.explanation] })) ?? []],
    ["Glosarium", data.glossary?.map(x => ({ title: x.term, body: [x.meaning] })) ?? []],
  ];
  return groups.filter(([, items]) => items.length);
}

export function SavedAnalysis({ id }: { id: string }) {
  const [result, setResult] = useState<{ summary: string; groups: ReturnType<typeof sections> }>();
  const [status, setStatus] = useState<"idle"|"loading"|"error">("idle");
  async function load() {
    if (result || status === "loading") return;
    setStatus("loading");
    try {
      const response = await fetch("/api/study/document?id=" + encodeURIComponent(id), {cache:"no-store"});
      if (!response.ok) throw new Error();
      const data = (await response.json()).analysis?.result;
      if (typeof data?.summary !== "string") throw new Error();
      const groups = sections(data);
      setResult({summary: data.summary, groups});
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }
  return (
    <details className="savedAnalysis" onToggle={e => { if(e.currentTarget.open) void load(); }}>
      <summary>Analisis AI tersimpan</summary>
      {status === "loading" && <p role="status">Membuka analisis…</p>}
      {status === "error" && <><p>Analisis belum bisa dibuka.</p><button onClick={load}>Coba lagi</button></>}
      {result && <>
        <p>{result.summary}</p>
        {result.groups.map(([heading, items]) => (
          <details key={heading}>
            <summary>{heading}</summary>
            {items.map(({title, body}, i) => (
              <article key={i}>
                <b>{title}</b>
                {body.map((text, j) => typeof text === "string" && text && <p key={j}>{text}</p>)}
              </article>
            ))}
          </details>
        ))}
      </>}
    </details>
  );
}
