
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  try {
    const session = await getSession(true);

    if (!session?.userId) {
      return NextResponse.json(
        {
          success: false,
          error: "Kamu harus login terlebih dahulu.",
        },
        { status: 401 }
      );
    }

    // Ambil daftar dokumen milik pengguna.
    const documents = await db.studyDocument.findMany({
      where: {
        userId: session.userId,
        deletedAt: null,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 50,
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
      },
    });

    return NextResponse.json(
      {
        success: true,
        total: documents.length,
        documents: documents.map((document) => ({
          ...document,
          fileSize: document.fileSize.toString(),
        })),
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("[STUDY DOCUMENTS API]", error);

    return NextResponse.json(
      {
        success: false,
        error: "Gagal mengambil daftar dokumen.",
      },
      { status: 500 }
    );
  }
}
