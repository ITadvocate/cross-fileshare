# BridgeShare

Browser-based private file sharing for two people using a short one-time code.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:6001`.

Host, port, storage, mounted folder, and transfer-size settings are in `app.config.json`.

## Run With Docker

```bash
mkdir -p mounted-files
docker compose up --build
```

Open `http://127.0.0.1:6001`.

Docker also reads `app.config.json`. The Compose file mounts persistent data into `/app/app-data` and local mounted files into `/app/mounted-files`, matching the default config.

Do not put real passwords, private keys, or API tokens in `app.config.json`. Use the in-app connection form for SFTP credentials, or environment variables only for deployment secrets such as `BRIDGESFTP_SECRET_KEY`.

The app can run on a laptop, office server, cloud VM, or inside a company network. The browser gives users a simple sharing screen, while the backend handles storage, mounted folders, and remote connectors.

Important browser rule: if the app is hosted on a remote server, it cannot directly browse a user's laptop filesystem. Users can still upload/download through the browser, or you can run Docker on the laptop and mount a local folder into the container.

## Main User Flow

1. User chooses `Send files` or `Receive files`.
2. User enters their name and gets a short code like `123-456`.
3. Other person chooses `Join with code`, enters their name and the code, then waits for approval.
4. Session owner clicks `Allow`.
5. Both users get an active session window until the timer expires.

Inside the active session, the left window is the user's file browser and upload area. The right window shows the connected session files. Users can send selected files, upload new files, refresh, and download received files until the session expires.

## Current Scope

- Simple `Send files`, `Receive files`, and `Join with code` home screen.
- Temporary no-account sharing sessions for normal users.
- Active transfer session window after approval.
- Left-side file browser for selecting and sending files.
- Checkbox multi-select in file windows.
- Right-click actions for file and folder rows.
- One-time sharing codes with owner approval.
- Code expiry and revocation support.
- Browser upload and download for files up to 2 GB.
- Admin sign-in and first-run admin setup for management features.
- Multiple users.
- Admin user creation from the app.
- Docker deployment with mounted host-folder support.
- Secondary `Places` area for saved environments and file management.
- Saved SFTP environments with encrypted credential storage under the app data directory.

## Product Direction

- Keep the default UI focused on human-to-human sharing.
- Keep protocol details such as SFTP, FTP, FTPS, SCP, and S3 inside `Places` or admin-facing setup.
- Add a conflict dialog for duplicate filenames.
- Persist active code sessions across server restarts.
- Add connector support for FTP, FTPS, SCP, and S3.
