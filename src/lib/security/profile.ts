import sharp from "sharp";
import { z } from "zod";

export const profileInput = z.strictObject({
  displayName: z.string().trim().min(2).max(80).regex(/^[^\p{Cc}]+$/u),
  bio: z.string().trim().max(280).optional(),
  isPublicProfile: z.boolean().optional(),
  avatar: z.string().max(180023).regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/).optional(),
});

export async function cleanAvatar(data: string) {
  const bytes = Buffer.from(data.slice("data:image/jpeg;base64,".length), "base64");
  if (bytes.length > 135000 || bytes[0] !== 255 || bytes[1] !== 216) return null;
  try {
    const image = sharp(bytes, { limitInputPixels: 220 * 220, failOn: "warning" });
    const info = await image.metadata();
    if (info.format !== "jpeg" || info.width !== 220 || info.height !== 220) return null;
    const clean = await image.jpeg({ quality: 88 }).toBuffer();
    return "data:image/jpeg;base64," + clean.toString("base64");
  } catch {
    return null;
  }
}