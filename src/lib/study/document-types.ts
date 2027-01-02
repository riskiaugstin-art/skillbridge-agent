
export type ExtractedVisualImage = {
  pageNumber: number;
  mimeType: "image/png";
  base64: string;
};

export type ExtractedDocumentPage = {
  pageNumber: number;
  text: string;
  charCount: number;
};

export type ExtractedContentResult = {
  text: string;
  pages: ExtractedDocumentPage[];
  images: ExtractedVisualImage[];
};

// Tetap tersedia untuk kompatibilitas ekstraksi PDF.
export type ExtractedPdfResult = ExtractedContentResult;

export type ExtractedDocumentResult = {
  text: string;
  pages: ExtractedDocumentPage[];
  images: ExtractedVisualImage[];
};

export type ExtractedTablePage = {
  num?: number;
  tables?: unknown[];
};

export type ExtractedTableResult = {
  pages?: ExtractedTablePage[];
};
