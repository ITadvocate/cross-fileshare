import cors from "cors";
import express from "express";
import { existsSync, readFileSync } from "node:fs";
import fs from "node:fs/promises";
import multer from "multer";
import * as nodeCrypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import SftpClient from "ssh2-sftp-client";

type EnvironmentStage = "local" | "personal" | "team" | "client" | "remote";
type RemoteProtocol = "sftp" | "ftp" | "ftps" | "scp" | "s3";
type EnvironmentType = "local" | RemoteProtocol;
type FileType = "file" | "directory";
type TransferMode = "copy" | "move";
type TransferStatus = "queued" | "running" | "completed" | "failed";
type SecureSessionPermission = "upload" | "download" | "both";
type SecureJoinStatus = "pending" | "approved" | "rejected";

interface EnvironmentConfig {
  id: string;
  name: string;
  stage: EnvironmentStage;
  type: EnvironmentType;
  description: string;
  root?: string;
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  privateKey?: string;
  passphrase?: string;
  connected: boolean;
  readOnly?: boolean;
  persisted?: boolean;
  ownerId?: string;
}

interface StoredConnection {
  ownerId: string;
  id: string;
  name: string;
  stage: EnvironmentStage;
  type: RemoteProtocol;
  description: string;
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  privateKey?: string;
  passphrase?: string;
}

interface UserRecord {
  id: string;
  username: string;
  passwordHash: string;
  salt: string;
  role: "admin" | "user";
  createdAt: string;
}

interface SessionRecord {
  userId: string;
  username: string;
  role: "admin" | "user" | "guest";
  expiresAt: number;
}

interface FileItem {
  name: string;
  path: string;
  type: FileType;
  size: number;
  modifiedAt: string;
  permissions?: string;
}

interface TransferJob {
  id: string;
  ownerId: string;
  mode: TransferMode;
  status: TransferStatus;
  sourceEnvId: string;
  sourceEnvName: string;
  sourcePath: string;
  destinationEnvId: string;
  destinationEnvName: string;
  destinationPath: string;
  fileName: string;
  progress: number;
  message: string;
  startedAt: string;
  completedAt?: string;
}

interface SecureJoinRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  status: SecureJoinStatus;
  createdAt: string;
  decidedAt?: string;
}

interface SecureTransferSession {
  id: string;
  ownerId: string;
  ownerName: string;
  envId: string;
  envName: string;
  path: string;
  permission: SecureSessionPermission;
  codeHash: string;
  expiresAt: number;
  createdAt: string;
  revoked: boolean;
  requests: SecureJoinRequest[];
}

