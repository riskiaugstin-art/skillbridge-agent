
import {enqueue,rewriteOne} from "./rewrite";
import {splitPoints} from "./practice";
import {localReply} from "./tool";
import type { Prisma } from "@prisma/client";
import type { StudyMaterialAnalysis } from "@/lib/study/analysis-types";
import { analyzeStudyMaterial } from "@/lib/study/analysis-service";
import { setTimeout as delay } from "node:timers/promises";

import { db } from "@/lib/db";
import {
  STUDY_DOCUMENTS_BUCKET,
  supabaseAdmin,
} from "@/lib/storage/supabase";
import {
  extractDocumentContent,
  sanitizeReadableText,
} from "@/lib/study/document-processor";
import type {
  ExtractedDocumentPage,
  ExtractedVisualImage,
} from "@/lib/study/document-types";

// Allow an isolated preview to process only jobs created after it starts.
const workerSince = process.env.DOCUMENT_WORKER_SINCE
  ? new Date(process.env.DOCUMENT_WORKER_SINCE)
  : new Date(0);
if (!Number.isFinite(workerSince.getTime())) throw new Error("DOCUMENT_WORKER_SINCE tidak valid.");
const POLL_INTERVAL_MS = 2_000;
const RECOVERY_INTERVAL_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 60_000;
const STALE_JOB_TIMEOUT_MS = 10 * 60_000;
const CHUNK_SIZE = 1_200;
const CHUNK_OVERLAP = 150;
const MAX_RETRY_DELAY_MS = 15 * 60 * 1_000;

type ClaimedJob = {
  payload: Prisma.JsonValue;
  id: string;
  documentId: string;
  attempts: number;
  maxAttempts: number;
};

type StaleJob = {
  id: string;
  documentId: string;
  attempts: number;
  maxAttempts: number;
};

type UploadedAsset = {
  storagePath: string;
  pageNumber: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
};

let stopping = false;
let lastRecoveryAt = 0;

function requestStop(signal: string) {
  console.info(`[DOCUMENT WORKER] Menerima ${signal}; menyelesaikan job aktif.`);
  stopping = true;
}

process.on("SIGINT", () => requestStop("SIGINT"));
process.on("SIGTERM", () => requestStop("SIGTERM"));

function normalizePages(
  pages: ExtractedDocumentPage[],
  fullText: string
): ExtractedDocumentPage[] {
  if (pages.length > 0) return pages;

  const text = sanitizeReadableText(fullText);

  if (!text) return [];

  return [
    {
      pageNumber: 1,
      text,
      charCount: text.length,
    },
  ];
}

function splitPageIntoChunks(page: ExtractedDocumentPage) {
  const text = sanitizeReadableText(page.text);
  if (!text) return [];

  const chunks: Array<{
    content: string;
    tokenCount: number;
    pageStart: number;
    pageEnd: number;
  }> = [];

  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + CHUNK_SIZE, text.length);

    // Usahakan memotong pada batas kalimat atau spasi.
    if (end < text.length) {
      const minimumEnd = start + Math.floor(CHUNK_SIZE * 0.7);
      const paragraphBreak = text.lastIndexOf("\n", end);
      const sentenceBreak = text.lastIndexOf(". ", end);
      const spaceBreak = text.lastIndexOf(" ", end);
      const preferredEnd = Math.max(
        paragraphBreak,
        sentenceBreak >= minimumEnd ? sentenceBreak + 1 : -1,
        spaceBreak
      );

      if (preferredEnd >= minimumEnd) {
        end = preferredEnd;
      }
    }

    const content = text.slice(start, end).trim();

    if (content) {
      chunks.push({
        content,
        tokenCount: Math.max(1, Math.ceil(content.length / 4)),
        pageStart: page.pageNumber,
        pageEnd: page.pageNumber,
      });
    }

    if (end >= text.length) break;

    const nextStart = Math.max(start + 1, end - CHUNK_OVERLAP);
    start = nextStart;
  }

  return chunks;
}

function makeAssetFileName(image: ExtractedVisualImage, index: number) {
  return `page-${image.pageNumber}-visual-${index + 1}.png`;
}

async function downloadDocument(
  storageBucket: string,
  storagePath: string
): Promise<Buffer> {
  const { data, error } = await supabaseAdmin.storage
    .from(storageBucket)
    .download(storagePath);

  if (error) {
    throw new Error(`Gagal mengunduh dokumen dari Storage: ${error.message}`);
  }

  if (!data) {
    throw new Error("File dokumen tidak ditemukan di Supabase Storage.");
  }

  return Buffer.from(await data.arrayBuffer());
}

