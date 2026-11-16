import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "clipo_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export type Role = "member" | "admin" | "demo";

export type Session = {
  uid: string;
  email: string;
  name: string;
  picture?: string;
  role: Role;
};

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET não configurado");
  return new TextEncoder().encode(secret);
}

export async function signSession(session: Session) {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(key());
}

export async function verifySession(token?: string | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (typeof payload.uid !== "string" || typeof payload.email !== "string") return null;
    return {
      uid: payload.uid,
      email: payload.email,
      name: String(payload.name ?? ""),
      picture: typeof payload.picture === "string" ? payload.picture : undefined,
      role: (payload.role as Role) ?? "member",
    };
  } catch {
    return null;
  }
}
