import { notify } from "@/lib/live";
import { guardWrite } from "@/lib/security/request";
import {computeRankFromXp, SUMUHUN_TIERS} from "@/lib/study/rank-system";
import { matchQuestions } from "@/lib/study/duel";
import { day } from "@/lib/study/practice";
import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { z } from "zod";

const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
const json = (data: unknown) =>
  Response.json(data, { headers: { "Cache-Control": "private,no-store" } });
const visible = {
  isSuspended: false,
  isPublicProfile: true,
  emailVerifiedAt: { not: null },
};
const person = { id: true, displayName: true, totalXp: true } as const;
const active = async () => {
  const id = await getSessionUserId();
  return id
    ? db.user.findFirst({
        where: { id, isSuspended: false, emailVerifiedAt: { not: null } },
        select: { id: true, isPublicProfile: true, totalXp: true },
      })
    : null;
};
const id = z.string().regex(/^[\w-]{1,80}$/);
const theme = z.enum(["thanks", "launch", "spark", "prize"]);
const body = (n: number) => z.string().trim().min(1).max(n);
type Round=ReturnType<typeof matchQuestions>[number]&{blue?:number;red?:number};
function roundState(rounds:Round[],side:"blue"|"red"){
 const played=rounds.filter(q=>q[side]!==undefined);
 return {answered:played.length,hits:played.filter(q=>q[side]===q.key).length};
}
const input = z.discriminatedUnion("action", [
  z.object({action:z.literal("playRound"),id,index:z.number().int().min(0).max(4),choice:z.number().int().min(0).max(3)}),
  z.object({ action: z.literal("removePost"), id }),
  z.object({ action: z.literal("invite"), id }),
  z.object({ action:z.literal("queueDuel"),join:z.boolean() }),
  z.object({
    action: z.literal("submitDuel"),
    id,
    answers: z.array(z.number().int().min(0).max(3)).length(5),
  }),
  z.object({ action: z.literal("revise"), id, body: body(500) }),
  z.object({ action: z.literal("post"), theme, body: body(500) }),
  z.object({ action: z.literal("comment"), id, body: body(350) }),
  z.object({ action: z.literal("like"), id, on: z.boolean() }),
  z.object({ action: z.literal("follow"), id, on: z.boolean() }),
  z.object({ action: z.literal("read"), id: id.optional() }),
  z.object({ action: z.literal("seen"), id, message: id }),
  z.object({
    action: z.literal("send"),
    id,
    body: body(1500),
    theme: theme.optional(),
    replyTo: id.optional(),
    clientId: z.string().uuid(),
  }),
]);
const conversation = (me: string, other: string) => ({
  OR: [
    { senderId: me, receiverId: other },
    { senderId: other, receiverId: me },
  ],
});

