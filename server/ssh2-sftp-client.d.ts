declare module "ssh2-sftp-client" {
  interface ConnectOptions {
    host: string;
    port?: number;
    username: string;
    password?: string;
    privateKey?: string | Buffer;
    passphrase?: string;
  }

  interface FileRights {
    user: string;
    group: string;
    other: string;
  }

  interface FileInfo {
    name: string;
    type: string;
    size: number;
    modifyTime: number;
    rights?: FileRights;
  }

  interface FileStats {
    isDirectory: boolean;
    size: number;
  }

  export default class SftpClient {
    connect(options: ConnectOptions): Promise<void>;
    end(): Promise<void>;
    list(remotePath: string): Promise<FileInfo[]>;
    mkdir(remotePath: string, recursive?: boolean): Promise<unknown>;
    stat(remotePath: string): Promise<FileStats>;
    rmdir(remotePath: string, recursive?: boolean): Promise<unknown>;
    delete(remotePath: string): Promise<unknown>;
    fastGet(remotePath: string, localPath: string): Promise<unknown>;
    put(input: string | Buffer | NodeJS.ReadableStream, remotePath: string): Promise<unknown>;
  }
}
