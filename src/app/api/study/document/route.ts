
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(true);
    const userId = session?.userId;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Kamu harus login terlebih dahulu." },
        { status: 401 }
      );
    }

    const documentId = request.nextUrl.searchParams.get("id")?.trim();

    if (!documentId) {
      return NextResponse.json(
        { success: false, error: "ID dokumen wajib diisi." },
        { status: 400 }
      );
    }

    const document = await db.studyDocument.findFirst({
      where: {
        id: documentId,
        userId,
        deletedAt: null,
      },
      select: {
        id: true,
        moduleName: true,
        title: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
        status: true,
        pageCount: true,
        createdAt: true,
        processedAt: true,
        analyses: {
          where: {
            status: "COMPLETED",
            isWinner: true,
          },
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
          select: {
            provider: true,
            model: true,
            durationMs: true,
            resultJson: true,
            createdAt: true,
          },
        },
      },
    });

    if (!document) {
      return NextResponse.json(
        { success: false, error: "Dokumen tidak ditemukan." },
        { status: 404 }
      );
    }

    const analysis = document.analyses[0] ?? null;

    return NextResponse.json({
      success: true,
      document: {
        id: document.id,
        moduleName: document.moduleName,
        title: document.title,
        fileName: document.fileName,
        mimeType: document.mimeType,
        fileSize: document.fileSize.toString(),
        status: document.status,
        pageCount: document.pageCount,
        createdAt: document.createdAt,
        processedAt: document.processedAt,
      },
      analysis: analysis
        ? {
            provider: analysis.provider,
            model: analysis.model,
            durationMs: analysis.durationMs,
            result: analysis.resultJson,
            createdAt: analysis.createdAt,
          }
        : null,
    });
  } catch (error) {
    console.error("[STUDY DOCUMENT API]", error);

    return NextResponse.json(
      {
        success: false,
        error: "Terjadi kesalahan saat mengambil data dokumen.",
      },
      { status: 500 }
    );
  }
}
