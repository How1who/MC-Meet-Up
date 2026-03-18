# MC MeetUp

A Minecraft-themed Omegle-style social app where players can match randomly, text/video chat, send friend requests, pick Minecraft traits, view match history, and message friends directly.

## Architecture

- **Frontend**: React + Vite + TypeScript + Tailwind CSS + ShadCN UI
- **Backend**: Express.js + WebSocket server (ws library)
- **Database**: PostgreSQL via Drizzle ORM
- **Auth**: Replit Auth (OpenID Connect) supporting Google, GitHub, Apple, etc.

## Key Features

- Random matchmaking with trait-based compatibility
- Text + video chat with matched strangers
- Friend requests (auto-accepted, stored in DB)
- Friends panel with real-time DM (WebSocket) + message history (DB)
- Google/Replit sign-in via `/api/login`
- Username-based quick login (no password)
- Trait selection (builder, miner, explorer, etc.)
- Match history
- Browser notifications for incoming DMs when tab is in background

## Database Tables

- `users` — game users (id serial, username, traits, lookingFor, googleId, email, avatarUrl)
- `sessions` — express-session storage for Replit Auth
- `matches` — random chat sessions
- `messages` — chat messages within a match
- `direct_messages` — friend DMs (persisted)
- `friend_requests` — friendships (status: accepted/pending)

## WebSocket Events (server ↔ client)

- `register` — registers a socket to a userId (home page)
- `joinQueue` — joins matchmaking queue
- `leaveQueue` — leaves queue
- `sendMessage` — send chat message in match
- `receiveMessage` — receive chat message
- `matchFound` — matched with someone
- `partnerDisconnected` — partner left
- `endMatch` — end current match
- `friendMessage` — direct message between friends (saves to DB + delivers live)
- `signal` — WebRTC signaling for video

## Auth Flow

- Google login: `/api/login` → Replit OIDC → `/api/callback` → `/api/auth/user` auto-creates game user
- Username login: POST `/api/users` → stored in sessionStorage
- Logout: clears sessionStorage; if Google-authed also calls `/api/logout`

## User Preferences

- Username + traits saved to localStorage on logout so they're pre-filled on return
