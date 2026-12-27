# ONEPLAY Alpha 0.5.1

ONEPLAY is an experimental desktop launcher prototype for Linux.

## What's included in this update
- First-run setup to select the launcher clients the user wants to see.
- A “My accounts” area that starts supported installed clients so the user can sign in through their official client.
- Local persistence of selected launchers and which supported clients were successfully requested to start.
- Clear status wording: starting a client is **not** proof that an account authenticated or that its library synced.

## Important limitations
This is not universal OAuth/account linking. ONEPLAY does not collect passwords, tokens, or account credentials. It cannot verify authentication state in third-party clients. On this Linux prototype, direct launch adapters are available only for Steam, Heroic, Lutris, itch.io, and URI launch requests for Ubisoft/GOG; those still require local installation/protocol registration. Other catalog entries are informational and do not have working Linux launch adapters yet. Game discovery currently indexes selected Linux desktop application entries, not complete store account libraries.

## Build
Requires Node.js/npm and Rust with the Linux Tauri prerequisites installed.

```bash
npm install
npm run build
npx tauri build
```
