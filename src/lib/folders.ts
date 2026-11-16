import "server-only";
import { createHash } from "crypto";

/** Opaque per-user folder name for blob paths. */
export function userFolder(uid: string) {
  return createHash("sha256").update(uid).digest("hex").slice(0, 16);
}