interface SessionChatMessage {
  id: string;
  sessionId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

interface AppConfig {
  server?: {
    host?: string;
    port?: number;
  };
  storage?: {
    dataDir?: string;
    mountedLocalPath?: string;
    mountedLocalName?: string;
    maxTransferBytes?: number;
  };
  security?: {
    cookieSecure?: boolean;
    secretKey?: string;
    bootstrapAdmin?: {
      username?: string;
      password?: string;
    };
  };
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, "..");
const appConfigPath = path.join(workspaceRoot, "app.config.json");

function readAppConfig(): AppConfig {
  if (!existsSync(appConfigPath)) return {};
  try {
    return JSON.parse(readFileSync(appConfigPath, "utf8")) as AppConfig;
  } catch (error) {
    throw new Error(`Unable to read app.config.json: ${error instanceof Error ? error.message : "Invalid config"}`);
  }
}

function resolveConfigPath(value: string | undefined, fallback: string) {
  const candidate = value || fallback;
  return path.isAbsolute(candidate) ? candidate : path.join(workspaceRoot, candidate);
}

const appConfig = readAppConfig();
const dataRoot = resolveConfigPath(process.env.BRIDGESFTP_DATA_DIR || appConfig.storage?.dataDir, "app-data");
const localFilesRoot = path.join(dataRoot, "workspace-files");
const sharedFilesRoot = path.join(dataRoot, "shared-files");
const guestFilesRoot = path.join(dataRoot, "guest-files");
const tempRoot = path.join(dataRoot, ".tmp-transfers");
const distRoot = path.join(workspaceRoot, "dist");
const connectionStorePath = path.join(dataRoot, "connections.json");
const userStorePath = path.join(dataRoot, "users.json");
const secureSessionStorePath = path.join(dataRoot, "secure-sessions.json");
const chatStorePath = path.join(dataRoot, "session-chat.json");
const secretPath = path.join(dataRoot, ".secret-key");
const mountedLocalRoot = process.env.BRIDGESFTP_LOCAL_MOUNT_PATH || appConfig.storage?.mountedLocalPath
  ? resolveConfigPath(process.env.BRIDGESFTP_LOCAL_MOUNT_PATH || appConfig.storage?.mountedLocalPath, "")
  : null;
const maxTransferBytes = Number(
  process.env.BRIDGESFTP_MAX_TRANSFER_BYTES || appConfig.storage?.maxTransferBytes || 2 * 1024 * 1024 * 1024
);

let credentialSecret: string | null = null;
const sessions = new Map<string, SessionRecord>();

const environments = new Map<string, EnvironmentConfig>([
  [
    "workspace-files",
    {
      id: "workspace-files",
      name: "Workspace Files",
      stage: "local",
      type: "local",
      description: "Server workspace storage",
      root: localFilesRoot,
      connected: true
    }
  ],
  [
    "shared-files",
    {
      id: "shared-files",
      name: "Shared Files",
      stage: "team",
      type: "local",
      description: "Shared server storage",
      root: sharedFilesRoot,
      connected: true
    }
  ]
]);

if (mountedLocalRoot) {
  environments.set("mounted-local", {
    id: "mounted-local",
    name: process.env.BRIDGESFTP_LOCAL_MOUNT_NAME || appConfig.storage?.mountedLocalName || "Mounted Local Files",
    stage: "local",
    type: "local",
    description: mountedLocalRoot,
    root: mountedLocalRoot,
    connected: true
  });
}

const jobs: TransferJob[] = [];
const secureTransferSessions = new Map<string, SecureTransferSession>();
let sessionChatMessages: SessionChatMessage[] = [];

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const upload = multer({
  storage: multer.diskStorage({
    destination: (_request, _file, callback) => {
      fs.mkdir(tempRoot, { recursive: true })
        .then(() => callback(null, tempRoot))
        .catch((error) => callback(error, tempRoot));
    },
    filename: (_request, file, callback) => {
      callback(null, `${crypto.randomUUID()}-${path.basename(file.originalname)}`);
    }
  }),
  limits: {
    fileSize: maxTransferBytes
  }
});

function publicEnvironment(env: EnvironmentConfig) {
  const { password, privateKey, passphrase, root, persisted, ownerId, ...safe } = env;
  return safe;
}

function parseCookies(header?: string) {
  const cookies = new Map<string, string>();
  for (const part of (header || "").split(";")) {
    const [rawName, ...rawValue] = part.trim().split("=");
    if (!rawName || rawValue.length === 0) continue;
    cookies.set(rawName, decodeURIComponent(rawValue.join("=")));
  }
  return cookies;
}

function sessionCookie(token: string, expiresAt: number) {
  const cookieSecure = process.env.BRIDGESFTP_COOKIE_SECURE
    ? process.env.BRIDGESFTP_COOKIE_SECURE === "true"
    : Boolean(appConfig.security?.cookieSecure);
  const secure = cookieSecure ? "; Secure" : "";
  return `bridgesftp_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Expires=${new Date(expiresAt).toUTCString()}${secure}`;
}

function expiredSessionCookie() {
  return "bridgesftp_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0";
}

function guestEnvironment(userId: string, username: string): EnvironmentConfig {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return {
    id: `guest-files:${safeId}`,
    name: "My Files",
    stage: "personal",
    type: "local",
    description: `${username}'s upload area`,
    root: path.join(guestFilesRoot, safeId),
    connected: true,
    ownerId: userId
  };
}

async function readUsers(): Promise<UserRecord[]> {
  try {
    return JSON.parse(await fs.readFile(userStorePath, "utf8")) as UserRecord[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeUsers(users: UserRecord[]) {
  await fs.mkdir(dataRoot, { recursive: true });
  await fs.writeFile(userStorePath, JSON.stringify(users, null, 2), { mode: 0o600 });
}

function hashPassword(password: string, salt = nodeCrypto.randomBytes(16).toString("hex")) {
  const passwordHash = nodeCrypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, passwordHash };
}

function verifyPassword(password: string, user: UserRecord) {
  const expected = Buffer.from(user.passwordHash, "hex");
  const actual = Buffer.from(hashPassword(password, user.salt).passwordHash, "hex");
  return expected.length === actual.length && nodeCrypto.timingSafeEqual(expected, actual);
}

async function ensureBootstrapUser() {
  const users = await readUsers();
  if (users.length > 0) return;
  const username = process.env.BRIDGESFTP_ADMIN_USER || appConfig.security?.bootstrapAdmin?.username;
  const password = process.env.BRIDGESFTP_ADMIN_PASSWORD || appConfig.security?.bootstrapAdmin?.password;
  if (!username || !password) return;

  const { salt, passwordHash } = hashPassword(password);
  users.push({
    id: crypto.randomUUID(),
    username,
    salt,
    passwordHash,
    role: "admin",
    createdAt: new Date().toISOString()
  });
  await writeUsers(users);
}

async function setupRequired() {
  return (await readUsers()).length === 0;
}

function currentSession(request: express.Request) {
  const token = parseCookies(request.headers.cookie).get("bridgesftp_session");
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function requireSession(request: express.Request, response: express.Response, next: express.NextFunction) {
  const session = currentSession(request);
  if (!session) {
    response.status(401).json({ error: "Login required" });
    return;
  }
  response.locals.session = session;
  next();
}

function responseSession(response: express.Response): SessionRecord {
  const session = response.locals.session as SessionRecord | undefined;
  if (!session) throw new Error("Login required");
  return session;
}

function requireAdmin(response: express.Response) {
  const session = responseSession(response);
  if (session.role !== "admin") {
    throw new Error("Admin access required");
  }
  return session;
}

function remoteProtocols() {
  return ["sftp", "ftp", "ftps", "scp", "s3"] as const;
}

function parseRemoteProtocol(value: unknown): RemoteProtocol {
  const protocol = String(value || "sftp").toLowerCase();
  if (!remoteProtocols().includes(protocol as RemoteProtocol)) {
    throw new Error("Unsupported protocol");
  }
  return protocol as RemoteProtocol;
}

function assertSftpReady(env: EnvironmentConfig) {
  if (env.type !== "sftp") {
    throw new Error(`${env.type.toUpperCase()} connector is planned next. SFTP is enabled now.`);
  }
}

async function getCredentialSecret() {
  if (credentialSecret) return credentialSecret;
  const configuredSecret = process.env.BRIDGESFTP_SECRET_KEY || appConfig.security?.secretKey;
  if (configuredSecret) {
    credentialSecret = configuredSecret;
    return credentialSecret;
  }

  await fs.mkdir(dataRoot, { recursive: true });
  try {
    credentialSecret = await fs.readFile(secretPath, "utf8");
  } catch {
    credentialSecret = nodeCrypto.randomBytes(32).toString("hex");
    await fs.writeFile(secretPath, credentialSecret, { mode: 0o600 });
  }
  return credentialSecret.trim();
}

async function credentialKey() {
  return nodeCrypto.createHash("sha256").update(await getCredentialSecret()).digest();
}

async function hashShareCode(code: string) {
  return nodeCrypto.createHash("sha256").update(`${await getCredentialSecret()}:${code.replace(/\D/g, "")}`).digest("hex");
}

function generateShareCode() {
  const value = String(nodeCrypto.randomInt(0, 1_000_000)).padStart(6, "0");
  return `${value.slice(0, 3)}-${value.slice(3)}`;
}

function parsePermission(value: unknown): SecureSessionPermission {
  if (value === "download" || value === "both") return value;
  return "upload";
}

function secureSessionActive(session: SecureTransferSession) {
  return !session.revoked && session.expiresAt > Date.now();
}

function publicSecureSession(session: SecureTransferSession, userId: string, code?: string) {
  const isOwner = session.ownerId === userId;
  const request = session.requests.find((item) => item.requesterId === userId);
  const publicRequests = session.requests.map(({ requesterId, ...safe }) => safe);
  return {
    id: session.id,
    role: isOwner ? "owner" : "guest",
    ownerName: session.ownerName,
    envName: session.envName,
    path: session.path,
    permission: session.permission,
    expiresAt: new Date(session.expiresAt).toISOString(),
    createdAt: session.createdAt,
    revoked: session.revoked,
    active: secureSessionActive(session),
    code,
    requestStatus: isOwner ? undefined : request?.status,
    requests: isOwner ? publicRequests : undefined
  };
}

function publicChatMessage(message: SessionChatMessage, userId: string) {
  return {
    id: message.id,
    sessionId: message.sessionId,
    senderName: message.senderName,
    text: message.text,
    createdAt: message.createdAt,
    mine: message.senderId === userId
  };
}

function approvedSecureRequest(session: SecureTransferSession, userId: string) {
  return session.requests.find((request) => request.requesterId === userId && request.status === "approved");
}

function assertSecureSessionAccess(session: SecureTransferSession, userId: string) {
  if (!secureSessionActive(session)) throw new Error("Transfer code has expired or was revoked");
  if (session.ownerId === userId) return;
  if (!approvedSecureRequest(session, userId)) throw new Error("Transfer session is not approved");
}

function assertWithinSharedPath(sharedPath: string, requestedPath: string) {
  const base = normalizeRemotePath(sharedPath);
  const candidate = normalizeRemotePath(requestedPath);
  if (candidate !== base && !candidate.startsWith(`${base.replace(/\/+$/, "")}/`)) {
    throw new Error("Path is outside the approved transfer folder");
  }
  return candidate;
}

async function encryptValue(value?: string) {
  if (!value) return undefined;
  const iv = nodeCrypto.randomBytes(12);
  const cipher = nodeCrypto.createCipheriv("aes-256-gcm", await credentialKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

async function decryptValue(value?: string) {
  if (!value) return undefined;
  const [ivText, tagText, encryptedText] = value.split(".");
  if (!ivText || !tagText || !encryptedText) return undefined;
  const decipher = nodeCrypto.createDecipheriv("aes-256-gcm", await credentialKey(), Buffer.from(ivText, "base64"));
  decipher.setAuthTag(Buffer.from(tagText, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(encryptedText, "base64")), decipher.final()]).toString("utf8");
}

async function saveStoredConnections() {
  await fs.mkdir(dataRoot, { recursive: true });
  const stored: StoredConnection[] = [];

  for (const env of environments.values()) {
    if (!env.persisted || env.type === "local") continue;
    stored.push({
      ownerId: env.ownerId || "",
      id: env.id,
      name: env.name,
      stage: env.stage,
      type: env.type,
      description: env.description,
      host: env.host,
      port: env.port,
      username: env.username,
      password: await encryptValue(env.password),
      privateKey: await encryptValue(env.privateKey),
      passphrase: await encryptValue(env.passphrase)
    });
  }

  await fs.writeFile(connectionStorePath, JSON.stringify(stored, null, 2));
}

async function loadStoredConnections() {
  try {
    const stored = JSON.parse(await fs.readFile(connectionStorePath, "utf8")) as StoredConnection[];
    for (const item of stored) {
      if (!item.ownerId) continue;
      environments.set(item.id, {
        id: item.id,
        name: item.name,
        stage: item.stage,
        type: item.type,
        description: item.description,
        host: item.host,
        port: item.port,
        username: item.username,
        password: await decryptValue(item.password),
        privateKey: await decryptValue(item.privateKey),
        passphrase: await decryptValue(item.passphrase),
        connected: true,
        persisted: true,
        ownerId: item.ownerId
      });
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("Failed to load stored connections", error);
    }
  }
}

async function saveStoredSecureSessions() {
  await fs.mkdir(dataRoot, { recursive: true });
  const now = Date.now();
  const stored = [...secureTransferSessions.values()]
    .filter((session) => !session.revoked && session.expiresAt > now)
    .map((session) => ({
      id: session.id,
      ownerId: session.ownerId,
      ownerName: session.ownerName,
      envId: session.envId,
      envName: session.envName,
      path: session.path,
      permission: session.permission,
      codeHash: session.codeHash,
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
      revoked: session.revoked,
      requests: session.requests
    }));

  await fs.writeFile(secureSessionStorePath, JSON.stringify(stored, null, 2), { mode: 0o600 });
}

async function loadStoredSecureSessions() {
  try {
    const stored = JSON.parse(await fs.readFile(secureSessionStorePath, "utf8")) as SecureTransferSession[];
    const now = Date.now();
    for (const session of stored) {
      if (!session.id || !session.codeHash || session.expiresAt <= now) continue;
      secureTransferSessions.set(session.id, {
        ...session,
        requests: Array.isArray(session.requests) ? session.requests : []
      });
    }
    await saveStoredSecureSessions();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("Failed to load stored secure sessions", error);
    }
  }
}

async function saveStoredSessionChat() {
  await fs.mkdir(dataRoot, { recursive: true });
  const activeIds = new Set(
    [...secureTransferSessions.values()].filter((session) => secureSessionActive(session)).map((session) => session.id)
  );
  const trimmed = sessionChatMessages
    .filter((message) => activeIds.has(message.sessionId))
    .slice(-1000);
  sessionChatMessages = trimmed;
  await fs.writeFile(chatStorePath, JSON.stringify(trimmed, null, 2), { mode: 0o600 });
}

async function loadStoredSessionChat() {
  try {
    const stored = JSON.parse(await fs.readFile(chatStorePath, "utf8")) as SessionChatMessage[];
    sessionChatMessages = Array.isArray(stored)
      ? stored.filter((message) => message.id && message.sessionId && message.senderId && message.text)
      : [];
    await saveStoredSessionChat();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("Failed to load session chat", error);
    }
  }
}

function getEnvironment(id: string, ownerId: string) {
  if (id.startsWith("guest-files:") && ownerId.startsWith("guest:")) {
    const expected = `guest-files:${ownerId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    if (id !== expected) throw new Error(`Unknown environment: ${id}`);
    const session = [...sessions.values()].find((item) => item.userId === ownerId);
    return guestEnvironment(ownerId, session?.username || "Guest");
  }
  const env = environments.get(id);
  if (!env) {
    throw new Error(`Unknown environment: ${id}`);
  }
  if (env.persisted && env.ownerId !== ownerId) {
    throw new Error(`Unknown environment: ${id}`);
  }
  return env;
}

function normalizeRemotePath(input = "/") {
  const withSlash = input.startsWith("/") ? input : `/${input}`;
  return path.posix.normalize(withSlash);
}

function isSameTransferTarget(sourceEnv: EnvironmentConfig, sourcePath: string, destinationEnv: EnvironmentConfig, destinationPath: string) {
  if (sourceEnv.id === destinationEnv.id && sourcePath === destinationPath) return true;
  if (sourceEnv.type === "local" && destinationEnv.type === "local" && sourceEnv.root && destinationEnv.root) {
    return path.resolve(sourceEnv.root, `.${sourcePath}`) === path.resolve(destinationEnv.root, `.${destinationPath}`);
  }
  return false;
}

function assertSafeName(name: string) {
  if (!name || name.includes("/") || name.includes("\\") || name === "." || name === "..") {
    throw new Error("Invalid folder name");
  }
}

function resolveLocalPath(env: EnvironmentConfig, remotePath: string) {
  if (!env.root) throw new Error("Local environment root is missing");
  const normalized = normalizeRemotePath(remotePath);
  const fullPath = path.resolve(env.root, `.${normalized}`);
  const root = path.resolve(env.root);
  if (fullPath !== root && !fullPath.startsWith(`${root}${path.sep}`)) {
    throw new Error("Path escapes environment root");
  }
  return fullPath;
}

function parentPath(remotePath: string) {
  const normalized = normalizeRemotePath(remotePath);
  if (normalized === "/") return null;
  const parent = path.posix.dirname(normalized);
  return parent === "." ? "/" : parent;
}

function fileName(remotePath: string) {
  const normalized = normalizeRemotePath(remotePath);
  return path.posix.basename(normalized);
}

async function ensureSeedData() {
  await fs.mkdir(tempRoot, { recursive: true });

  const seedFiles: Array<[string, string]> = [
    ["workspace-files/inbox/readme.txt", "Use this folder for incoming files.\n"],
    ["workspace-files/outgoing/readme.txt", "Use this folder for outgoing files.\n"],
    ["shared-files/documents/readme.txt", "Shared transfer workspace.\n"]
  ];

  await Promise.all(
    [...environments.values()]
      .filter((env) => env.type === "local" && env.root)
      .map((env) => fs.mkdir(env.root!, { recursive: true }))
  );

  for (const [relativePath, content] of seedFiles) {
    const target = path.join(dataRoot, relativePath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    try {
      await fs.access(target);
    } catch {
      await fs.writeFile(target, content);
    }
  }
}

async function listLocal(env: EnvironmentConfig, remotePath: string): Promise<FileItem[]> {
  const fullPath = resolveLocalPath(env, remotePath);
  const entries = await fs.readdir(fullPath, { withFileTypes: true });
  const items = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(fullPath, entry.name);
      const stat = await fs.stat(entryPath);
      return {
        name: entry.name,
        path: normalizeRemotePath(path.posix.join(remotePath, entry.name)),
        type: entry.isDirectory() ? "directory" : "file",
        size: entry.isDirectory() ? 0 : stat.size,
        modifiedAt: stat.mtime.toISOString()
      } satisfies FileItem;
    })
  );

  return items.sort((a, b) => {
    if (a.type !== b.type) return a.type === "directory" ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}

async function withSftp<T>(env: EnvironmentConfig, callback: (client: SftpClient) => Promise<T>) {
  assertSftpReady(env);
  if (!env.host || !env.username) {
    throw new Error("SFTP host and username are required");
  }

  const client = new SftpClient();
  await client.connect({
    host: env.host,
    port: env.port ?? 22,
    username: env.username,
    password: env.password,
    privateKey: env.privateKey,
    passphrase: env.passphrase
  });

  try {
    return await callback(client);
  } finally {
    await client.end();
  }
}

async function listSftp(env: EnvironmentConfig, remotePath: string): Promise<FileItem[]> {
  return withSftp(env, async (client) => {
    const items = await client.list(normalizeRemotePath(remotePath));
    return items
      .map((item) => {
        const itemType: FileType = item.type === "d" ? "directory" : "file";
        return {
          name: item.name,
          path: normalizeRemotePath(path.posix.join(remotePath, item.name)),
          type: itemType,
          size: itemType === "directory" ? 0 : item.size,
          modifiedAt: new Date(item.modifyTime).toISOString(),
          permissions: item.rights ? `${item.rights.user}${item.rights.group}${item.rights.other}` : undefined
        };
      })
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === "directory" ? -1 : 1;
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      });
  });
}

async function listFiles(env: EnvironmentConfig, remotePath: string) {
  if (env.type === "local") return listLocal(env, remotePath);
  assertSftpReady(env);
  return listSftp(env, remotePath);
}

async function createFolder(env: EnvironmentConfig, remotePath: string, name: string) {
  assertSafeName(name);
  const targetPath = normalizeRemotePath(path.posix.join(remotePath, name));
  if (env.type === "local") {
    await fs.mkdir(resolveLocalPath(env, targetPath), { recursive: false });
    return;
  }

  assertSftpReady(env);
  await withSftp(env, (client) => client.mkdir(targetPath, false));
}

async function removeItem(env: EnvironmentConfig, remotePath: string) {
  if (env.readOnly) throw new Error("This environment is read-only");
  if (remotePath === "/") throw new Error("Cannot delete environment root");

  if (env.type === "local") {
    await fs.rm(resolveLocalPath(env, remotePath), { recursive: true, force: false });
    return;
  }

  assertSftpReady(env);
  await withSftp(env, async (client) => {
    const stat = await client.stat(remotePath);
    if (stat.isDirectory) {
      await client.rmdir(remotePath, true);
    } else {
      await client.delete(remotePath);
    }
  });
}

async function copyLocalToLocal(sourceEnv: EnvironmentConfig, sourcePath: string, destinationEnv: EnvironmentConfig, destinationPath: string) {
  const sourceFullPath = resolveLocalPath(sourceEnv, sourcePath);
  const destinationFullPath = resolveLocalPath(destinationEnv, destinationPath);
  await fs.mkdir(path.dirname(destinationFullPath), { recursive: true });
  await fs.cp(sourceFullPath, destinationFullPath, { recursive: true, force: true });
}

async function downloadSftpToLocal(sourceEnv: EnvironmentConfig, sourcePath: string, destinationEnv: EnvironmentConfig, destinationPath: string) {
  const destinationFullPath = resolveLocalPath(destinationEnv, destinationPath);
  await fs.mkdir(path.dirname(destinationFullPath), { recursive: true });
  await withSftp(sourceEnv, async (client) => {
    await client.fastGet(sourcePath, destinationFullPath);
  });
}

async function uploadLocalToSftp(sourceEnv: EnvironmentConfig, sourcePath: string, destinationEnv: EnvironmentConfig, destinationPath: string) {
  const sourceFullPath = resolveLocalPath(sourceEnv, sourcePath);
  await withSftp(destinationEnv, async (client) => {
    await client.put(sourceFullPath, destinationPath);
  });
}

async function uploadBrowserFile(env: EnvironmentConfig, tempFilePath: string, originalName: string, destinationDirectory: string) {
  const cleanName = path.basename(originalName);
  assertSafeName(cleanName);
  const destinationPath = normalizeRemotePath(path.posix.join(destinationDirectory, cleanName));

  if (env.readOnly) throw new Error("Destination environment is read-only");

  if (env.type === "local") {
    const targetPath = resolveLocalPath(env, destinationPath);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.copyFile(tempFilePath, targetPath);
    return destinationPath;
  }

  assertSftpReady(env);
  await withSftp(env, async (client) => {
    await client.put(tempFilePath, destinationPath);
  });
  return destinationPath;
}

async function assertDownloadAllowed(env: EnvironmentConfig, remotePath: string) {
  if (env.type === "local") {
    const stat = await fs.stat(resolveLocalPath(env, remotePath));
    if (stat.isDirectory()) throw new Error("Browser download currently supports files only");
    if (stat.size > maxTransferBytes) throw new Error("File exceeds the 2 GB transfer limit");
    return stat.size;
  }

  return withSftp(env, async (client) => {
    const stat = await client.stat(remotePath);
    if (stat.isDirectory) throw new Error("Browser download currently supports files only");
    if (stat.size > maxTransferBytes) throw new Error("File exceeds the 2 GB transfer limit");
    return stat.size;
  });
}

async function copySftpToSftp(sourceEnv: EnvironmentConfig, sourcePath: string, destinationEnv: EnvironmentConfig, destinationPath: string) {
  assertSftpReady(sourceEnv);
  assertSftpReady(destinationEnv);
  const tempPath = path.join(tempRoot, `${crypto.randomUUID()}-${fileName(sourcePath)}`);
  try {
    await withSftp(sourceEnv, async (client) => {
      await client.fastGet(sourcePath, tempPath);
    });
    await withSftp(destinationEnv, async (client) => {
      await client.put(tempPath, destinationPath);
    });
  } finally {
    await fs.rm(tempPath, { force: true });
  }
}

async function copyItem(sourceEnv: EnvironmentConfig, sourcePath: string, destinationEnv: EnvironmentConfig, destinationPath: string) {
  if (destinationEnv.readOnly) throw new Error("Destination environment is read-only");

  if (sourceEnv.type === "local" && destinationEnv.type === "local") {
    await copyLocalToLocal(sourceEnv, sourcePath, destinationEnv, destinationPath);
    return;
  }

  if (sourceEnv.type === "sftp" && destinationEnv.type === "local") {
    await downloadSftpToLocal(sourceEnv, sourcePath, destinationEnv, destinationPath);
    return;
  }

  if (sourceEnv.type === "local" && destinationEnv.type === "sftp") {
    await uploadLocalToSftp(sourceEnv, sourcePath, destinationEnv, destinationPath);
    return;
  }

  await copySftpToSftp(sourceEnv, sourcePath, destinationEnv, destinationPath);
}

async function runTransfer(job: TransferJob) {
  const sourceEnv = getEnvironment(job.sourceEnvId, job.ownerId);
  const destinationEnv = getEnvironment(job.destinationEnvId, job.ownerId);
  job.status = "running";
  job.progress = 12;
  job.message = "Preparing transfer";

  try {
    await new Promise((resolve) => setTimeout(resolve, 350));
    job.progress = 40;
    job.message = "Copying files";
    await copyItem(sourceEnv, job.sourcePath, destinationEnv, job.destinationPath);
    job.progress = 85;
    if (job.mode === "move") {
      job.message = "Removing source";
      await removeItem(sourceEnv, job.sourcePath);
    }
    job.progress = 100;
    job.status = "completed";
    job.message = "Completed";
    job.completedAt = new Date().toISOString();
  } catch (error) {
    job.status = "failed";
    job.progress = 100;
    job.message = error instanceof Error ? error.message : "Transfer failed";
    job.completedAt = new Date().toISOString();
  }
}

function publicJob(job: TransferJob) {
  const { ownerId, ...safe } = job;
  return safe;
}

app.get("/api/auth/status", async (request, response) => {
  const session = currentSession(request);
  response.json({
    authenticated: Boolean(session),
    setupRequired: await setupRequired(),
    user: session ? { username: session.username, role: session.role } : null
  });
});

app.post("/api/auth/setup", async (request, response) => {
  try {
    if (!(await setupRequired())) {
      throw new Error("Setup has already been completed");
    }
    const { username, password } = request.body as { username?: string; password?: string };
    if (!username || !password || password.length < 8) {
      throw new Error("Username and an 8+ character password are required");
    }
    const { salt, passwordHash } = hashPassword(password);
    const user: UserRecord = {
      id: crypto.randomUUID(),
      username,
      salt,
      passwordHash,
      role: "admin",
      createdAt: new Date().toISOString()
    };
    await writeUsers([user]);
    const expiresAt = Date.now() + 1000 * 60 * 60 * 12;
    const token = crypto.randomUUID();
    sessions.set(token, { userId: user.id, username: user.username, role: user.role, expiresAt });
    response.setHeader("Set-Cookie", sessionCookie(token, expiresAt));
    response.status(201).json({ username: user.username, role: user.role });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to complete setup" });
  }
});

app.post("/api/auth/login", async (request, response) => {
  try {
    const { username, password } = request.body as { username?: string; password?: string };
    const user = (await readUsers()).find((candidate) => candidate.username === username);
    if (!user || !password || !verifyPassword(password, user)) {
      throw new Error("Invalid username or password");
    }
    const expiresAt = Date.now() + 1000 * 60 * 60 * 12;
    const token = crypto.randomUUID();
    sessions.set(token, { userId: user.id, username: user.username, role: user.role, expiresAt });
    response.setHeader("Set-Cookie", sessionCookie(token, expiresAt));
    response.json({ username: user.username, role: user.role });
  } catch (error) {
    response.status(401).json({ error: error instanceof Error ? error.message : "Login failed" });
  }
});

app.post("/api/auth/guest-code", async (request, response) => {
  try {
    const { name, code } = request.body as { name?: string; code?: string };
    const requesterName = String(name || "").trim().slice(0, 48);
    if (!requesterName) throw new Error("Your name is required");
    if (!code) throw new Error("Transfer code is required");

    const codeHash = await hashShareCode(code);
    const secureSession = [...secureTransferSessions.values()].find(
      (item) => secureSessionActive(item) && item.codeHash === codeHash
    );
    if (!secureSession) throw new Error("Transfer code is invalid or expired");

    const userId = `guest:${crypto.randomUUID()}`;
    const expiresAt = Math.min(secureSession.expiresAt, Date.now() + 1000 * 60 * 60 * 12);
    const token = crypto.randomUUID();
    sessions.set(token, { userId, username: requesterName, role: "guest", expiresAt });

    secureSession.requests.push({
      id: crypto.randomUUID(),
      requesterId: userId,
      requesterName,
      status: "pending",
      createdAt: new Date().toISOString()
    });

    await fs.mkdir(guestEnvironment(userId, requesterName).root!, { recursive: true });
    await saveStoredSecureSessions();
    response.setHeader("Set-Cookie", sessionCookie(token, expiresAt));
    response.status(202).json({ username: requesterName, role: "guest" });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to join with code" });
  }
});

app.post("/api/auth/start-session", async (request, response) => {
  try {
    const { name, intent } = request.body as { name?: string; intent?: "send" | "receive" };
    const ownerName = String(name || "").trim().slice(0, 48);
    if (!ownerName) throw new Error("Your name is required");
    if (intent !== "send" && intent !== "receive") throw new Error("Choose send or receive");

    const userId = `guest:${crypto.randomUUID()}`;
    const expiresAt = Date.now() + 30 * 60 * 1000;
    const token = crypto.randomUUID();
    sessions.set(token, { userId, username: ownerName, role: "guest", expiresAt });

    const safeFolder = `${intent}-${Date.now()}-${userId.slice(-8)}`;
    const sharedFolder = normalizeRemotePath(path.posix.join("/code-shares", safeFolder));
    await fs.mkdir(resolveLocalPath(environments.get("shared-files")!, sharedFolder), { recursive: true });
    await fs.mkdir(guestEnvironment(userId, ownerName).root!, { recursive: true });

    let code = generateShareCode();
    let codeHash = await hashShareCode(code);
    while ([...secureTransferSessions.values()].some((item) => secureSessionActive(item) && item.codeHash === codeHash)) {
      code = generateShareCode();
      codeHash = await hashShareCode(code);
    }

    const secureSession: SecureTransferSession = {
      id: crypto.randomUUID(),
      ownerId: userId,
      ownerName,
      envId: "shared-files",
      envName: "Shared Files",
      path: sharedFolder,
      permission: "both",
      codeHash,
      expiresAt,
      createdAt: new Date().toISOString(),
      revoked: false,
      requests: []
    };
    secureTransferSessions.set(secureSession.id, secureSession);
    await saveStoredSecureSessions();

    response.setHeader("Set-Cookie", sessionCookie(token, expiresAt));
    response.status(201).json({
      username: ownerName,
      role: "guest",
      session: publicSecureSession(secureSession, userId, code)
    });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to start session" });
  }
});

app.post("/api/auth/logout", (request, response) => {
  const token = parseCookies(request.headers.cookie).get("bridgesftp_session");
  if (token) sessions.delete(token);
  response.setHeader("Set-Cookie", expiredSessionCookie());
  response.json({ ok: true });
});

app.use("/api", requireSession);

app.get("/api/users", async (_request, response) => {
  try {
    requireAdmin(response);
    response.json(
      (await readUsers()).map((user) => ({
        id: user.id,
        username: user.username,
        role: user.role,
        createdAt: user.createdAt
      }))
    );
  } catch (error) {
    response.status(403).json({ error: error instanceof Error ? error.message : "Unable to list users" });
  }
});

app.post("/api/users", async (request, response) => {
  try {
    requireAdmin(response);
    const { username, password, role } = request.body as {
      username?: string;
      password?: string;
      role?: "admin" | "user";
    };
    if (!username || !password || password.length < 8) {
      throw new Error("Username and an 8+ character password are required");
    }
    const users = await readUsers();
    if (users.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
      throw new Error("Username already exists");
    }
    const { salt, passwordHash } = hashPassword(password);
    const user: UserRecord = {
      id: crypto.randomUUID(),
      username,
      salt,
      passwordHash,
      role: role === "admin" ? "admin" : "user",
      createdAt: new Date().toISOString()
    };
    users.push(user);
    await writeUsers(users);
    response.status(201).json({
      id: user.id,
      username: user.username,
      role: user.role,
      createdAt: user.createdAt
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create user";
    response.status(message === "Admin access required" ? 403 : 400).json({ error: message });
  }
});

app.get("/api/environments", (_request, response) => {
  const session = responseSession(response);
  if (session.role === "guest") {
    response.json([publicEnvironment(guestEnvironment(session.userId, session.username))]);
    return;
  }
  response.json(
    [...environments.values()]
      .filter((env) => !env.persisted || env.ownerId === session.userId)
      .map(publicEnvironment)
  );
});

app.get("/api/files", async (request, response) => {
  try {
    const session = responseSession(response);
    const envId = String(request.query.envId || "");
    const remotePath = normalizeRemotePath(String(request.query.path || "/"));
    const env = getEnvironment(envId, session.userId);
    const items = await listFiles(env, remotePath);
    response.json({
      environment: publicEnvironment(env),
      path: remotePath,
      parentPath: parentPath(remotePath),
      items
    });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to list files" });
  }
});

app.post("/api/files/folder", async (request, response) => {
  try {
    const session = responseSession(response);
    const { envId, path: remotePath, name } = request.body as { envId: string; path: string; name: string };
    const env = getEnvironment(envId, session.userId);
    await createFolder(env, normalizeRemotePath(remotePath), name);
    response.status(201).json({ ok: true });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to create folder" });
  }
});

app.delete("/api/files", async (request, response) => {
  try {
    const session = responseSession(response);
    const { envId, path: remotePath } = request.body as { envId: string; path: string };
    const env = getEnvironment(envId, session.userId);
    await removeItem(env, normalizeRemotePath(remotePath));
    response.json({ ok: true });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to delete item" });
  }
});

app.post("/api/transfer", async (request, response) => {
  try {
    const session = responseSession(response);
    const body = request.body as {
      mode: TransferMode;
      sourceEnvId: string;
      sourcePath: string;
      destinationEnvId: string;
      destinationPath: string;
    };

    if (body.mode !== "copy" && body.mode !== "move") {
      throw new Error("Transfer mode must be copy or move");
    }

    const sourceEnv = getEnvironment(body.sourceEnvId, session.userId);
    const destinationEnv = getEnvironment(body.destinationEnvId, session.userId);
    const sourcePath = normalizeRemotePath(body.sourcePath);
    const destinationPath = normalizeRemotePath(body.destinationPath);
    if (isSameTransferTarget(sourceEnv, sourcePath, destinationEnv, destinationPath)) {
      throw new Error("Source and destination are the same. Choose a different folder.");
    }

    const job: TransferJob = {
      id: crypto.randomUUID(),
      ownerId: session.userId,
      mode: body.mode,
      status: "queued",
      sourceEnvId: sourceEnv.id,
      sourceEnvName: sourceEnv.name,
      sourcePath,
      destinationEnvId: destinationEnv.id,
      destinationEnvName: destinationEnv.name,
      destinationPath,
      fileName: fileName(body.sourcePath),
      progress: 0,
      message: "Queued",
      startedAt: new Date().toISOString()
    };
    jobs.unshift(job);
    runTransfer(job);
    response.status(202).json(publicJob(job));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to create transfer" });
  }
});

app.get("/api/jobs", (_request, response) => {
  const session = responseSession(response);
  response.json(jobs.filter((job) => job.ownerId === session.userId).slice(0, 50).map(publicJob));
});

app.delete("/api/jobs", (request, response) => {
  const session = responseSession(response);
  const scopeRaw = typeof request.query.scope === "string" ? request.query.scope : "completed";
  const scope = scopeRaw === "all" ? "all" : "completed";

  const remaining: TransferJob[] = [];
  let removed = 0;
  for (const job of jobs) {
    if (job.ownerId !== session.userId) {
      remaining.push(job);
      continue;
    }
    const isFinished = job.status === "completed" || job.status === "failed";
    const isRunning = job.status === "running";
    let drop = false;
    if (scope === "completed") {
      drop = isFinished;
    } else {
      drop = !isRunning;
    }
    if (drop) {
      removed += 1;
    } else {
      remaining.push(job);
    }
  }
  jobs.splice(0, jobs.length, ...remaining);
  response.json({ ok: true, removed, scope });
});

app.get("/api/secure-sessions", (_request, response) => {
  const session = responseSession(response);
  response.json(
    [...secureTransferSessions.values()]
      .filter(
        (item) =>
          item.ownerId === session.userId ||
          item.requests.some((request) => request.requesterId === session.userId)
      )
      .sort((a, b) => b.expiresAt - a.expiresAt)
      .map((item) => publicSecureSession(item, session.userId))
  );
});

app.post("/api/secure-sessions", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const body = request.body as {
      envId?: string;
      path?: string;
      permission?: SecureSessionPermission;
      expiresMinutes?: number;
    };
    const env = getEnvironment(String(body.envId || ""), authSession.userId);
    const sharedPath = normalizeRemotePath(body.path || "/");
    await listFiles(env, sharedPath);

    let code = generateShareCode();
    let codeHash = await hashShareCode(code);
    while ([...secureTransferSessions.values()].some((item) => secureSessionActive(item) && item.codeHash === codeHash)) {
      code = generateShareCode();
      codeHash = await hashShareCode(code);
    }

    const expiresMinutes = Math.min(Math.max(Number(body.expiresMinutes || 30), 1), 60);
    const secureSession: SecureTransferSession = {
      id: crypto.randomUUID(),
      ownerId: authSession.userId,
      ownerName: authSession.username,
      envId: env.id,
      envName: env.name,
      path: sharedPath,
      permission: parsePermission(body.permission),
      codeHash,
      expiresAt: Date.now() + expiresMinutes * 60 * 1000,
      createdAt: new Date().toISOString(),
      revoked: false,
      requests: []
    };
    secureTransferSessions.set(secureSession.id, secureSession);
    await saveStoredSecureSessions();
    response.status(201).json(publicSecureSession(secureSession, authSession.userId, code));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to create transfer code" });
  }
});

app.post("/api/secure-sessions/join", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const { code } = request.body as { code?: string };
    if (!code) throw new Error("Transfer code is required");
    const codeHash = await hashShareCode(code);
    const secureSession = [...secureTransferSessions.values()].find(
      (item) => secureSessionActive(item) && item.codeHash === codeHash
    );
    if (!secureSession) throw new Error("Transfer code is invalid or expired");
    if (secureSession.ownerId === authSession.userId) throw new Error("You own this transfer code");

    let joinRequest = secureSession.requests.find((item) => item.requesterId === authSession.userId);
    if (!joinRequest) {
      joinRequest = {
        id: crypto.randomUUID(),
        requesterId: authSession.userId,
        requesterName: authSession.username,
        status: "pending",
        createdAt: new Date().toISOString()
      };
      secureSession.requests.push(joinRequest);
      await saveStoredSecureSessions();
    }
    response.status(202).json(publicSecureSession(secureSession, authSession.userId));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to join transfer code" });
  }
});

app.post("/api/secure-sessions/:id/requests/:requestId/approve", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession || secureSession.ownerId !== authSession.userId) throw new Error("Transfer session not found");
    if (!secureSessionActive(secureSession)) throw new Error("Transfer code has expired or was revoked");
    const joinRequest = secureSession.requests.find((item) => item.id === String(request.params.requestId));
    if (!joinRequest) throw new Error("Join request not found");
    joinRequest.status = "approved";
    joinRequest.decidedAt = new Date().toISOString();
    await saveStoredSecureSessions();
    response.json(publicSecureSession(secureSession, authSession.userId));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to approve request" });
  }
});

app.post("/api/secure-sessions/:id/requests/:requestId/reject", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession || secureSession.ownerId !== authSession.userId) throw new Error("Transfer session not found");
    const joinRequest = secureSession.requests.find((item) => item.id === String(request.params.requestId));
    if (!joinRequest) throw new Error("Join request not found");
    joinRequest.status = "rejected";
    joinRequest.decidedAt = new Date().toISOString();
    await saveStoredSecureSessions();
    response.json(publicSecureSession(secureSession, authSession.userId));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to reject request" });
  }
});

app.post("/api/secure-sessions/:id/revoke", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession || secureSession.ownerId !== authSession.userId) throw new Error("Transfer session not found");
    secureSession.revoked = true;
    await saveStoredSecureSessions();
    response.json(publicSecureSession(secureSession, authSession.userId));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to revoke transfer code" });
  }
});

app.get("/api/secure-sessions/:id/files", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession) throw new Error("Transfer session not found");
    assertSecureSessionAccess(secureSession, authSession.userId);
    if (secureSession.permission === "upload" && secureSession.ownerId !== authSession.userId) {
      throw new Error("Downloads are not allowed for this transfer code");
    }
    const env = getEnvironment(secureSession.envId, secureSession.ownerId);
    const items = await listFiles(env, secureSession.path);
    response.json({
      session: publicSecureSession(secureSession, authSession.userId),
      path: secureSession.path,
      items
    });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to list transfer files" });
  }
});

app.get("/api/secure-sessions/:id/messages", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession) throw new Error("Transfer session not found");
    assertSecureSessionAccess(secureSession, authSession.userId);
    response.json(
      sessionChatMessages
        .filter((message) => message.sessionId === secureSession.id)
        .slice(-200)
        .map((message) => publicChatMessage(message, authSession.userId))
    );
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to load chat" });
  }
});

app.post("/api/secure-sessions/:id/messages", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession) throw new Error("Transfer session not found");
    assertSecureSessionAccess(secureSession, authSession.userId);

    const text = String((request.body as { text?: string }).text || "").trim().slice(0, 1000);
    if (!text) throw new Error("Message is required");

    const message: SessionChatMessage = {
      id: crypto.randomUUID(),
      sessionId: secureSession.id,
      senderId: authSession.userId,
      senderName: authSession.username,
      text,
      createdAt: new Date().toISOString()
    };
    sessionChatMessages.push(message);
    await saveStoredSessionChat();
    response.status(201).json(publicChatMessage(message, authSession.userId));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to send message" });
  }
});

app.post("/api/secure-sessions/:id/upload", upload.single("file"), async (request, response) => {
  const uploadedFile = request.file;
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession) throw new Error("Transfer session not found");
    assertSecureSessionAccess(secureSession, authSession.userId);
    if (secureSession.ownerId !== authSession.userId && secureSession.permission === "download") {
      throw new Error("Uploads are not allowed for this transfer code");
    }
    if (!uploadedFile) throw new Error("No file uploaded");

    const env = getEnvironment(secureSession.envId, secureSession.ownerId);
    const destinationPath = await uploadBrowserFile(env, uploadedFile.path, uploadedFile.originalname, secureSession.path);
    const job: TransferJob = {
      id: crypto.randomUUID(),
      ownerId: authSession.userId,
      mode: "copy",
      status: "completed",
      sourceEnvId: "secure-code",
      sourceEnvName: "Secure Transfer Code",
      sourcePath: uploadedFile.originalname,
      destinationEnvId: env.id,
      destinationEnvName: env.name,
      destinationPath,
      fileName: uploadedFile.originalname,
      progress: 100,
      message: `Uploaded through ${secureSession.ownerName}'s transfer code`,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString()
    };
    jobs.unshift(job);
    response.status(201).json(publicJob(job));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to upload through transfer code" });
  } finally {
    if (uploadedFile) await fs.rm(uploadedFile.path, { force: true });
  }
});

app.post("/api/secure-sessions/:id/copy", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession) throw new Error("Transfer session not found");
    assertSecureSessionAccess(secureSession, authSession.userId);
    if (secureSession.ownerId !== authSession.userId && secureSession.permission === "download") {
      throw new Error("Uploads are not allowed for this transfer code");
    }

