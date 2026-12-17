import { createHash, randomBytes } from "node:crypto";
import type { AstroCookies } from "astro";
import { ObjectId } from "mongodb";
import { getDb } from "./db.ts";
import {
  MIN_PASSWORD_LENGTH,
  hashPassword,
  verifyPassword,
} from "./password.ts";

export interface Admin {
  id: string;
  email: string;
  lastLoginAt?: Date;
}

interface AdminDocument {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  createdAt: Date;
  lastLoginAt?: Date;
}

interface SessionDocument {
  _id: string;
  adminId: ObjectId;
  expiresAt: Date;
}

interface AttemptDocument {
  _id: string;
  count: number;
  expiresAt: Date;
}

const COOKIE = "d7_admin";
const SESSION_DAYS = 7;
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const admins = async () => (await getDb()).collection<AdminDocument>("admins");
const sessions = async () =>
  (await getDb()).collection<SessionDocument>("sessions");
const attempts = async () =>
  (await getDb()).collection<AttemptDocument>("loginAttempts");

const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const toAdmin = (admin: AdminDocument): Admin => ({
  id: admin._id.toHexString(),
  email: admin.email,
  lastLoginAt: admin.lastLoginAt,
});

const normalize = (email: string) => email.trim().toLowerCase();

/** Returns the administrator the session cookie belongs to. */
export async function getSessionAdmin(
  cookies: AstroCookies,
): Promise<Admin | undefined> {
  const token = cookies.get(COOKIE)?.value;
  if (!token) return undefined;

  const session = await (
    await sessions()
  ).findOne({
    _id: digest(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session) return undefined;

  const admin = await (await admins()).findOne({ _id: session.adminId });
  return admin ? toAdmin(admin) : undefined;
}

/** Signs in with email and password. Returns an error code when it fails. */
export async function signIn(
  cookies: AstroCookies,
  emailInput: string,
  password: string,
  address: string,
  secure: boolean,
): Promise<"ok" | "invalid" | "locked"> {
  const email = normalize(emailInput);
  const key = `${address}|${email}`;
  const log = await attempts();

  const attempt = await log.findOne({
    _id: key,
    expiresAt: { $gt: new Date() },
  });
  if (attempt && attempt.count >= MAX_ATTEMPTS) return "locked";

  const admin = await (await admins()).findOne({ email });
  const valid = admin
    ? await verifyPassword(password, admin.passwordHash)
    : false;

  if (!admin || !valid) {
    const expiresAt = new Date(Date.now() + LOCK_MINUTES * 60_000);
    if (attempt) await log.updateOne({ _id: key }, { $inc: { count: 1 } });
    else
      await log.updateOne(
        { _id: key },
        { $set: { count: 1, expiresAt } },
        { upsert: true },
      );
    return "invalid";
  }

  await log.deleteOne({ _id: key });
  await (
    await admins()
  ).updateOne({ _id: admin._id }, { $set: { lastLoginAt: new Date() } });

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await (
    await sessions()
  ).insertOne({
    _id: digest(token),
    adminId: admin._id,
    expiresAt,
  });
  cookies.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: expiresAt,
  });
  return "ok";
}

/** Ends the current session. */
export async function signOut(cookies: AstroCookies): Promise<void> {
  const token = cookies.get(COOKIE)?.value;
  if (token) await (await sessions()).deleteOne({ _id: digest(token) });
  cookies.delete(COOKIE, { path: "/" });
}

/** Lists administrators by email, with their last sign-in. */
export async function listAdmins(): Promise<Admin[]> {
  const all = await (await admins()).find().sort({ email: 1 }).toArray();
  const latest = await (
    await sessions()
  )
    .aggregate<{ _id: ObjectId; expiresAt: Date }>([
      { $group: { _id: "$adminId", expiresAt: { $max: "$expiresAt" } } },
    ])
    .toArray();
  const fromSessions = new Map(
    latest.map(({ _id, expiresAt }) => [
      _id.toHexString(),
      new Date(expiresAt.getTime() - SESSION_DAYS * 86_400_000),
    ]),
  );
  return all.map((admin) => ({
    ...toAdmin(admin),
    lastLoginAt: admin.lastLoginAt ?? fromSessions.get(admin._id.toHexString()),
  }));
}

/** Adds an administrator. Returns an error code when it fails. */
export async function addAdmin(
  emailInput: string,
  password: string,
): Promise<"ok" | "email" | "password" | "exists"> {
  const email = normalize(emailInput);
  if (!EMAIL.test(email)) return "email";
  if (password.length < MIN_PASSWORD_LENGTH) return "password";

  const collection = await admins();
  if (await collection.findOne({ email })) return "exists";

  await collection.insertOne({
    _id: new ObjectId(),
    email,
    passwordHash: await hashPassword(password),
    createdAt: new Date(),
  });
  return "ok";
}

/** Removes another administrator and ends their sessions. */
export async function removeAdmin(
  current: Admin,
  id: string,
): Promise<"ok" | "self" | "missing"> {
  if (id === current.id) return "self";
  if (!ObjectId.isValid(id)) return "missing";

  const _id = new ObjectId(id);
  const result = await (await admins()).deleteOne({ _id });
  if (result.deletedCount === 0) return "missing";

  await (await sessions()).deleteMany({ adminId: _id });
  return "ok";
}

/** Changes the signed-in administrator's password and ends their other sessions. */
export async function changePassword(
  cookies: AstroCookies,
  current: Admin,
  oldPassword: string,
  newPassword: string,
): Promise<"ok" | "wrong" | "password"> {
  if (newPassword.length < MIN_PASSWORD_LENGTH) return "password";

  const collection = await admins();
  const _id = new ObjectId(current.id);
  const admin = await collection.findOne({ _id });
  if (!admin || !(await verifyPassword(oldPassword, admin.passwordHash)))
    return "wrong";

  await collection.updateOne(
    { _id },
    { $set: { passwordHash: await hashPassword(newPassword) } },
  );

  const token = cookies.get(COOKIE)?.value;
  await (
    await sessions()
  ).deleteMany({
    adminId: _id,
    _id: { $ne: token ? digest(token) : "" },
  });
  return "ok";
}
