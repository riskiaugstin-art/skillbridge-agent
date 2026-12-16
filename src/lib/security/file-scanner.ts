// src/lib/security/file-scanner.ts
export type FileScanResult =
  | { safe: true; ext: string; mimeType: string }
  | { safe: false; error: string; code: string };

const ALLOWED_EXTENSIONS = new Map<string, string>([
  [".txt", "text/plain"],
  [".md", "text/markdown"],
  [".csv", "text/csv"],
  [".json", "application/json"],
  [".log", "text/plain"],
  [".pdf", "application/pdf"],
  [
    ".doc",
    "application/msword",
  ],
  [
    ".docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
]);

const BLOCKED_EXTENSIONS = new Set([
  ".exe",
  ".dll",
  ".bat",
  ".cmd",
  ".com",
  ".msi",
  ".scr",
  ".pif",
  ".vbs",
  ".vbe",
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".jsx",
  ".jse",
  ".wsf",
  ".wsh",
  ".ps1",
  ".sh",
  ".bash",
  ".php",
  ".py",
  ".rb",
  ".pl",
  ".jar",
  ".apk",
  ".dmg",
  ".iso",
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  ".html",
  ".htm",
  ".svg",
  ".xml",
]);

const SUSPICIOUS_TEXT_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /<script[\s>]/i, label: "tag skrip aktif" },
  { pattern: /javascript\s*:/i, label: "URI skrip berbahaya" },
  {
    pattern:
      /powershell(\.exe)?\s+-(enc|encodedcommand|bypass|windowstyle)/i,
    label: "perintah PowerShell berisiko",
  },
  {
    pattern: /\b(rm\s+-rf\s+\/|mkfs\.|dd\s+if=|format\s+[a-z]:)\b/i,
    label: "perintah destruktif sistem",
  },
  {
    pattern: /eval\s*\(\s*(atob|Buffer\.from|base64_decode|exec)\b/i,
    label: "eksekusi kode tersamarkan",
  },
];

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  if (idx === -1) return "";
  return fileName.slice(idx).toLowerCase();
}

function hasPdfHeader(buf: Buffer): boolean {
  return buf.subarray(0, 5).toString("utf8") === "%PDF-";
}

function hasPngHeader(buf: Buffer): boolean {
  return (
    buf.byteLength >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function hasJpegHeader(buf: Buffer): boolean {
  return (
    buf.byteLength >= 3 &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff
  );
}

function hasZipOrDocxHeader(buf: Buffer): boolean {
  // DOCX adalah arsip ZIP (PK\x03\x04)
  return (
    buf.byteLength >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04
  );
}

function hasOleDocHeader(buf: Buffer): boolean {
  // Legacy .doc (CFB / OLE compound file)
  return (
    buf.byteLength >= 8 &&
    buf[0] === 0xd0 &&
    buf[1] === 0xcf &&
    buf[2] === 0x11 &&
    buf[3] === 0xe0 &&
    buf[4] === 0xa1 &&
    buf[5] === 0xb1 &&
    buf[6] === 0x1a &&
    buf[7] === 0xe1
  );
}

export async function scanUploadedStudyFile(
  fileName: string,
  buffer: Buffer
): Promise<FileScanResult> {
  const safeName = (fileName || "").trim();
  const ext = getExtension(safeName);

  if (!safeName || !ext) {
    return {
      safe: false,
      code: "MISSING_EXTENSION",
      error:
        "File harus memiliki ekstensi valid (.pdf, .doc, .docx, .png, .jpg, .jpeg, .txt, .md, .csv).",
    };
  }

  if (BLOCKED_EXTENSIONS.has(ext)) {
    return {
      safe: false,
      code: "BLOCKED_EXTENSION",
      error: `Jenis file (${ext}) tidak diizinkan demi keamanan.`,
    };
  }

  const mimeType = ALLOWED_EXTENSIONS.get(ext);
  if (!mimeType) {
    return {
      safe: false,
      code: "UNSUPPORTED_EXTENSION",
      error: `Format ${ext} belum didukung. Gunakan PDF, Word (.doc/.docx), gambar (.png/.jpg/.jpeg), atau file teks (.txt/.md/.csv).`,
    };
  }

  if (buffer.byteLength === 0) {
    return {
      safe: false,
      code: "EMPTY_FILE",
      error: "File kosong dan tidak dapat diproses.",
    };
  }

  // Tolak Windows PE/EXE (MZ) dan Linux ELF di semua format
  if (
    buffer.byteLength >= 2 &&
    buffer[0] === 0x4d &&
    buffer[1] === 0x5a
  ) {
    return {
      safe: false,
      code: "EXECUTABLE_SIGNATURE",
      error: "File ditolak karena terdeteksi header executable berbahaya.",
    };
  }

  if (
    buffer.byteLength >= 4 &&
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return {
      safe: false,
      code: "ELF_BINARY_SIGNATURE",
      error: "File ditolak karena terdeteksi binary executable.",
    };
  }

  // Validasi signature asli sesuai format
  if (ext === ".pdf" && !hasPdfHeader(buffer)) {
    return {
      safe: false,
      code: "INVALID_PDF_HEADER",
      error: "File berekstensi .pdf tidak memiliki header PDF yang valid.",
    };
  }

  if (ext === ".png" && !hasPngHeader(buffer)) {
    return {
      safe: false,
      code: "INVALID_PNG_HEADER",
      error: "File berekstensi .png tidak valid atau rusak.",
    };
  }

  if ((ext === ".jpg" || ext === ".jpeg") && !hasJpegHeader(buffer)) {
    return {
      safe: false,
      code: "INVALID_JPEG_HEADER",
      error: "File berekstensi .jpg/.jpeg tidak valid atau rusak.",
    };
  }

  if (ext === ".docx" && !hasZipOrDocxHeader(buffer)) {
    return {
      safe: false,
      code: "INVALID_DOCX_HEADER",
      error: "File .docx tidak valid.",
    };
  }

  if (ext === ".doc" && !hasOleDocHeader(buffer)) {
    return {
      safe: false,
      code: "INVALID_DOC_HEADER",
      error: "File .doc tidak valid.",
    };
  }

  // Untuk file teks murni, tolak null-byte & pola skrip berbahaya
  if ([".txt", ".md", ".csv", ".json", ".log"].includes(ext)) {
    if (buffer.includes(0x00)) {
      return {
        safe: false,
        code: "BINARY_NULL_BYTE",
        error: "File teks mengandung karakter biner tidak aman.",
      };
    }

    const textSample = buffer.toString("utf8").slice(0, 80000);
    for (const item of SUSPICIOUS_TEXT_PATTERNS) {
      if (item.pattern.test(textSample)) {
        return {
          safe: false,
          code: "SUSPICIOUS_CONTENT",
          error: `File ditolak karena terdeteksi pola mencurigakan (${item.label}).`,
        };
      }
    }
  }

  return { safe: true, ext, mimeType };
}