async function removeStorageObjects(
  bucket: string,
  paths: string[]
): Promise<void> {
  const uniquePaths = [...new Set(paths)].filter(Boolean);
  if (uniquePaths.length === 0) return;

  const { error } = await supabaseAdmin.storage
    .from(bucket)
    .remove(uniquePaths);

  if (error) {
    throw new Error(`Gagal membersihkan file Storage: ${error.message}`);
  }
}

async function uploadVisualAssets(
  documentId: string,
  images: ExtractedVisualImage[]
): Promise<UploadedAsset[]> {
  const uploaded: UploadedAsset[] = [];

  try {
    for (let index = 0; index < images.length; index++) {
      const image = images[index];
      const fileName = makeAssetFileName(image, index);
      const storagePath =
        `${documentId}/assets/${crypto.randomUUID()}-${fileName}`;
      const buffer = Buffer.from(image.base64, "base64");

      const { error } = await supabaseAdmin.storage
        .from(STUDY_DOCUMENTS_BUCKET)
        .upload(storagePath, buffer, {
          contentType: image.mimeType,
          upsert: false,
        });

      if (error) {
        throw new Error(
          `Gagal menyimpan gambar halaman ${image.pageNumber}: ${error.message}`
        );
      }

      uploaded.push({
        storagePath,
        pageNumber: image.pageNumber,
        fileName,
        mimeType: image.mimeType,
        fileSize: buffer.byteLength,
      });
    }

    return uploaded;
  } catch (error) {
    await removeStorageObjects(
      STUDY_DOCUMENTS_BUCKET,
      uploaded.map((asset) => asset.storagePath)
    ).catch((cleanupError) => {
      console.error("[DOCUMENT WORKER] Pembersihan aset gagal:", cleanupError);
    });

    throw error;
  }
}

/**
 * Memperbarui updatedAt selama job masih berstatus RUNNING.
 * Jika job sudah selesai atau diambil alih recovery, updateMany tidak mengubahnya.
 */
function startJobHeartbeat(jobId: string): ReturnType<typeof setInterval> {
  const timer = setInterval(() => {
    void db.documentJob
      .updateMany({
        where: {
          id: jobId,
          status: "RUNNING",
        },
        data: {
          updatedAt: new Date(),
        },
      })
      .catch((error) => {
        console.error(
          `[DOCUMENT WORKER] Heartbeat job ${jobId} gagal:`,
          error
        );
      });
  }, HEARTBEAT_INTERVAL_MS);

  timer.unref();
  return timer;
}

/**
 * Memulihkan job RUNNING yang tidak mengirim heartbeat selama 10 menit.
 * Job diproses satu per satu dalam transaksi dengan row lock.
 */
async function recoverStaleJobs(): Promise<void> {
  const staleBefore = new Date(Date.now() - STALE_JOB_TIMEOUT_MS);

  const recovered = await db.$transaction(async (tx) => {
    const staleJobs = await tx.$queryRaw<StaleJob[]>`
      SELECT
        "id",
        "documentId",
        "attempts",
        "maxAttempts"
      FROM "DocumentJob"
      WHERE "status" = 'RUNNING'::"DocumentJobStatus"
        AND "updatedAt" < ${staleBefore}
        AND "createdAt" >= ${workerSince}
      ORDER BY "updatedAt" ASC
      LIMIT 20
      FOR UPDATE SKIP LOCKED
    `;

    let requeuedCount = 0;
    let failedCount = 0;

    for (const job of staleJobs) {
      const canRetry = job.attempts < job.maxAttempts;
      const message =
        "Job dipulihkan otomatis karena worker tidak mengirim heartbeat selama 10 menit.";

      await tx.documentJob.update({
        where: { id: job.id },
        data: {
          status: canRetry ? "QUEUED" : "FAILED",
          availableAt: new Date(),
          startedAt: null,
          completedAt: canRetry ? null : new Date(),
          errorMessage: message,
        },
      });

      await tx.studyDocument.update({
        where: { id: job.documentId },
        data: {
          status: canRetry ? "QUEUED" : "FAILED",
          processedAt: null,
        },
      });

      if (canRetry) {
        requeuedCount++;
      } else {
        failedCount++;
      }
    }

    return { requeuedCount, failedCount };
  }, { maxWait: 12000, timeout: 30000 });

  if (recovered.requeuedCount > 0 || recovered.failedCount > 0) {
    console.warn(
      `[DOCUMENT WORKER] Pemulihan job selesai. Antrean ulang: ${recovered.requeuedCount}, gagal permanen: ${recovered.failedCount}.`
    );
  }
}



