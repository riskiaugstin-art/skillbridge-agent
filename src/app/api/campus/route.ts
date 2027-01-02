import {enterGuest} from "@/lib/study/guest";
import { studyTool, toolInput } from "@/lib/study/tool";
import {enqueue,progress as bookProgress} from "@/lib/study/rewrite";
import { localBrief } from "@/lib/study/local-brief";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { guardWrite } from "@/lib/security/request";
import { explainAnswer, conceptQuiz } from "@/lib/study/mentor-ai";
import { getSessionUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  createQuiz,
  score,
  day,
  streak,
  type Question,
} from "@/lib/study/practice";
import { library, documentScope, result, home } from "@/lib/study/campus";
import { supabaseAdmin } from "@/lib/storage/supabase";
import { discuss, discussion } from "@/lib/study/discuss";
import { isReaderNote } from "@/lib/study/practice";
import { z } from "zod";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function GET(req: Request) {
  const userId = await getSessionUserId(true);
  if (!userId) return fail("Masuk kembali.", 401);
  const params = new URL(req.url).searchParams;
  const id = params.get("file");
  const guest=userId.startsWith("guest_");
  if(guest && (params.has("reviews")||params.has("shelf")))return fail("Rak tamu terpisah.",403);
  const shared = {
    ...documentScope, status: "READY" as const, isShared: true,
    user: { isPublicProfile: true, isSuspended: false, emailVerifiedAt: { not: null } },
  };
  if (params.has("reviews")) {
    const documentId=params.get("reviews")!;
    if(!await db.studyDocument.findFirst({where:{id:documentId,...shared},select:{id:true}}))return fail("Modul tidak tersedia.",404);
    const skip=Math.min(5000,Math.max(0,parseInt(params.get("offset")||"0",10)||0));
    const reviews=await db.moduleReview.findMany({where:{documentId,user:{isSuspended:false}},orderBy:[{updatedAt:"desc"},{userId:"asc"}],skip,take:11,select:{rating:true,body:true}});
    return Response.json({reviews:reviews.slice(0,10),more:reviews.length>10});
  }
  if (params.has("shelf")) {
    const owner = params.get("shelf");
    const query = params.get("q")?.trim().slice(0,80);
    const page = Math.max(0,Math.min(500,Number.parseInt(params.get("page") || "0",10)||0));
    const rows = await db.studyDocument.findMany({
      where: { ...shared, ...(params.has("saved")?{saves:{some:{userId}}}:{}), ...(owner ? { userId: owner } : {}),
        ...(query ? { OR: [{ fileName: { contains: query, mode: "insensitive" } },
          { user: { displayName: { contains: query, mode: "insensitive" } } }] } : {}) },
      select: { id:true, fileName:true, fileSize:true,
      saves:{where:{userId},select:{documentId:true}},
      reviews:{where:{userId},select:{rating:true,body:true}},
      user:{select:{id:true,displayName:true}} },
      orderBy:[{createdAt:"desc"},{id:"desc"}], skip:page*6, take:7
    });
    const [stats,badges]=await Promise.all([
      db.moduleReview.groupBy({by:["documentId"],where:{documentId:{in:rows.map(r=>r.id)},user:{isSuspended:false}},_avg:{rating:true},_count:true}),
      db.$queryRaw<{author:string}[]>`
        SELECT d."userId" AS author FROM "ModuleReview" r
        JOIN "StudyDocument" d ON d.id=r."documentId"
        JOIN "User" u ON u.id=r."userId"
        WHERE d."userId"=ANY(${rows.map(r=>r.user.id)}::text[]) AND d."isShared"
          AND d.status='READY' AND d."deletedAt" IS NULL AND NOT u."isSuspended"
          AND d."storageBucket"=${documentScope.storageBucket}
        GROUP BY d."userId" HAVING COUNT(DISTINCT r."userId")>=3 AND AVG(r.rating)>=4`
    ]);
    return Response.json({more:rows.length>6,items:rows.slice(0,6).map(({saves,reviews,...r})=>{
      const s=stats.find(a=>a.documentId===r.id);
      return {...r,fileSize:Number(r.fileSize),mine:r.user.id===userId,saved:!!saves.length,myReview:reviews[0],count:s?._count??0,average:s?._avg.rating?.toFixed(1),badge:badges.some(b=>b.author===r.user.id)}
    })},
      {headers:{"Cache-Control":"private, no-store"}});
  }
  if (params.has("illustration")) {
    const pageNumber=Number(params.get("illustration"));
    if(!id||!Number.isSafeInteger(pageNumber)||pageNumber<1)return fail("Halaman tidak valid.",400);
    const asset=await db.documentAsset.findFirst({where:{documentId:id,document:{userId,...documentScope,status:"READY"},page:{pageNumber},assetType:"PAGE_IMAGE",mimeType:"image/png",storageBucket:documentScope.storageBucket},select:{storagePath:true}});
    if(!asset)return fail("Tidak ada ilustrasi pada halaman ini.",404);
    const image=await supabaseAdmin.storage.from(documentScope.storageBucket).download(asset.storagePath);
    if(!image.data)return fail("Halaman tidak tersedia.",404);
    return new Response(image.data,{headers:{"Content-Type":"image/png","X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store"}});
  }
  if (!id) return Response.json(await home(userId));
  const doc = await db.studyDocument.findFirst({
    where: { id, OR: [{ userId, ...documentScope }, ...(guest?[]:[shared])] },
  });
  if (!doc) return fail("Berkas tidak tersedia.", 404);
  if(guest && doc.storagePath===userId+"/contoh.txt"){
    const page=await db.documentPage.findFirstOrThrow({where:{documentId:doc.id}});
    return new Response(page.text,{headers:{"Content-Type":"text/plain; charset=utf-8","Content-Disposition":"attachment; filename=Statistika.txt","Cache-Control":"no-store"}});
  }
  const { data: file, error } = await supabaseAdmin.storage
    .from(doc.storageBucket)
    .download(doc.storagePath);
  if (error || !file) return fail("File asli tidak ditemukan.", 404);
  return new Response(file, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition":
        "attachment; filename*=UTF-8''" + encodeURIComponent(doc.fileName),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
const quiz = z.object({
  total: z.number().int().min(1).max(50),
  typed: z.boolean(),
  picks: z
    .array(
      z.object({
        id: z.string(),
        points: z.array(z.number().int()).max(5000),
        count: z.number().int(),
      }),
    )
    .max(50),
});
export async function POST(req: Request) {
  const blocked = guardWrite(req, "json");
  if (blocked) return blocked;
  if(new URL(req.url).searchParams.get("guest")==="1")return enterGuest(req);
  const userId = await getSessionUserId(true);
  if (!userId) return fail("Sesi habis. Silakan masuk kembali.", 401);
  try {
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return fail("Gunakan JSON.", 415);
    const body = await req.json();
    const id = String(body.id || "");
    if(userId.startsWith("guest_") && ["visibility","saveModule","reviewModule"].includes(body.action))return fail("Fitur publik membutuhkan akun.",403);
    switch (body.action) {
      case "ebookStatus": {
        const input=z.object({id:z.string().min(1).max(100),start:z.number().int().min(0).max(1000000)}).parse(body);
        if(!checkRateLimit({key:"book:"+userId,limit:60,windowMs:60000}).allowed)return fail("Coba lagi nanti.",429);
        const doc=await db.studyDocument.findFirst({where:{id:input.id,userId,...documentScope,status:"READY"},select:{id:true}});
        if(!doc)return fail("Modul tidak tersedia.",404);
        let status=bookProgress(userId,doc.id,input.start);
        if(!status){
          const lesson=(await library(userId,[doc.id]))[0];
          if(!lesson?.points.length)return fail("Belum ada teks.",409);
          enqueue(userId,doc.id,lesson.points);
          status=bookProgress(userId,doc.id,input.start);
        }
        return Response.json(status,{headers:{"Cache-Control":"private, no-store"}});
      }
      case "brief": {
        const input=z.object({id:z.string().min(1).max(100),focus:z.number().int().nonnegative().nullable()}).parse(body);
        if(!checkRateLimit({key:"brief:"+userId,limit:45,windowMs:600000}).allowed)
          return fail("Terlalu banyak permintaan. Coba lagi sebentar.",429);
        const lesson=(await library(userId,[input.id]))[0];
        if(!lesson || !["READY","UPLOADED"].includes(lesson.status) || !lesson.points.length ||
          (input.focus!==null && !lesson.points[input.focus]))return fail("Materi belum tersedia.",404);
        return Response.json(await localBrief(userId,lesson.points,input.focus),{headers:{"Cache-Control":"no-store"}});
      }
      case "saveModule":
      case "reviewModule": {
        const key={userId,documentId:id};
        if(body.action==="saveModule"&&body.saved===false){
          await db.moduleSave.deleteMany({where:key});
        }else if(body.action==="reviewModule"&&body.remove===true){
          await db.moduleReview.deleteMany({where:key});
        }else{
          const doc=await db.studyDocument.findFirst({where:{id,...documentScope,isShared:true,status:"READY",
            userId:{not:userId},user:{isPublicProfile:true,isSuspended:false,emailVerifiedAt:{not:null}}},select:{id:true}});
          if(!doc)return fail("Modul tidak tersedia atau milik sendiri.",403);
          const where={userId_documentId:key};
          if(body.action==="saveModule"){
            if(body.saved!==true)return fail("Pilihan tidak valid.");
            await db.moduleSave.upsert({where,create:key,update:{}});
          }else{
            const parsed=z.object({rating:z.number().int().min(1).max(5),body:z.string().trim().max(500)}).safeParse(body);
            if(!parsed.success)return fail("Pilih 1 sampai 5 bintang dan tulis maksimal 500 karakter.");
            await db.moduleReview.upsert({where,create:{...key,...parsed.data},update:parsed.data});
          }
        }
        return Response.json({ok:true});
      }
      case "visibility": {
        if (typeof body.shared !== "boolean" || (body.shared && body.rights !== true)) return fail("Konfirmasi izin berbagi.");
        const changed = await db.studyDocument.updateMany({
          where: {id,userId,...documentScope,...(body.shared ? {status:"READY" as const,user:{isPublicProfile:true}} : {})},
          data: {isShared:body.shared}
        });
        return changed.count ? Response.json({ok:true}) : fail("Periksa status modul dan profil publik.",409);
      }
      case "sync": {
        const { slot, version } = z
          .object({
            slot: z.string().regex(/^(videos|\d{4}-\d{2}-\d{2})$/),
            version: z.number().int().nonnegative(),
          })
          .parse(body);
        const now = day();
        now.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7));
        if (slot !== "videos" && slot !== now.toISOString().slice(0, 10))
          return fail("Minggu berganti. Muat ulang.");
        const data =
          slot === "videos"
            ? z
                .array(
                  z.object({
                    id: z.string().regex(/^[a-zA-Z0-9_-]{11}$/),
                    title: z.string().trim().min(1).max(300),
                  }),
                )
                .max(200)
                .parse(body.data)
            : z
                .array(
                  z.object({
                    day: z.enum([
                      "Senin",
                      "Selasa",
                      "Rabu",
                      "Kamis",
                      "Jumat",
                      "Sabtu",
                      "Minggu",
                    ]),
                    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
                    minutes: z.number().int().min(5).max(240),
                    id: z.string().max(100),
                    point: z.number().int().nonnegative(),
                    done: z.boolean(),
                  }),
                )
                .max(7)
                .parse(body.data);
        if (slot !== "videos") {
          const rows = data.filter((x) => "day" in x);
          if (new Set(rows.map((x) => x.day)).size !== rows.length)
            return fail("Satu sesi per hari.");
          const docs = await library(
            userId,
            rows.map((x) => x.id),
          );
          if (
            rows.some(
              (x) =>
                !docs.some(
                  (l) =>
                    l.id === x.id && l.status === "READY" && l.points[x.point],
                ) ||
                +x.time.slice(0, 2) * 60 + +x.time.slice(3) + x.minutes > 1440,
            )
          )
            return fail("Periksa waktu dan materi.");
        }
        const changed = version
          ? await db.learningData.updateMany({
              where: { userId, slot, version },
              data: { data, version: { increment: 1 } },
            })
          : await db.learningData.createMany({
              data: [{ userId, slot, data }],
              skipDuplicates: true,
            });
        return changed.count
          ? Response.json({ version: version + 1 })
          : fail(
              "Ada perubahan di perangkat lain. Muat ulang agar data tidak tertimpa.",
              409,
            );
      }
      case "retry": {
        const queued = await db.$transaction(async (tx) => {
          const change = await tx.studyDocument.updateMany({
            where: { id, userId, ...documentScope, OR:[{status:"FAILED"},{status:"QUEUED",updatedAt:{lt:new Date(Date.now()-86400000)},jobs:{none:{status:"RUNNING"}}}] },
            data: { status: "QUEUED", processedAt: null },
          });
          if (!change.count) return false;
          await tx.documentJob.updateMany({where:{documentId:id,status:"QUEUED"},data:{status:"FAILED"}});
          await tx.documentJob.create({
            data: {
              documentId: id,
              jobType: "PROCESS_DOCUMENT",
              payload: { reviewRequired: true },
            },
          });
          return true;
        });
        return queued
          ? Response.json({ id })
          : fail("Materi sudah diproses atau tidak tersedia.", 409);
      }
      case "reopen":
      case "approve":
      case "reject": {
        if(body.action==="approve"&&!(await library(userId,[id]))[0]?.points.length)return fail("Tidak ada materi yang terbaca. Periksa file asli.");
        const change = await db.studyDocument.updateMany({
          where: {
            id,
            userId,
            ...documentScope,
            processedAt: { not: null },
            status: body.action === "reopen" ? "ARCHIVED" : "UPLOADED",
          },
          data: {
            status:
              body.action === "reopen"
                ? "UPLOADED"
                : body.action === "approve"
                  ? "READY"
                  : "ARCHIVED",
          },
        });
        return change.count
          ? Response.json({ id })
          : fail("Materi tidak ditemukan atau sudah diperiksa.", 409);
      }
      case "mentor": {
        const index = z.number().int().nonnegative().parse(body.index);
        const record = await db.studyAttempt.findFirst({
          where: { userId, id, finishedAt: { not: null } },
        });
        if (!record) return fail("Hasil tidak tersedia.");
        const r = result(record),
          q = r.questions[index];
        if (!q) return fail("Soal tidak tersedia.");
        return Response.json(await explainAnswer(userId, q, r.answers[index]));
      }
      case "start": {
        const { total, typed, picks } = quiz.parse(body);
        const lessons = await library(
          userId,
          picks.map((p) => p.id),
        );
        let questions;
        try {
          questions = createQuiz(lessons, picks, total, typed);
        } catch (e) {
          return fail((e as Error).message);
        }
        if (body.concept === true) {
          if (total > 8 || typed)
            return fail("Pilih sampai 8 soal pilihan ganda.");
          const ai = await conceptQuiz(userId, questions);
          if (!ai)
            return fail(
              "Soal AI belum lolos pemeriksaan atau layanan sibuk. Matikan opsi AI untuk latihan kutipan.",
              503,
            );
          questions = ai;
        }
        const a = await db.studyAttempt.create({
          data: { userId, questions, mixed: picks.length > 1 },
        });
        return Response.json({
          id: a.id,
          mixed: a.mixed,
          questions: questions.map((q) => ({
            ...q,
            key: undefined,
            explanation: undefined,
            excerpt: "",
          })),
        });
      }
      case "finish": {
        const answers = z
          .array(z.string().trim().min(1).max(200))
          .max(50)
          .parse(body.answers);
        const saved = await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${userId} FOR UPDATE`;
          const a = await tx.studyAttempt.findFirst({ where: { id, userId } });
          if (!a) return null;
          if (a.finishedAt) return result(a);
          const questions = a.questions as unknown as Question[];
          if (answers.length !== questions.length) return null;
          const points = score(questions, answers, a.mixed),
            today = day();
          const profile = await tx.user.findUniqueOrThrow({
            where: { id: userId },
          });
          const current = streak(
            profile.lastActiveDate,
            profile.currentStreakDays,
            today,
          );
          const u = await tx.user.update({
            where: { id: userId },
            data: {
              totalXp: { increment: points },
              currentStreakDays: current,
              longestStreakDays: Math.max(current, profile.longestStreakDays),
              lastActiveDate: today,
            },
          });
          // Keep the previous dashboard’s accumulated points as well as new exercise rewards.
          await tx.studyProgress.upsert({
            where: { userId },
            create: { userId, xpPoints: u.totalXp },
            update: { xpPoints: { increment: points } },
          });
          await tx.studyActivityLog.upsert({
            where: { userId_activityDate: { userId, activityDate: today } },
            create: { userId, activityDate: today, xpEarned: points },
            update: { xpEarned: { increment: points } },
          });
          return result(
            await tx.studyAttempt.update({
              where: { id },
              data: { answers, points, finishedAt: new Date() },
            }),
          );
        });
        return saved
          ? Response.json(saved)
          : fail("Latihan tidak ditemukan atau jawaban tidak lengkap.");
      }
      case "tool": {
        const input = toolInput.parse(body);
        const lesson = (await library(userId,[input.id]))[0];
        const point = lesson?.points[input.point];
        if (lesson?.status !== "READY" || !point || isReaderNote(point.text)) return fail("Pilih poin yang sudah disetujui.");
        return Response.json(await studyTool(userId,point.text,input));
      }
      case "ask": {
        const input = discussion.parse(body);
        if (!id || id.length > 100) return fail("Pilih modul.");
        const lesson = (await library(userId, [id]))[0];
        const point = lesson?.points[input.point];
        if (lesson?.status !== "READY" || !point || isReaderNote(point.text))
          return fail("Pilih poin materi yang telah disetujui.");
        return Response.json(await discuss(userId, lesson.points, input));
      }
      default:
        return fail("Tindakan tidak dikenali.");
    }
  } catch (e) {
    console.error(e instanceof Error ? e.name : "campus");
    return fail(
      e instanceof z.ZodError
        ? "Periksa isianmu."
        : "Proses gagal. Coba lagi sebentar.",
      e instanceof z.ZodError ? 400 : 500,
    );
  }
}
