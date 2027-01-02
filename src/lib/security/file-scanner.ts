
import {validOffice} from "./office";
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
    ".docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  [
    ".pptx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
]);

const BLOCKED_EXTENSIONS = new Set([
  ".exe", ".dll", ".bat", ".cmd", ".com", ".msi",
  ".scr", ".pif", ".vbs", ".vbe", ".js", ".mjs",
  ".cjs", ".ts", ".tsx", ".jsx", ".jse", ".wsf",
  ".wsh", ".ps1", ".sh", ".bash", ".php", ".py",
  ".rb", ".pl", ".jar", ".apk", ".dmg", ".iso",
  ".zip", ".rar", ".7z", ".tar", ".gz", ".html",
  ".htm", ".svg", ".xml",
]);

const SUSPICIOUS_TEXT_PATTERNS: Array<{
  pattern: RegExp;
  label: string;
}> = [
  { pattern: /<script[\s>]/i, label: "tag skrip aktif" },
  { pattern: /javascript\s*:/i, label: "URI skrip berbahaya" },
  {
    pattern: /powershell(\.exe)?\s+-(enc|encodedcommand|bypass|windowstyle)/i,
    label: "perintah PowerShell berisiko",
  },
  {
    pattern: /(rm\s+-rf\s+\/|mkfs\.|dd\s+if=|format\s+[a-z]:)/i,
    label: "perintah destruktif sistem",
  },
  {
    pattern: /eval\s*\(\s*(atob|Buffer\.from|base64_decode|exec)\b/i,
    label: "eksekusi kode tersamarkan",
  },
];

const TEXT_EXTENSIONS = new Set([
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".log",
]);

function getExtension(fileName: string): string {
  const normalized = fileName.replace(/\\/g, "/");
  const baseName = normalized.split("/").pop() || "";
  const idx = baseName.lastIndexOf(".");

  if (idx <= 0) return "";

  return baseName.slice(idx).toLowerCase();
}

function hasPdfHeader(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

function hasPngHeader(buffer: Buffer): boolean {
  return (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  );
}

function hasJpegHeader(buffer: Buffer): boolean {
  return (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  );
}

function hasZipHeader(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  );
}

function isValidUtf8(buffer: Buffer): boolean {
  const decoded = buffer.toString("utf8");
  return !decoded.includes("\uFFFD");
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
        "File harus memiliki ekstensi valid (.pdf, .docx, .pptx, .png, .jpg, .jpeg, atau .txt).",
    };
  }

  if (BLOCKED_EXTENSIONS.has(ext)) {
    return {
      safe: false,
      code: "BLOCKED_EXTENSION",
      error: `Jenis file (${ext}) tidak diizinkan demi keamanan.`,
    };
  }

  if (ext === ".doc") {
    return {
      safe: false,
      code: "LEGACY_DOC_UNSUPPORTED",
      error:
        "Format Word lama (.doc) belum didukung. Simpan dokumen sebagai .docx atau PDF terlebih dahulu.",
    };
  }

  const mimeType = ALLOWED_EXTENSIONS.get(ext);

  if (!mimeType) {
    return {
      safe: false,
      code: "UNSUPPORTED_EXTENSION",
      error:
        `Format ${ext} belum didukung. Gunakan PDF, DOCX, PPTX, PNG, JPG, atau TXT.`,
    };
  }

  if (buffer.length === 0) {
    return {
      safe: false,
      code: "EMPTY_FILE",
      error: "File kosong dan tidak dapat diproses.",
    };
  }

  // Tolak Windows executable (MZ).
  if (
    buffer.length >= 2 &&
    buffer[0] === 0x4d &&
    buffer[1] === 0x5a
  ) {
    return {
      safe: false,
      code: "EXECUTABLE_SIGNATURE",
      error: "File ditolak karena terdeteksi header executable.",
    };
  }

  // Tolak Linux executable (ELF).
  if (
    buffer.length >= 4 &&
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

  if (ext === ".pdf" && !hasPdfHeader(buffer)) {
    return {
      safe: false,
      code: "INVALID_PDF_HEADER",
      error: "File berekstensi PDF tidak memiliki header PDF yang valid.",
    };
  }

  if (ext === ".png" && !hasPngHeader(buffer)) {
    return {
      safe: false,
      code: "INVALID_PNG_HEADER",
      error: "File PNG tidak valid atau rusak.",
    };
  }

  if (
    (ext === ".jpg" || ext === ".jpeg") &&
    !hasJpegHeader(buffer)
  ) {
    return {
      safe: false,
      code: "INVALID_JPEG_HEADER",
      error: "File JPG/JPEG tidak valid atau rusak.",
    };
  }

  if (
    (ext === ".docx" || ext === ".pptx") &&
    (!hasZipHeader(buffer)||!await validOffice(buffer,ext))
  ) {
    return {
      safe: false,
      code:
        ext === ".docx"
          ? "INVALID_DOCX_HEADER"
          : "INVALID_PPTX_HEADER",
      error:
        ext === ".docx"
          ? "File DOCX tidak memiliki signature ZIP yang valid."
          : "File PPTX tidak memiliki signature ZIP yang valid.",
    };
  }

  if (TEXT_EXTENSIONS.has(ext)) {
    if (buffer.includes(0x00)) {
      return {
        safe: false,
        code: "BINARY_NULL_BYTE",
        error: "File teks mengandung karakter biner tidak aman.",
      };
    }

    if (!isValidUtf8(buffer)) {
      return {
        safe: false,
        code: "INVALID_TEXT_ENCODING",
        error: "Encoding file teks tidak valid. Simpan file menggunakan UTF-8.",
      };
    }

    const textSample = buffer.toString("utf8").slice(0, 80000);

    for (const item of SUSPICIOUS_TEXT_PATTERNS) {
      if (item.pattern.test(textSample)) {
        return {
          safe: false,
          code: "SUSPICIOUS_CONTENT",
          error:
            `File ditolak karena terdeteksi pola mencurigakan (${item.label}).`,
        };
      }
    }

    if (ext === ".json") {
      try {
        JSON.parse(buffer.toString("utf8"));
      } catch {
        return {
          safe: false,
          code: "INVALID_JSON",
          error: "Isi file JSON tidak valid.",
        };
      }
    }
  }

  return {
    safe: true,
    ext,
    mimeType,
  };
}