    const { sourceEnvId, sourcePath } = request.body as { sourceEnvId?: string; sourcePath?: string };
    if (!sourceEnvId || !sourcePath) throw new Error("Select a file or folder first");
    const sourceEnv = getEnvironment(sourceEnvId, authSession.userId);
    const normalizedSourcePath = normalizeRemotePath(sourcePath);
    const destinationEnv = getEnvironment(secureSession.envId, secureSession.ownerId);
    const destinationPath = normalizeRemotePath(path.posix.join(secureSession.path, fileName(normalizedSourcePath)));

    const job: TransferJob = {
      id: crypto.randomUUID(),
      ownerId: authSession.userId,
      mode: "copy",
      status: "queued",
      sourceEnvId: sourceEnv.id,
      sourceEnvName: sourceEnv.name,
      sourcePath: normalizedSourcePath,
      destinationEnvId: destinationEnv.id,
      destinationEnvName: secureSession.envName,
      destinationPath,
      fileName: fileName(normalizedSourcePath),
      progress: 0,
      message: `Sending to ${secureSession.ownerName}'s session`,
      startedAt: new Date().toISOString()
    };
    jobs.unshift(job);
    runTransfer(job);
    response.status(202).json(publicJob(job));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to send selected file" });
  }
});

app.get("/api/secure-sessions/:id/download", async (request, response) => {
  try {
    const authSession = responseSession(response);
    const secureSession = secureTransferSessions.get(String(request.params.id));
    if (!secureSession) throw new Error("Transfer session not found");
    assertSecureSessionAccess(secureSession, authSession.userId);
    if (secureSession.permission === "upload" && secureSession.ownerId !== authSession.userId) {
      throw new Error("Downloads are not allowed for this transfer code");
    }
    const requestedPath = assertWithinSharedPath(secureSession.path, String(request.query.path || secureSession.path));
    const env = getEnvironment(secureSession.envId, secureSession.ownerId);
    await assertDownloadAllowed(env, requestedPath);
    if (env.type === "local") {
      response.download(resolveLocalPath(env, requestedPath), fileName(requestedPath));
      return;
    }
    const tempPath = path.join(tempRoot, `${crypto.randomUUID()}-${fileName(requestedPath)}`);
    await withSftp(env, async (client) => {
      await client.fastGet(requestedPath, tempPath);
    });
    response.download(tempPath, fileName(requestedPath), async () => {
      await fs.rm(tempPath, { force: true });
    });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to download through transfer code" });
  }
});

