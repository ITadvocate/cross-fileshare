export type EnvironmentStage = "local" | "personal" | "team" | "client" | "remote";
export type RemoteProtocol = "sftp" | "ftp" | "ftps" | "scp" | "s3";

export interface EnvironmentSummary {
  id: string;
  name: string;
  stage: EnvironmentStage;
  type: "local" | RemoteProtocol;
  description: string;
  host?: string;
  connected: boolean;
  readOnly?: boolean;
}

export interface FileItem {
  name: string;
  path: string;
  type: "file" | "directory";
  size: number;
  modifiedAt: string;
  permissions?: string;
}

export interface FileListResponse {
  environment: EnvironmentSummary;
  path: string;
  parentPath: string | null;
  items: FileItem[];
}

export type TransferMode = "copy" | "move";
export type TransferStatus = "queued" | "running" | "completed" | "failed";

export interface TransferJob {
  id: string;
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

export interface ApiError {
  error: string;
}

export interface AuthStatus {
  authenticated: boolean;
  setupRequired: boolean;
  user: {
    username: string;
    role: "admin" | "user" | "guest";
  } | null;
}

export type SecureSessionPermission = "upload" | "download" | "both";
export type SecureJoinStatus = "pending" | "approved" | "rejected";

export interface SecureJoinRequest {
  id: string;
  requesterName: string;
  status: SecureJoinStatus;
  createdAt: string;
  decidedAt?: string;
}

export interface SecureTransferSession {
  id: string;
  role: "owner" | "guest";
  ownerName: string;
  envName: string;
  path: string;
  permission: SecureSessionPermission;
  expiresAt: string;
  createdAt: string;
  revoked: boolean;
  active: boolean;
  code?: string;
  requestStatus?: SecureJoinStatus;
  requests?: SecureJoinRequest[];
}

export interface SecureSessionFilesResponse {
  session: SecureTransferSession;
  path: string;
  items: FileItem[];
}

export interface SessionChatMessage {
  id: string;
  sessionId: string;
  senderName: string;
  text: string;
  createdAt: string;
  mine: boolean;
}
