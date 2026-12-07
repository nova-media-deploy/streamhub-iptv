import crypto from "node:crypto";
import { getSetting } from "./db";

async function key(): Promise<Buffer> {
  const material = process.env.SECRETS_KEY || (await getSetting("session_secret")) || "streamhub";
  return crypto.scryptSync(material, "streamhub-xtream-v1", 32);
}

export async function encryptSecret(plain: string): Promise<string> {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", await key(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${enc.toString("base64url")}`;
}

export async function decryptSecret(payload: string): Promise<string> {
  const [version, ivB64, tagB64, dataB64] = payload.split(":");
  if (version !== "v1" || !ivB64 || !tagB64 || !dataB64) throw new Error("bad secret payload");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    await key(),
    Buffer.from(ivB64, "base64url")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