app.post("/api/upload", upload.single("file"), async (request, response) => {
  const uploadedFile = request.file;
  try {
    const session = responseSession(response);
    if (!uploadedFile) {
      throw new Error("No file uploaded");
    }

    const envId = String(request.body.envId || "");
    const destinationDirectory = normalizeRemotePath(String(request.body.path || "/"));
    const env = getEnvironment(envId, session.userId);
    const destinationPath = await uploadBrowserFile(env, uploadedFile.path, uploadedFile.originalname, destinationDirectory);

    const job: TransferJob = {
      id: crypto.randomUUID(),
      ownerId: session.userId,
      mode: "copy",
      status: "completed",
      sourceEnvId: "browser",
      sourceEnvName: "Browser Upload",
      sourcePath: uploadedFile.originalname,
      destinationEnvId: env.id,
      destinationEnvName: env.name,
      destinationPath,
      fileName: uploadedFile.originalname,
      progress: 100,
      message: "Uploaded",
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString()
    };
    jobs.unshift(job);
    response.status(201).json(publicJob(job));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to upload file" });
  } finally {
    if (uploadedFile) {
      await fs.rm(uploadedFile.path, { force: true });
    }
  }
});

app.get("/api/download", async (request, response) => {
  try {
    const session = responseSession(response);
    const envId = String(request.query.envId || "");
    const remotePath = normalizeRemotePath(String(request.query.path || ""));
    const env = getEnvironment(envId, session.userId);
    await assertDownloadAllowed(env, remotePath);

    if (env.type === "local") {
      response.download(resolveLocalPath(env, remotePath), fileName(remotePath));
      return;
    }

    const tempPath = path.join(tempRoot, `${crypto.randomUUID()}-${fileName(remotePath)}`);
    await withSftp(env, async (client) => {
      await client.fastGet(remotePath, tempPath);
    });
    response.download(tempPath, fileName(remotePath), async () => {
      await fs.rm(tempPath, { force: true });
    });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to download file" });
  }
});

