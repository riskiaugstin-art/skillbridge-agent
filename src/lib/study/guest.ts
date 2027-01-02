import "server-only";
import {randomUUID,createHash} from "node:crypto";
import {db} from "@/lib/db";
import {checkRateLimit,getClientIp} from "@/lib/auth/rate-limit";
import {getSession,setSessionCookie} from "@/lib/auth/session";
import {documentScope} from "./campus";

export async function enterGuest(req:Request){
  const current=await getSession(true);
  if(current)return Response.json({ok:true});
  if(!checkRateLimit({key:"guest:"+getClientIp(req),limit:12,windowMs:600000}).allowed||
     !checkRateLimit({key:"guest:global",limit:100,windowMs:600000}).allowed)
    return Response.json({error:"Ruang tamu sedang penuh. Coba lagi beberapa menit lagi."},{status:429});
  const id="guest_"+randomUUID();
  const text="Median adalah nilai tengah setelah data diurutkan. Untuk data 3, 6 dan 12, median adalah 6 karena berada di tengah. Jika jumlah data genap, ambil rata-rata dua nilai tengah.\n\nModus adalah nilai yang paling sering muncul. Pada data 5, 8, 3, 8, 5 dan 8, modusnya 8 karena muncul tiga kali.\n\nRata-rata diperoleh dengan membagi jumlah seluruh nilai dengan banyaknya data. Total 30 tiket selama tiga hari berarti rata-rata 10 tiket per hari.";
  await db.$transaction(async tx=>{
    await tx.user.create({data:{id,email:id+"@guest.invalid",username:id,displayName:"Nara",bio:"Sedang belajar membaca data dan grafik.",totalXp:8500,isPublicProfile:false}});
    await tx.roadmap.create({data:{userId:id,title:"Belajar analisis data",targetRole:"Analis data",weeklyHoursTarget:4}});
    const doc=await tx.studyDocument.create({data:{userId:id,moduleName:"Statistika",fileName:"Statistika dasar.txt",mimeType:"text/plain",fileSize:BigInt(Buffer.byteLength(text)),sha256:createHash("sha256").update(text).digest("hex"),storageBucket:documentScope.storageBucket,storagePath:id+"/contoh.txt",status:"READY",processedAt:new Date(),pageCount:1,pages:{create:{pageNumber:1,text,charCount:text.length}}}});
    const question={id:doc.id,point:0,source:"Statistika dasar · Poin 1",prompt:"Berapa median dari 3, 6 dan 12?",choices:["3","6","7","12"],key:"6",excerpt:text.split(".")[0],explanation:"Sesudah diurutkan, nilai tengahnya 6. Angka 7 adalah rata-ratanya."};
    await tx.studyAttempt.create({data:{userId:id,mixed:false,questions:[question],answers:["7"],finishedAt:new Date()}});
  });
  await setSessionCookie(id);
  return Response.json({ok:true});
}