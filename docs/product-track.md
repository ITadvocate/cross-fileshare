# BridgeShare Product Track

## Product Position

BridgeShare is a browser-based file sharing app for non-technical users. The main job is simple: one person chooses send or receive, gets a short code, another person enters it, the owner approves, and files move through the browser.

SFTP, FTP, FTPS, SCP, and S3 are connector details for the backend and the `Places` area. They should not dominate the default experience.

## Working Assumptions

- The app can be hosted anywhere Docker can run: laptop, server, VM, cloud, or company network.
- Browser-only SFTP is not practical because browsers do not expose raw SSH/SFTP sockets.
- Browser upload/download covers ad hoc user files.
- Docker-mounted folders cover host files that the backend must see directly.
- Target maximum transfer size is 2 GB per operation.
- Multiple users can use the system at the same time.
- Normal users do not need accounts for attended sharing.
- Admin users manage credentials for remote places.
- Approvals are required for attended code sharing.

## Primary Experience

- `Send files`: enter a name, generate a code, approve the other user, then send files.
- `Receive files`: enter a name, generate a code, approve the other user, then receive files.
- `Join with code`: enter a name and another person's sharing code.
- `Active Sessions`: after approval, both users can send, receive, refresh, and download files until expiry.
- `Left Window`: a familiar file-browser panel for selecting files and uploading browser files into the session.
- File windows support checkbox multi-select and right-click actions for common file operations.

## Architecture

```mermaid
flowchart LR
  Browser["Browser UI"] --> API["Node API"]
  API --> Codes["One-Time Codes"]
  API --> Files["Workspace / Mounted Folders"]
  API --> Connectors["SFTP / FTP / FTPS / SCP / S3"]
  Docker["Docker Host Mounts"] --> API
```

## Delivery Phases

1. Foundation
   - First-run admin setup.
   - Role-first send/receive/join home screen.
   - Temporary no-account sharing sessions.
   - Owner approval.
   - Active session window.
   - Left-side file browser and send-selected action.
   - Checkbox multi-select.
   - Right-click file/folder actions.
   - Browser upload and download.
   - Docker deployment.
   - Secondary file manager and saved SFTP place.

2. Production Hardening
   - Persistent active sharing sessions.
   - Conflict handling for duplicate filenames.
   - Transfer retry/cancel.
   - Configured secret key requirement for deployed environments.
   - Backup and restore path for app data.

3. Connector Expansion
   - FTP, FTPS, SCP, and S3 connectors.
   - Host-key verification for SSH-based places.
   - Personal credential vault.

4. Organization Features
   - Team workspaces.
   - SSO.
   - Usage reports.
   - Optional desktop helper only if browser plus Docker cannot cover a private-network use case.
