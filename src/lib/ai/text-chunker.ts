
export type SourceTextPage = {
  pageNumber: number;
  text: string;
};

export type TextSegment = {
  segmentIndex: number;
  pageStart: number;
  pageEnd: number;
  content: string;
  estimatedTokens: number;
};

type ChunkOptions = {
  maxCharacters?: number;
  overlapCharacters?: number;
};

const DEFAULT_MAX_CHARACTERS = 12_000;
const DEFAULT_OVERLAP_CHARACTERS = 800;

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function findSafeBoundary(
  text: string,
  start: number,
  preferredEnd: number
): number {
  const minimumEnd =
    start + Math.floor((preferredEnd - start) * 0.65);

  const boundaries = [
    text.lastIndexOf("\n\n", preferredEnd),
    text.lastIndexOf("\n", preferredEnd),
    text.lastIndexOf(". ", preferredEnd),
    text.lastIndexOf("? ", preferredEnd),
    text.lastIndexOf("! ", preferredEnd),
    text.lastIndexOf("; ", preferredEnd),
    text.lastIndexOf(" ", preferredEnd),
  ].filter((position) => position >= minimumEnd);

  if (boundaries.length === 0) {
    return preferredEnd;
  }

  return Math.max(...boundaries) + 1;
}

export function splitDocumentIntoSegments(
  pages: SourceTextPage[],
  options: ChunkOptions = {}
): TextSegment[] {
  const maxCharacters = Math.max(
    1_000,
    options.maxCharacters ?? DEFAULT_MAX_CHARACTERS
  );

  const overlapCharacters = Math.min(
    Math.max(
      0,
      options.overlapCharacters ?? DEFAULT_OVERLAP_CHARACTERS
    ),
    Math.floor(maxCharacters * 0.2)
  );

  const normalizedPages = pages
    .filter((page) => Number.isInteger(page.pageNumber) && page.pageNumber > 0)
    .map((page) => ({
      pageNumber: page.pageNumber,
      text: page.text.replace(/\r\n?/g, "\n").trim(),
    }))
    .filter((page) => page.text.length > 0);

  const documentParts: string[] = [];
  const pageRanges: Array<{
    pageNumber: number;
    start: number;
    end: number;
  }> = [];

  let documentPosition = 0;

  for (const page of normalizedPages) {
    const prefix = `${documentParts.length > 0 ? "\n\n" : ""}[Halaman ${page.pageNumber}]\n`;

    documentParts.push(prefix);

    documentPosition += prefix.length;

    const start = documentPosition;
    documentParts.push(page.text);
    documentPosition += page.text.length;

    pageRanges.push({
      pageNumber: page.pageNumber,
      start,
      end: documentPosition,
    });
  }

  const documentText = documentParts.join("");
  const segments: TextSegment[] = [];

  let start = 0;

  while (start < documentText.length) {
    const preferredEnd = Math.min(
      start + maxCharacters,
      documentText.length
    );

    const end =
      preferredEnd < documentText.length
        ? findSafeBoundary(documentText, start, preferredEnd)
        : preferredEnd;

    const content = documentText.slice(start, end).trim();

    if (content) {
      const coveredPages = pageRanges
        .filter((page) => page.end > start && page.start < end)
        .map((page) => page.pageNumber);

      if (coveredPages.length > 0) {
        segments.push({
          segmentIndex: segments.length,
          pageStart: Math.min(...coveredPages),
          pageEnd: Math.max(...coveredPages),
          content,
          estimatedTokens: estimateTokens(content),
        });
      }
    }

    if (end >= documentText.length) {
      break;
    }

    const nextStart = Math.max(
      start + 1,
      end - overlapCharacters
    );

    start = nextStart;
  }

  return segments;
}
