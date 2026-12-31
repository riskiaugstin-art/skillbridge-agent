import { getSessionUserId } from "@/lib/auth/session";
import {checkRateLimit} from "@/lib/auth/rate-limit";
import { guardWrite } from "@/lib/security/request";

import { NextResponse } from "next/server";
import { uploadStudyDocument } from "@/lib/storage/upload";
import { db } from "@/lib/db";


export async function POST(request: Request) {
  const blocked = guardWrite(request, "upload");
  if (blocked) return blocked;


  try {
    const uid=await getSessionUserId(true);
    if (!uid) return NextResponse.json({ error: "Silakan masuk." }, { status: 401 });
    const guest=uid.startsWith("guest_");
    if(guest&&!checkRateLimit({key:"guest-file:"+uid,limit:3,windowMs:7200000}).allowed)return NextResponse.json({error:"Batas unggahan tamu tercapai."},{status:429});
    const formData = await request.formData();
    if(guest){
      const upload=formData.get("file");
      if(upload instanceof File&&upload.size>5242880)return NextResponse.json({error:"Ukuran maksimum tamu 5 MB."},{status:413});
      formData.delete("visibility");
      formData.delete("visual");
    }

    const file = formData.get("file");
    const moduleName = String(formData.get("moduleName") ?? "").trim();
    const title = String(formData.get("title") ?? "").trim();

    if (
      !file ||
      typeof file !== "object" ||
      !("arrayBuffer" in file) ||
      !("name" in file)
    ) {
      return NextResponse.json(
        { success: false, error: "File wajib diunggah." },
        { status: 400 }
      );
    }

    if (moduleName.length < 2) {
      return NextResponse.json(
        { success: false, error: "Nama modul minimal 2 karakter." },
        { status: 400 }
      );
    }

    const document = await uploadStudyDocument({
      file: file as File,
      moduleName,
      title: title || undefined,
    });



    try {
      await db.$transaction(async (tx) => {
        await tx.documentJob.create({
          data: {
            documentId: document.id,
            jobType: "PROCESS_DOCUMENT",
            status: "QUEUED",
            maxAttempts: 3,
            payload: { visual: formData.get("visual") === "yes", reviewRequired: formData.get("reviewRequired")==="yes" },
          },
        });

        await tx.studyDocument.update({
          where: { id: document.id },
          data: { status: "QUEUED", isShared: formData.get("visibility") === "public" && formData.get("rights") === "yes" },
        });
      });
    } catch (jobError) {
      await db.studyDocument.update({
        where: { id: document.id },
        data: { status: "FAILED" },
      }).catch((updateError) => {
        console.error(
          "[STUDY UPLOAD API] Gagal memperbarui status dokumen:",
          updateError
        );
      });

      throw jobError;
    }

    return NextResponse.json(
      {
        success: true,
        message: "Dokumen berhasil diunggah dan masuk antrean.",
        document: {
          id: document.id,
          fileName: document.fileName,
          moduleName: document.moduleName,
          mimeType: document.mimeType,
          fileSize: document.fileSize.toString(),
          status: "QUEUED",
          createdAt: document.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[STUDY UPLOAD API]", error instanceof Error ? error.name : "unknown");

    const message =
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan saat mengunggah dokumen.";

    const status =
      /login|sesi/i.test(message)
        ? 401
        : /sudah pernah diunggah/i.test(message)
          ? 409
          : /ukuran file/i.test(message)
            ? 413
            : /format file|tipe file|tidak didukung|file kosong/i.test(message)
              ? 400
              : 500;

    return NextResponse.json(
      {
        success: false,
        error: status === 500 ? "Unggahan gagal diproses." : message,
      },
      { status }
    );
  }
}