async function persistExtraction(
  jobId: string,
  documentId: string,
  pages: ExtractedDocumentPage[],
  assets: UploadedAsset[],
  analysis: StudyMaterialAnalysis | null,
  provider: string,
  durationMs: number,
  reviewRequired: boolean
): Promise<void> {
  await db.$transaction(
    async (tx) => {
      // Hapus hasil proses sebelumnya agar retry tidak menggandakan data.
      await tx.documentChunk.deleteMany({
        where: { documentId },
      });

      await tx.documentAsset.deleteMany({
        where: { documentId },
      });

      await tx.documentPage.deleteMany({
        where: { documentId },
      });

      await tx.documentAnalysis.deleteMany({
        where: { documentId },
      });

      // Simpan halaman sekaligus.
      const storedPages =
        pages.length > 0
          ? await tx.documentPage.createManyAndReturn({
              data: pages.map((page) => ({
                documentId,
                pageNumber: page.pageNumber,
                text: page.text,
                charCount: page.charCount,
              })),
              select: {
                id: true,
                pageNumber: true,
              },
            })
          : [];

      const pageIdByNumber = new Map(
        storedPages.map((page) => [
          page.pageNumber,
          page.id,
        ])
      );

      // Siapkan seluruh chunk.
      const chunkData: Array<{
        documentId: string;
        pageId: string | null;
        chunkIndex: number;
        pageStart: number;
        pageEnd: number;
        content: string;
        tokenCount: number;
      }> = [];

      let chunkIndex = 0;

      for (const page of pages) {
        const pageId =
          pageIdByNumber.get(page.pageNumber) ?? null;

        for (const chunk of splitPageIntoChunks(page)) {
          chunkData.push({
            documentId,
            pageId,
            chunkIndex,
            pageStart: chunk.pageStart,
            pageEnd: chunk.pageEnd,
            content: chunk.content,
            tokenCount: chunk.tokenCount,
          });

          chunkIndex++;
        }
      }

      if (chunkData.length > 0) {
        await tx.documentChunk.createMany({
          data: chunkData,
        });
      }

      // Simpan aset visual.
      if (assets.length > 0) {
        await tx.documentAsset.createMany({
          data: assets.map((asset) => ({
            documentId,
            pageId:
              pageIdByNumber.get(asset.pageNumber) ?? null,
            assetType: "PAGE_IMAGE",
            fileName: asset.fileName,
            mimeType: asset.mimeType,
            fileSize: BigInt(asset.fileSize),
            storageBucket: STUDY_DOCUMENTS_BUCKET,
            storagePath: asset.storagePath,
            metadata: {
              pageNumber: asset.pageNumber,
            },
          })),
        });
      }

      // Simpan hasil analisis AI sebagai hasil utama.
      if (analysis) await tx.documentAnalysis.create({
        data: {
          documentId,
          provider,
          status: "COMPLETED",
          isWinner: true,
          durationMs,
          resultJson: analysis as unknown as Prisma.InputJsonValue,
        },
      });

      // Unggahan ruang belajar perlu ditinjau pemilik setelah ekstraksi.
      await tx.studyDocument.update({
        where: { id: documentId },
        data: {
          status: reviewRequired ? "UPLOADED" : "READY",
          pageCount: pages.length,
          processedAt: new Date(),
        },
      });

      await tx.documentJob.update({
        where: { id: jobId },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          errorMessage: null,
        },
      });
    },
    {
      maxWait: 10_000,
      timeout: 30_000,
    }
  );
}


async function claimNextJob(): Promise<ClaimedJob | null> {
  return db.$transaction(async (tx) => {
    const jobs = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "DocumentJob"
      WHERE "status" = 'QUEUED'::"DocumentJobStatus"
        AND "availableAt" <= NOW()
        AND "createdAt" >= ${workerSince}
        AND "attempts" < "maxAttempts"
      ORDER BY "createdAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    `;

    const job = jobs[0];
    if (!job) return null;

    const updated = await tx.documentJob.update({
      where: { id: job.id },
      data: {
        status: "RUNNING",
        attempts: { increment: 1 },
        startedAt: new Date(),
        completedAt: null,
        errorMessage: null,
      },
      select: {
        id: true,
        documentId: true,
        attempts: true,
        maxAttempts: true,
        payload: true,
      },
    });

    await tx.studyDocument.update({
      where: { id: updated.documentId },
      data: { status: "PROCESSING" },
    });

    return updated;
  }, { maxWait: 12000, timeout: 15000 });
}