export async function GET(req: Request) {
  const user = await active();
  if (!user) return fail("Masuk kembali.", 401);
  const me = user.id;
  const p = new URL(req.url).searchParams,
    kind = p.get("view"),
    other = p.get("id") || "",
    q = (p.get("q") || "").trim().slice(0, 55);
  const cursor = p.get("before");
  const page: { cursor?: { id: string }; skip?: number } =
    cursor && id.safeParse(cursor).success
      ? { cursor: { id: cursor }, skip: 1 }
      : {};
  if (kind === "connections") {
    const owner = other || me;
    if (
      owner !== me &&
      !(await db.user.findFirst({
        where: { ...visible, id: owner },
        select: { id: true },
      }))
    )
      return fail("Profil tidak tersedia.", 404);
    const mine = p.get("side") === "following";
    return json(
      await db.user.findMany({
        where: {
          ...visible,
          ...(mine
            ? { followers: { some: { sourceId: owner } } }
            : { following: { some: { targetId: owner } } }),
        },
        select: person,
        orderBy: [{ displayName: "asc" }, { id: "asc" }],
        take: 40,
        ...page,
      }),
    );
  }
  if (kind === "counts") {
    const counts = await db.user.findUniqueOrThrow({
      where: { id: me },
      select: {
        _count: {
          select: {
            followers: { where: { source: visible } },
            following: { where: { target: visible } },
          },
        },
      },
    });
    return json(counts);
  }
  if (kind === "profile" && other) {
    const monday = day();
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));

    const profile = await db.user.findFirst({
      where: { ...visible, id: other },
      select: {
        ...person,
        bio: true,
        createdAt: true,
        followers: { where: { sourceId: me }, select: { sourceId: true } },
        following: { where: { targetId: me }, select: { targetId: true } },
        avatarUrl: true,
        currentStreakDays: true,
        lastActiveDate: true,
        posts: {
          select: { id: true, body: true },
          orderBy: { createdAt: "desc" },
          take: 3,
        },
        _count: {
          select: {
            posts: true,
            followers: { where: { source: visible } },
            following: { where: { target: visible } },
            activityLogs: {
              where: { activityDate: { gte: monday, lte: day() } },
            },
          },
        },
      },
    });
    if (!profile) return fail("Profil ini tidak tersedia.", 404);
    const { lastActiveDate, createdAt, followers, following, ...fields } =
      profile;
    return json({
      ...fields,
      joined: createdAt.toLocaleDateString("id-ID", {
        dateStyle: "long",
        timeZone: "Asia/Jakarta",
      }),
      following: followers.length > 0,
      followsYou: following.length > 0,
      avatarUrl: profile.avatarUrl?.startsWith("data:image/jpeg;base64,")
        ? profile.avatarUrl
        : null,
      currentStreakDays:
        lastActiveDate && day().getTime() - lastActiveDate.getTime() <= 86400000
          ? profile.currentStreakDays
          : 0,
    });
  }
  if (kind === "league") {
    const monday = day();
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const weekly = p.get("period") === "week";
    const rows = await db.$queryRaw<
      { id: string; name: string; xp: number; score: number; place: number }[]
    >`
 WITH scores AS (SELECT u.id,u."displayName" AS name,u."totalXp" AS xp,
 CASE WHEN ${weekly} THEN COALESCE(SUM(l."xpEarned"),0)::int ELSE u."totalXp" END AS score
 FROM "User" u LEFT JOIN "StudyActivityLog" l ON l."userId"=u.id AND l."activityDate">=${monday}
 WHERE u."isPublicProfile" AND NOT u."isSuspended" AND u."emailVerifiedAt" IS NOT NULL GROUP BY u.id),
 ranked AS (SELECT *,rank() OVER(ORDER BY score DESC)::int AS place FROM scores)
 SELECT * FROM ranked WHERE place<=30 OR id=${me} ORDER BY place,id LIMIT 100`;
    return json(rows.map((r) => ({ ...r, self: r.id === me })));
  }
  if (kind==="opponents") {
    return json(await db.user.findMany({where:{...visible,id:{not:me,...(other?{equals:other}:{})},
      ...(q?{displayName:{contains:q,mode:"insensitive"}}:{})},select:person,orderBy:{displayName:"asc"},take:24}));
  }
  if (kind === "duels") {
    const [queue,rows]=await Promise.all([db.learningData.findUnique({where:{userId_slot:{userId:me,slot:"duel-queue"}}}), db.studyDuel.findMany({
      where: {
        OR: [{ fromId: me }, { toId: me }],
        AND: [{OR:[{createdAt:{gt:new Date(Date.now()-86400000)}},{firstScore:{not:null},secondScore:{not:null}}]}],
        challenger: visible,
        opponent: visible,
      },
      include: { challenger: { select: person }, opponent: { select: person } },
      take: 50,
      orderBy: { createdAt: "desc" },
    })]);
    return json({waiting:Math.max(0,Number(queue?.data||0)-Date.now()),matches:
      rows.map((r) => {
        const own = r.fromId === me,
          score = own ? r.firstScore : r.secondScore;
        return {
          id: r.id,
          peer: (own ? r.opponent : r.challenger).id,
          incoming: !own,
          tier: (r.questions as {tier?:string}[])[0]?.tier,
          publicMatch: (r.questions as {publicMatch?:boolean}[])[0]?.publicMatch === true,
          name: (own ? r.opponent : r.challenger).displayName,
          score,
          mine:roundState(r.questions as Round[],own?"blue":"red"),
          other:roundState(r.questions as Round[],own?"red":"blue"),
          rival: own ? r.secondScore : r.firstScore,
          questions:
            score == null
              ? (r.questions as ReturnType<typeof matchQuestions>).map((q) => ({
                  prompt: q.prompt,
                  choices: q.choices,
                }))
              : [],
        };
      })});
  }
  if (kind === "count") {
    const [notices, messages] = await Promise.all([
      db.campusNotice.count({ where: { userId: me, readAt: null } }),
      db.campusMessage.count({ where: { receiverId: me, readAt: null } }),
    ]);
    return json({ notices, messages });
  }
  if (kind === "inbox")
    return json(
      await db.campusNotice.findMany({
        where: {
          userId: me,
          ...(p.get("filter") === "unread" ? { readAt: null } : {}),
        },
        select: {
          id: true,
          actor: { select: person },
          kind: true,
          detail: true,
          postId: true,
          createdAt: true,
          readAt: true,
        },
        take: 25,
        ...page,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
    );
  if (kind === "feed") {
    const posts = await db.campusPost.findMany({
      where: {
        author: visible,
        ...(other ? { id: other } : {}),
        ...(p.get("filter") === "follow"
          ? { author: { ...visible, followers: { some: { sourceId: me } } } }
          : {}),
      },
      include: {
        author: { select: person },
        likes: { where: { userId: me }, select: { userId: true } },
        _count: { select: { likes: true, comments: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 12,
      ...page,
    });
    return json(
      posts.map(({ likes, ...post }) => ({ ...post, liked: likes.length > 0 })),
    );
  }
  if (kind === "comments" && other)
    return json(
      await db.campusComment.findMany({
        where: { postId: other, post: { author: visible }, author: visible },
        include: { author: { select: person } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 30,
        ...page,
      }),
    );
  if (kind === "people") {
    const recent = await db.$queryRaw<
      { id: string; last: string; at: Date; unread: number }[]
    >`WITH messages AS (
    SELECT CASE WHEN "senderId"=${me} THEN "receiverId" ELSE "senderId" END peer, body, "createdAt",
      ("receiverId"=${me} AND "readAt" IS NULL)::int unseen
    FROM "CampusMessage" WHERE "senderId"=${me} OR "receiverId"=${me})
    SELECT DISTINCT ON(peer) peer AS id, left(body,60) AS last, "createdAt" AS at, (sum(unseen) OVER(PARTITION BY peer))::int AS unread FROM messages ORDER BY peer, "createdAt" DESC`;
    const byId = new Map(recent.map((row) => [row.id, row]));
    const select = {
      ...person,
      followers: { where: { sourceId: me }, select: { sourceId: true } },
    };
    const search = q
      ? { displayName: { contains: q, mode: "insensitive" as const } }
      : {};
    const ids = [...byId.keys()];
    if (other) ids.push(other);
    const [contacts, others] = await Promise.all([
      ids.length
        ? db.user.findMany({
            where: { ...visible, ...search, id: { in: ids, not: me } },
            select,
          })
        : [],
      db.user.findMany({
        where: { ...visible, ...search, id: { not: me, notIn: ids } },
        take: 20,
        orderBy: { displayName: "asc" },
        select,
      }),
    ]);
    return json(
      [...contacts, ...others]
        .map(({ followers, ...u }) => ({
          ...u,
          following: followers.length > 0,
          ...byId.get(u.id),
        }))
        .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0)),
    );
  }
  if (
    kind === "thread" &&
    other &&
    other !== me &&
    id.safeParse(other).success
  ) {
    const peer = await db.user.findFirst({
      where: { id: other, ...visible },
      select: person,
    });
    if (!peer) return fail("Akun tidak tersedia.", 404);
    const messages = await db.campusMessage.findMany({
      where: conversation(me, other),
      include: { reply: { select: { body: true, senderId: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 40,
      ...page,
    });
    return json({ peer, messages: messages.reverse() });
  }
  return fail("Pilihan tidak tersedia.");
}

export async function POST(req: Request) {
  const blocked = guardWrite(req, "json");
  if (blocked) return blocked;
  const user = await active();
  if (!user) return fail("Masuk kembali.", 401);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("Gunakan JSON.", 415);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Periksa isianmu.");
  const data = parsed.data,
    me = user.id;
  const ok = () => json({ ok: true });
  if (data.action === "read") {
    await db.campusNotice.updateMany({
      where: { userId: me, id: data.id, readAt: null },
      data: { readAt: new Date() },
    });
    return ok();
  }
  if (data.action === "seen") {
    const last = await db.campusMessage.findFirst({
      where: { id: data.message, senderId: data.id, receiverId: me },
      select: { createdAt: true },
    });
    const seen = last && await db.campusMessage.updateMany({
        where: {
          senderId: data.id,
          receiverId: me,
          readAt: null,
          createdAt: { lte: last.createdAt },
        },
        data: { readAt: new Date() },
      });
    if (seen?.count) notify("chat", data.id);
    return ok();
  }
  if (data.action === "removePost") {
    const removed = await db.campusPost.deleteMany({
      where: { id: data.id, authorId: me },
    });
    return removed.count ? ok() : fail("Kabar tidak tersedia.", 404);
  }
  if (!user.isPublicProfile)
    return fail("Profil privat tidak bisa berinteraksi di komunitas.", 403);
  if (
    !checkRateLimit({
      key: me + ":" + data.action,
      limit: data.action === "post" ? 5 : 45,
      windowMs: 60000,
    }).allowed
  )
    return fail("Tunggu sebentar sebelum mengirim lagi.", 429);
  if (data.action === "revise") {
    const updated = await db.campusPost.updateMany({
      where: { authorId: me, id: data.id },
      data: { body: data.body },
    });
    return updated.count ? ok() : fail("Kabar tidak ditemukan.", 404);
  }
  if (data.action === "queueDuel") {
    const slot="duel-queue", rank=computeRankFromXp(user.totalXp);
    const expires=await db.$transaction(async tx=>{
      // Serialize the short pairing step, including cancellation and retries.
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(735011)`;
      const now=Date.now();
      await tx.learningData.deleteMany({where:{slot,userId:me}});
      if(!data.join)return 0;
      const open=await tx.studyDuel.findFirst({where:{OR:[{fromId:me,firstScore:null},{toId:me,secondScore:null}],
        createdAt:{gt:new Date(now-86400000)},challenger:visible,opponent:visible,
        questions:{path:["0","publicMatch"],equals:true}}});
      if(open)return 0;
      const other=await tx.learningData.findFirst({where:{slot, data:{gt:now},user:{...visible,
        totalXp:{gte:rank.tierMinXp,lt:SUMUHUN_TIERS[rank.tierNumber]?.minXp}}},select:{userId:true}});
      if(!other){
        const until=now+120000;
        await tx.learningData.create({data:{userId:me,slot,data:until}});
        return until;
      }
      await tx.learningData.deleteMany({where:{slot,userId:other.userId}});
      await tx.studyDuel.create({data:{fromId:me,toId:other.userId,questions:matchQuestions(rank.tierNumber,true)}});
      await tx.campusNotice.create({data:{userId:other.userId,actorId:me,kind:"DUEL",detail:"Lawan publik ditemukan."}});
      return other.userId;
    },{timeout:12000});
    if(typeof expires==="string")notify("duel",me,expires);
    return json({until:typeof expires==="number"?expires:0});
  }
  if (data.action === "invite") {
    if (
      data.id === me ||
      !(await db.user.findFirst({
        where: { ...visible, id: data.id },
        select: { id: true },
      }))
    )
      return fail("Pilih lawan yang tersedia.");
    if (
      !checkRateLimit({ key: "invite:" + me, limit: 6, windowMs: 3600000 })
        .allowed
    )
      return fail("Maksimal enam undangan per jam.");
    const made = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${me},${data.id}) ORDER BY id FOR UPDATE`;
      if (
        await tx.studyDuel.findFirst({
          where: {
            fromId: { in: [me, data.id] },
            toId: { in: [me, data.id] },
            createdAt: { gt: new Date(Date.now() - 86400000) },
            OR: [{ firstScore: null }, { secondScore: null }],
          },
        })
      )
        return false;
      await tx.studyDuel.create({
        data: { fromId: me, toId: data.id, questions: matchQuestions(computeRankFromXp(user.totalXp).tierNumber) },
      });
      await tx.campusNotice.create({
        data: {
          userId: data.id,
          actorId: me,
          kind: "DUEL",
          detail: "Buka Battle soal untuk bermain.",
        },
      });
      return true;
    });
    if (made) notify("duel", me, data.id);
    return json({existing:!made});
  }
  if(data.action==="playRound"){
    const out=await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "StudyDuel" WHERE id=${data.id} AND ("fromId"=${me} OR "toId"=${me}) FOR UPDATE`;
      const row=await tx.studyDuel.findFirst({where:{id:data.id,challenger:visible,opponent:visible,createdAt:{gt:new Date(Date.now()-86400000)},OR:[{fromId:me},{toId:me}]}});
      if(!row)return null;
      const own=row.fromId===me,side=own?"blue":"red",field=own?"firstScore":"secondScore";
      const rounds=row.questions as Round[];
      if(row[field]!==null||roundState(rounds,side).answered!==data.index||!rounds[data.index])return null;
      rounds[data.index][side]=data.choice;
      const state=roundState(rounds,side);
      await tx.studyDuel.update({where:{id:row.id},data:{questions:rounds,[field]:state.answered===rounds.length?state.hits:null}});
      return {peer:own?row.toId:row.fromId,correct:rounds[data.index].key===data.choice};
    });
    if(!out)return fail("Ronde sudah berubah. Cek progres terbaru.",409);
    notify("duel",me,out.peer);
    return json({correct:out.correct});
  }
  if (data.action === "submitDuel") {
    const row = await db.studyDuel.findFirst({
      where: { id: data.id, challenger:visible,opponent:visible,createdAt:{gt:new Date(Date.now()-86400000)}, OR: [{ fromId: me }, { toId: me }] },
    });
    if (!row) return fail("Duel tidak tersedia.", 404);
    const score = (row.questions as ReturnType<typeof matchQuestions>).filter(
      (q, i) => data.answers[i] === q.key,
    ).length;
    const field = row.fromId === me ? "firstScore" : "secondScore";
    if(roundState(row.questions as Round[],row.fromId===me?"blue":"red").answered)return fail("Lanjutkan ronde yang sudah dimulai.",409);
    const changed = await db.studyDuel.updateMany({
      where: { id: data.id, [field]: null,questions:{equals:row.questions as Round[]},AND:[{OR:[{fromId:me},{toId:me}]}] },
      data: { [field]: score },
    });
    if (changed.count) notify("duel", row.fromId, row.toId);
    return changed.count ? ok() : fail("Hasil sudah disimpan.", 409);
  }
  if (data.action === "post") {
    const post = await db.campusPost.create({
      data: { authorId: me, body: data.body, theme: data.theme },
    });
    return json({ id: post.id });
  }
  if (data.action === "send" || data.action === "follow") {
    const peer = data.id;
    if (
      me === peer ||
      !(await db.user.findFirst({
        where: { id: peer, ...visible },
        select: { id: true },
      }))
    )
      return fail("Akun tidak tersedia.", 404);
    if (data.action === "send") {
      if (
        data.replyTo &&
        !(await db.campusMessage.findFirst({
          where: { id: data.replyTo, ...conversation(me, peer) },
          select: { id: true },
        }))
      )
        return fail("Pesan asal tidak ditemukan.", 404);
      const m = await db.campusMessage.upsert({
        where: { senderId_clientId: { senderId: me, clientId: data.clientId } },
        update: {},
        create: {
          receiverId: peer,
          senderId: me,
          body: data.body,
          theme: data.theme,
          replyTo: data.replyTo,
          clientId: data.clientId,
        },
        select: { id: true },
      });
      notify("chat", me, peer);
      return json(m);
    }
    await db.$transaction(async (tx) => {
      const edge = { sourceId: me, targetId: peer };
      if (!data.on) {
        await tx.campusFollow.deleteMany({ where: edge });
        await tx.campusNotice.deleteMany({
          where: { actorId: me, userId: peer, kind: "FOLLOW" },
        });
        return;
      }
      if (
        (
          await tx.campusFollow.createMany({
            data: [edge],
            skipDuplicates: true,
          })
        ).count
      )
        await tx.campusNotice.create({
          data: {
            actorId: me,
            userId: peer,
            kind: "FOLLOW",
            detail: "Mulai mengikuti kamu.",
          },
        });
    });
    return ok();
  }
  const post = await db.campusPost.findFirst({
    where: { id: data.id, author: visible },
    select: { authorId: true, body: true, id: true },
  });
  if (!post) return fail("Postingan tidak ditemukan.", 404);
  const base = { actorId: me, userId: post.authorId, postId: post.id };
  await db.$transaction(async (tx) => {
    if (data.action === "comment") {
      await tx.campusComment.create({
        data: { authorId: me, postId: post.id, body: data.body },
      });
      if (me !== post.authorId)
        await tx.campusNotice.create({
          data: { ...base, kind: "COMMENT", detail: data.body.slice(0, 165) },
        });
    } else {
      const edge = { postId: post.id, userId: me };
      if (!data.on) {
        await tx.campusLike.deleteMany({ where: edge });
        await tx.campusNotice.deleteMany({ where: { ...base, kind: "LIKE" } });
        return;
      }
      if (
        (await tx.campusLike.createMany({ data: [edge], skipDuplicates: true }))
          .count &&
        me !== post.authorId
      )
        await tx.campusNotice.create({
          data: { ...base, kind: "LIKE", detail: post.body.slice(0, 165) },
        });
    }
  });
  return ok();
}
