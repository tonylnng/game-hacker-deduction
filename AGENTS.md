# AGENTS.md — Handoff & Engineering Guide for `game-hacker-deduction`

Welcome, agent or developer. Start by reading [docs/TECHNICAL_DOCUMENT.md](docs/TECHNICAL_DOCUMENT.md) for architecture diagrams, state machines, sequence diagrams, wire protocol, and test specs.

---

## 1. Repository Map

```text
game-hacker-deduction/
├── .env.example                    # Safe env var template (optional GEMINI_API_KEY / OPENAI_API_KEY)
├── Dockerfile                      # Multi-stage Vite build + Caddy 2 internal HTTPS (:8443, :8080/healthz)
├── Dockerfile.ws                   # Pure Node 22 ESM WS/API server over self-signed TLS (:8444, :8081/healthz)
├── docker-compose.yml              # Standalone stack (hacker-deduct-web, hacker-deduct-ws, hacker-deduct-proxy)
├── docker-compose.cohost.yml       # Co-host stack when sharing :80/:443 with an existing Caddy edge proxy
├── deploy/
│   ├── Caddyfile.proxy             # Standalone Caddyfile for hacker-deduction.toniclab.ai
│   ├── Caddyfile.web               # Internal SPA Caddyfile (/srv/hacker-deduct-web)
│   └── Caddyfile.cohost.example    # Reference multi-site Caddyfile for co-hosting on 129.121.103.43
├── docs/
│   └── TECHNICAL_DOCUMENT.md       # Full architecture, workflows, sequences, protocol & test matrix
├── server/                         # PURE Node 22 ESM ONLY — ZERO npm runtime dependencies!
│   ├── wsFrame.mjs                 # RFC 6455 binary frame codec & chunked decoder
│   ├── wsServer.mjs                # HTTP (/api/*) + WebSocket (/ws) + 1Hz authoritative tick
│   ├── game/
│   │   ├── heistEngine.mjs         # Room state machine, 11 actions, forensics, perspective filtering
│   │   └── botController.mjs       # AI Hacker & Undercover bots + Emergency Audit chat/voting
│   └── worldEvents/
│       ├── rssFetcher.mjs          # RSS/Atom XML parser & 4.5s timeout live fetcher
│       ├── fallbackScenarios.mjs   # 4 archive scenarios + deterministic keyword synthesizer
│       └── scenarioGenerator.mjs   # Optional Gemini / OpenAI rewriter + 5-min scenario cache
└── src/
    ├── shared/protocol.ts          # Shared TS types & ACTION_CATALOG (source of truth)
    ├── hooks/useGameClient.ts      # WebSocket client + Tutorial sandbox multiplexer + UIMode state
    ├── tutorial/tutorialController.ts # 2-chapter / 7-step interactive beginner tutorial
    ├── components/                 # LobbyScreen, TopHudBar, EmergencyAuditModal, GameOverModal, Help, TutorialBanner
    ├── components/modes/           # WebOSMode (Mode 1) & TacticalDeckMode (Mode 2)
    ├── styles/main.css             # Darknet cyberpunk theme (.hacker-deduct-* classes)
    └── __tests__/                  # Vitest suite (wsFrame, worldEvents, heistEngine, tutorialController)
```

---

## 2. Build, Test & Dev Commands

```bash
npm install
npm test        # Runs Vitest (4 suites, 11 tests)
npm run build   # Runs strict tsc --noEmit && vite build -> dist/
npm run dev     # Starts Vite on :5173 with inline /ws and /api/* handlers via vite.config.ts
npm run dev:ws  # Starts standalone backend server (:8788 / :8081)
```

---

## 3. Non-Negotiable Architectural Rules

1. **Zero npm Dependencies in `server/`**: `Dockerfile.ws` copies only `server/` onto `node:22-alpine` without running `npm install`. Any import in `server/*.mjs` must be a Node 22 built-in (`node:*`) or another file in `server/`.
2. **`hacker-deduct-` Naming Prefix**: All CSS classes/containers, Docker services, images, container names, networks (`hacker-deduct-net`), and volumes (`hacker-deduct-*`) must use the `hacker-deduct-` prefix to prevent collisions on shared hosts.
3. **Never Leak Undercover State in `buildPlayerView()`**: Do not expose `role`, `plantedHoneypotBy`, `trueActorProxy`, or unverified `isTampered` flags to `HACKER` clients until `VERIFY` or `GAME_OVER`.
4. **Keep `protocol.ts` and `heistEngine.mjs` Synchronized**: When adding an `ActionType` or `GlobalModifierType`, update:
   - `src/shared/protocol.ts` (`ActionType`, `ACTION_CATALOG`)
   - `server/game/heistEngine.mjs` (`ACTION_BASE_COOLDOWN`, `executeAction`)
   - `src/components/modes/WebOSMode.tsx` & `TacticalDeckMode.tsx`
   - `src/tutorial/tutorialController.ts` (`makeEmptyCooldowns`)
   - `src/__tests__/heistEngine.test.ts`

---

## 4. Current Deployment Status (Live & Verified)

- **GitHub Repo**: `https://github.com/tonylnng/game-hacker-deduction` (`main` branch).
- **Live HTTPS URL**: `https://hacker-deduction.toniclab.ai` (HTTP/2 + HTTP/3 via Let's Encrypt TLS on Caddy).
- **Production Host**: `tony@129.121.103.43` (`/home/tony/hacker-deduct-app`), deployed with `docker-compose.cohost.yml`:
  - `hacker-deduct-web` (`:8443` internal TLS, `:8080/healthz`)
  - `hacker-deduct-ws` (`:8444` internal TLS, `:8081/healthz`)
  - Shared front-door Caddy (`shootingduel-proxy` attached to `hacker-deduct-net`, routing via `/home/tony/shootingduel-app/deploy/Caddyfile.proxy`, backup at `Caddyfile.proxy.bak-20261214`).
- **Redeploy Command on `129.121.103.43`**:
  ```bash
  cd ~/hacker-deduct-app && git pull --ff-only && docker compose -f docker-compose.cohost.yml up -d --build
  ```