app.post("/api/environments", async (request, response) => {
  try {
    const session = responseSession(response);
    const body = request.body as Partial<EnvironmentConfig>;
    const protocol = parseRemoteProtocol(body.type);
    if (protocol !== "sftp") {
      throw new Error(`${protocol.toUpperCase()} connector is planned next. Add an SFTP connection for now.`);
    }
    if (!body.name || !body.host || !body.username) {
      throw new Error("Name, host, and username are required");
    }

    const env: EnvironmentConfig = {
      id: crypto.randomUUID(),
      name: body.name,
      stage: body.stage ?? "client",
      type: protocol,
      description: body.description || `${body.username}@${body.host}`,
      host: body.host,
      port: body.port ?? 22,
      username: body.username,
      password: body.password,
      privateKey: body.privateKey,
      passphrase: body.passphrase,
      connected: true,
      persisted: true,
      ownerId: session.userId
    };

    environments.set(env.id, env);
    await saveStoredConnections();
    response.status(201).json(publicEnvironment(env));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Unable to add environment" });
  }
});

await ensureBootstrapUser();
await loadStoredConnections();
await loadStoredSecureSessions();
await loadStoredSessionChat();
await ensureSeedData();

try {
  await fs.access(distRoot);
  app.use(express.static(distRoot));
  app.get(/.*/, (_request, response) => {
    response.sendFile(path.join(distRoot, "index.html"));
  });
} catch {
  // Dev mode uses Vite for the browser app, so dist may not exist yet.
}

const port = Number(process.env.PORT || appConfig.server?.port || 6001);
const host = process.env.HOST || appConfig.server?.host || "127.0.0.1";
app.listen(port, host, () => {
  console.log(`BridgeShare running at http://${host}:${port}`);
});