async function processClaimedJob(job: ClaimedJob): Promise<void> {
  let newlyUploadedAssets: UploadedAsset[] = [];
  const heartbeat = startJobHeartbeat(job.id);

  try {
    const document = await db.studyDocument.findUnique({
      where: { id: job.documentId },
      select: {
        id: true,
        userId: true,
        moduleName: true,
        fileName: true,
        storageBucket: true,
        storagePath: true,
        deletedAt: true,
        },
    });

    if (!document || document.deletedAt) {
      throw new Error("Dokumen tidak ditemukan atau sudah dihapus.");
    }

    const fileBuffer = await downloadDocument(
      document.storageBucket,
      document.storagePath
    );

    const extracted = await extractDocumentContent(
      document.fileName,
      fileBuffer
    );

    const pages = normalizePages(extracted.pages, extracted.text);

    if (!sanitizeReadableText(extracted.text) && pages.length === 0) {
      throw new Error("Dokumen tidak menghasilkan teks yang dapat diproses.");
    }

    // Catat aset lama agar objek Storage bisa dibersihkan setelah transaksi DB sukses.
    const oldAssets = await db.documentAsset.findMany({
      where: { documentId: document.id },
      select: {
        storageBucket: true,
        storagePath: true,
      },
    });

    // Simpan gambar hasil ekstraksi sebagai aset privat.
    newlyUploadedAssets = await uploadVisualAssets(
      document.id,
      extracted.images
    );

    // Halaman, chunk, aset, status dokumen, dan status job disimpan atomik.
   
// Jalankan analisis pembelajaran SUMUHUN.
console.info(
  `[DOCUMENT WORKER] Memulai analisis AI untuk dokumen ${document.id}.`
);

const reviewRequired = !!job.payload && typeof job.payload === "object" && !Array.isArray(job.payload) && job.payload.reviewRequired === true;
const visual = job.payload && typeof job.payload === "object" && !Array.isArray(job.payload) && job.payload.visual === true;
const analysisResult = await analyzeStudyMaterial({
  actorId: document.userId,
  images: visual ? extracted.images : [],
  moduleName: document.moduleName,
  fileName: document.fileName,
  extractedText: extracted.text,
  pages: pages.map((page) => ({
    pageNumber: page.pageNumber,
    text: page.text,
  })),
});

if (!analysisResult.success && !reviewRequired) {
  throw new Error(
    `Analisis AI gagal (${analysisResult.code}): ${analysisResult.error}`
  );
}

if(analysisResult.success) console.info(
  `[DOCUMENT WORKER] Analisis AI berhasil menggunakan ${analysisResult.provider}.`
);

// Simpan ekstraksi dan hasil analisis secara atomik.
await persistExtraction(
  job.id,
  document.id,
  pages,
  newlyUploadedAssets,
  analysisResult.success ? analysisResult.analysis : null,
  analysisResult.success ? analysisResult.provider : "none",
  analysisResult.success ? analysisResult.durationMs : 0,
  reviewRequired
);


    try { enqueue(document.userId,document.id,splitPoints(pages)); }
    catch { console.warn("Antrean ebook akan dicoba saat pembaca dibuka."); }

    // Kegagalan menghapus objek lama tidak boleh membatalkan hasil proses baru.
    for (const bucket of [...new Set(oldAssets.map((asset) => asset.storageBucket))]) {
      const paths = oldAssets
        .filter((asset) => asset.storageBucket === bucket)
        .map((asset) => asset.storagePath);

      await removeStorageObjects(bucket, paths).catch((cleanupError) => {
        console.error(
          "[DOCUMENT WORKER] Aset lama gagal dibersihkan:",
          cleanupError
        );
      });
    }

    console.info(
      `[DOCUMENT WORKER] Job ${job.id} selesai. Halaman: ${pages.length}, chunk: tersimpan, aset: ${newlyUploadedAssets.length}.`
    );
  } catch (error) {
    // Hapus aset baru yang belum tercatat di database.
    await removeStorageObjects(
      STUDY_DOCUMENTS_BUCKET,
      newlyUploadedAssets.map((asset) => asset.storagePath)
    ).catch((cleanupError) => {
      console.error("[DOCUMENT WORKER] Pembersihan aset baru gagal:", cleanupError);
    });

    const message =
      error instanceof Error
        ? error.message
        : "Kesalahan tidak diketahui saat memproses dokumen.";

    const willRetry = job.attempts < job.maxAttempts;
    const retryDelay = Math.min(
      30_000 * 2 ** Math.max(0, job.attempts - 1),
      MAX_RETRY_DELAY_MS
    );

    await db.$transaction(async (tx) => {
      await tx.documentJob.update({
        where: { id: job.id },
        data: {
          status: willRetry ? "QUEUED" : "FAILED",
          availableAt: new Date(Date.now() + retryDelay),
          startedAt: null,
          completedAt: willRetry ? null : new Date(),
          errorMessage: message.slice(0, 4_000),
        },
      });

      await tx.studyDocument.update({
        where: { id: job.documentId },
        data: {
          status: willRetry ? "QUEUED" : "FAILED",
          processedAt: null,
        },
      });
    });

    console.error(
      `[DOCUMENT WORKER] Job ${job.id} gagal pada percobaan ${job.attempts}/${job.maxAttempts}: ${message}`
    );
  } finally {
    clearInterval(heartbeat);
  }
}

