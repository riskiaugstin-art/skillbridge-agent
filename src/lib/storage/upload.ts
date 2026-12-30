
import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { scanUploadedStudyFile } from "@/lib/security/file-scanner";
import {
  supabaseAdmin,
  STUDY_DOCUMENTS_BUCKET,
} from "@/lib/storage/supabase";

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

type UploadStudyDocumentInput = {
  file: File;
  moduleName: string;
  title?: string;
};

export async function uploadStudyDocument({
  file,
  moduleName,
  title,
}: UploadStudyDocumentInput) {
  // 1. Periksa sesi login.
  const session = await getSession();

  if (!session) {
    throw new Error("Kamu harus login terlebih dahulu.");
  }

  // 2. Validasi nama modul.
  const normalizedModuleName = moduleName?.trim() || "";

  if (normalizedModuleName.length < 2) {
    throw new Error("Nama modul minimal 2 karakter.");
  }

  // 3. Validasi file.
  if (!file || file.size === 0) {
    throw new Error("File kosong atau tidak valid.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Ukuran file maksimal 20 MB.");
  }

  // 4. Baca file menjadi Buffer.
  const buffer = Buffer.from(await file.arrayBuffer());

  // 5. Periksa keamanan file menggunakan scanner SUMUHUN.
  const scanResult = await scanUploadedStudyFile(
    file.name,
    buffer
  );

  if (!scanResult.safe) {
    throw new Error(scanResult.error);
  }

  // 6. Pastikan MIME type sesuai dengan hasil scanner.
  if (
    file.type &&
    file.type !== scanResult.mimeType
  ) {
    throw new Error(
      "Tipe file tidak sesuai dengan format file sebenarnya."
    );
  }

  // 7. Hitung SHA-256 untuk identifikasi file duplikat.
  const sha256 = createHash("sha256")
    .update(buffer)
    .digest("hex");

  // 8. Periksa apakah pengguna sudah memiliki file yang sama.
  const existingDocument = await db.studyDocument.findUnique({
    where: {
      userId_sha256: {
        userId: session.userId,
        sha256,
      },
    },
  });

  if (existingDocument) {
    throw new Error(
      "File ini sudah pernah diunggah ke akun kamu."
    );
  }

  // 9. Buat lokasi penyimpanan unik.
  const storagePath =
    `${session.userId}/${randomUUID()}${scanResult.ext}`;

  // 10. Upload file ke Supabase Storage.
  const { error: storageError } = await supabaseAdmin.storage
    .from(STUDY_DOCUMENTS_BUCKET)
    .upload(storagePath, buffer, {
      contentType: scanResult.mimeType,
      upsert: false,
    });

  if (storageError) {
    throw new Error(
      `Gagal menyimpan file: ${storageError.message}`
    );
  }

  // 11. Simpan metadata ke PostgreSQL.
  try {
    const document = await db.studyDocument.create({
      data: {
        userId: session.userId,
        moduleName: normalizedModuleName,
        title: title?.trim() || null,
        fileName: file.name,
        mimeType: scanResult.mimeType,
        fileSize: BigInt(file.size),
        sha256,
        storageBucket: STUDY_DOCUMENTS_BUCKET,
        storagePath,
      },
    });

    return document;
  } catch (error) {
    // 12. Bersihkan file jika penyimpanan database gagal.
    const { error: cleanupError } =
      await supabaseAdmin.storage
        .from(STUDY_DOCUMENTS_BUCKET)
        .remove([storagePath]);

    if (cleanupError) {
      console.error(
        "[STUDY UPLOAD] Gagal membersihkan file Storage:",
        cleanupError
      );
    }

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new Error(
        "File ini sudah pernah diunggah ke akun kamu."
      );
    }

    throw error;
  }
}
