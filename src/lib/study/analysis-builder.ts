
import { randomUUID } from "node:crypto";

import type {
  StudyMaterialAnalysis,
  AnalyzedConceptPoint,
  GlossaryTermItem,
  TeachingSection,
  StudyExample,
  FormulaGuide,
  VisualInsight,
  CommonMisconception,
  KnowledgeCheck,
} from "@/lib/study/analysis-types";

function sanitizeReadableText(input: string): string {
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\uFFFD]/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function hasReadableWords(input: string): boolean {
  const trimmed = input.trim();

  if (!trimmed) return false;

  if (/Identity\s+Adobe|endstream|obj\s*<<|xref|trailer/i.test(trimmed)) {
    return false;
  }

  const readableChars =
    (trimmed.match(/[\p{L}\p{N}]/gu) || []).length;

  return readableChars >= 2;
}

function cleanString(value: unknown): string {
  return typeof value === "string"
    ? sanitizeReadableText(value)
    : "";
}

function cleanPageNumbers(value: unknown): number[] {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(
      value
        .filter(
          (item): item is number =>
            typeof item === "number" &&
            Number.isInteger(item) &&
            item > 0
        )
    ),
  ].slice(0, 100);
}

function cleanStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(cleanString)
    .filter((item) => item.length > 0 && hasReadableWords(item))
    .slice(0, 30);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

export function extractJsonObject(
  raw: string
): Record<string, unknown> | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();

  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(
      candidate.slice(start, end + 1)
    );

    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function buildConcepts(value: unknown): AnalyzedConceptPoint[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      id: `cpt_${randomUUID()}`,
      title: cleanString(item.title),
      keyTakeaway: cleanString(item.keyTakeaway),
    }))
    .filter(
      (item) =>
        item.title.length >= 2 &&
        item.keyTakeaway.length >= 10 &&
        hasReadableWords(item.title) &&
        hasReadableWords(item.keyTakeaway)
    )
    .slice(0, 100);
}

function buildGlossary(value: unknown): GlossaryTermItem[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      term: cleanString(item.term),
      meaning: cleanString(item.meaning),
    }))
    .filter(
      (item) =>
        item.term.length >= 2 &&
        item.meaning.length >= 5 &&
        hasReadableWords(item.term) &&
        hasReadableWords(item.meaning)
    )
    .slice(0, 150);
}

function buildTeachingSections(value: unknown): TeachingSection[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      title: cleanString(item.title),
      simpleExplanation: cleanString(item.simpleExplanation),
      deeperExplanation: cleanString(item.deeperExplanation) || undefined,
      analogy: cleanString(item.analogy) || undefined,
      sourcePages: cleanPageNumbers(item.sourcePages),
    }))
    .filter(
      (item) =>
        item.title.length >= 2 &&
        item.simpleExplanation.length >= 15 &&
        hasReadableWords(item.simpleExplanation)
    )
    .slice(0, 100);
}

function buildExamples(value: unknown): StudyExample[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      title: cleanString(item.title),
      scenario: cleanString(item.scenario),
      explanation: cleanString(item.explanation),
      sourcePages: cleanPageNumbers(item.sourcePages),
    }))
    .filter(
      (item) =>
        item.title.length >= 2 &&
        item.scenario.length >= 5 &&
        item.explanation.length >= 10
    )
    .slice(0, 100);
}

function buildFormulaGuides(value: unknown): FormulaGuide[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => {
      const symbols = Array.isArray(item.symbols)
        ? item.symbols
            .filter(isRecord)
            .map((symbol) => ({
              symbol: cleanString(symbol.symbol),
              meaning: cleanString(symbol.meaning),
            }))
            .filter(
              (symbol) => symbol.symbol && symbol.meaning
            )
            .slice(0, 50)
        : [];

      return {
        title: cleanString(item.title),
        formula: cleanString(item.formula),
        symbols,
        steps: cleanStringArray(item.steps),
        example: cleanString(item.example) || undefined,
        sourcePages: cleanPageNumbers(item.sourcePages),
      };
    })
    .filter(
      (item) =>
        item.title.length >= 2 &&
        item.formula.length >= 1 &&
        item.steps.length > 0
    )
    .slice(0, 100);
}

function buildVisualInsights(value: unknown): VisualInsight[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      pageNumber:
        typeof item.pageNumber === "number" &&
        Number.isInteger(item.pageNumber) &&
        item.pageNumber > 0
          ? item.pageNumber
          : 0,
      visualType: cleanString(item.visualType),
      title: cleanString(item.title),
      explanation: cleanString(item.explanation),
      observations: cleanStringArray(item.observations),
    }))
    .filter(
      (item) =>
        item.pageNumber > 0 &&
        item.visualType.length > 0 &&
        item.title.length >= 2 &&
        item.explanation.length >= 10
    )
    .slice(0, 100);
}

function buildMisconceptions(value: unknown): CommonMisconception[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      misconception: cleanString(item.misconception),
      correction: cleanString(item.correction),
    }))
    .filter(
      (item) =>
        item.misconception.length >= 5 &&
        item.correction.length >= 10
    )
    .slice(0, 100);
}

function buildKnowledgeChecks(value: unknown): KnowledgeCheck[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      question: cleanString(item.question),
      answer: cleanString(item.answer),
      explanation: cleanString(item.explanation),
      sourcePages: cleanPageNumbers(item.sourcePages),
    }))
    .filter(
      (item) =>
        item.question.length >= 5 &&
        item.answer.length >= 1 &&
        item.explanation.length >= 10
    )
    .slice(0, 100);
}

export function buildValidatedAiAnalysis(
  moduleName: string,
  fileName: string,
  aiData: Record<string, unknown>,
  options?: { id?: string; createdAt?: string }
): StudyMaterialAnalysis | null {
  const summary = cleanString(aiData.summary);

  if (summary.length < 20 || !hasReadableWords(summary)) {
    return null;
  }

  return {
    id: options?.id ?? `mat_${randomUUID()}`,
    moduleName,
    fileName,
    summary,
    concepts: buildConcepts(aiData.concepts),
    glossary: buildGlossary(aiData.glossary),
    createdAt: options?.createdAt ?? new Date().toISOString(),

    teachingSections: buildTeachingSections(aiData.teachingSections),
    examples: buildExamples(aiData.examples),
    formulaGuides: buildFormulaGuides(aiData.formulaGuides),
    visualInsights: buildVisualInsights(aiData.visualInsights),
    commonMisconceptions: buildMisconceptions(
      aiData.commonMisconceptions
    ),
    knowledgeChecks: buildKnowledgeChecks(aiData.knowledgeChecks),
  };
}