async function writeBooks(){
  const cache=new Map<string,ReturnType<typeof splitPoints>>();
  while(!stopping){
    try{
      const worked=await rewriteOne(async j=>{
        const doc=await db.studyDocument.findFirst({where:{id:j.doc,userId:j.owner,deletedAt:null,status:{in:["READY","UPLOADED"]},storageBucket:STUDY_DOCUMENTS_BUCKET},select:{id:true}});
        if(!doc)return null;
        const key=j.doc+":"+j.version;
        let points=cache.get(key);
        if(!points){
          points=splitPoints(await db.documentPage.findMany({where:{documentId:j.doc},orderBy:{pageNumber:"asc"},select:{pageNumber:true,text:true}}));
          if(cache.size>=3)cache.clear();
          cache.set(key,points);
        }
        return points;
      },prompt=>localReply(prompt));
      await delay(worked?2500:6000);
    }catch{console.warn("Penulisan ebook tertunda. Mencoba lagi.");await delay(15000);}
  }
}

async function main() {
  console.info("[DOCUMENT WORKER] Worker aktif.");
  const books=writeBooks();

  try {
    let failures = 0;
    let idle = 0;
    while (!stopping) {
      try {
        const now = Date.now();
        if (now - lastRecoveryAt >= RECOVERY_INTERVAL_MS) {
          await recoverStaleJobs();
          lastRecoveryAt = now;
        }
        // Avoid opening a multi-query transaction when the queue is empty.
        const available = await db.documentJob.findFirst({
          where: { status: "QUEUED", createdAt: { gte: workerSince }, availableAt: { lte: new Date() } },
          select: { id: true },
        });
        const job = available ? await claimNextJob() : null;
        if (!job) {
          failures = 0;
          idle = Math.min(4, idle + 1);
          await delay(POLL_INTERVAL_MS * idle);
          continue;
        }
        idle = 0;
        await processClaimedJob(job);
        failures = 0;
      } catch (err) {
        if (stopping) break;
        const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
        if (!/^(P100[128]|P1017|P202[48]|P2034|ECONNRESET|ENETUNREACH|EAI_AGAIN|ETIMEDOUT|ECONNREFUSED|57P0[123]|08[A-Z0-9]{3})$/.test(code)
            && !(err instanceof Error && /connection|timeout|timed out|network|socket|connect|pool/i.test(err.message))) throw err;
        const retryMs = Math.min(60000, POLL_INTERVAL_MS * 2 ** Math.min(failures++,5));
        console.warn("[DOCUMENT WORKER] Gangguan basis data", code, "Coba lagi dalam", retryMs, "ms.");
        await delay(retryMs);
      }
    }
  } finally {
    stopping=true;
    await books;
    await db.$disconnect();
    console.info("[DOCUMENT WORKER] Worker berhenti.");
  }
}

main().catch((error) => {
  console.error("[DOCUMENT WORKER] Kesalahan fatal:", error);
  process.exitCode = 1;
});
