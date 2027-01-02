import { db } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { guardWrite } from "@/lib/security/request";
import { cleanAvatar, profileInput } from "@/lib/security/profile";

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function PATCH(req: Request) {
  const blocked = guardWrite(req, "profile");
  if (blocked) return blocked;
  try {
    const id = await getSessionUserId(true);
    if (!id) return fail("Silakan masuk terlebih dahulu.", 401);
    if (!checkRateLimit({ key: "profile:" + id, limit: 15, windowMs: 60000 }).allowed)
      return fail("Terlalu sering menyimpan. Coba lagi sebentar.", 429);
    const result = profileInput.safeParse(await req.json().catch(() => null));
    if (!result.success) return fail("Periksa nama, bio, dan format foto.", 400);
    const { avatar, ...fields } = result.data;
    const avatarUrl = avatar ? await cleanAvatar(avatar) : undefined;
    if (avatarUrl === null) return fail("Foto tidak valid. Pilih foto lain.", 400);
    const user = await db.user.update({
      where: { id, isSuspended: false },
      data: { ...fields, avatarUrl, ...(id.startsWith('guest_')?{isPublicProfile:false}:{}) },
      select: { id: true, displayName: true },
    });
    return Response.json(user);
  } catch {
    return fail("Profil belum tersimpan. Silakan coba kembali.", 500);
  }
}