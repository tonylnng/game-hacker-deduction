# Technical Design & Architecture Document — ZERO-DAY SYNDICATE (`game-hacker-deduction`)

> **Handoff Note for Engineers & AI Agents**: Read this document together with [AGENTS.md](../AGENTS.md) and [README.md](../README.md) before modifying code or deploying. All symbol names, timers, numeric constants, and file paths below match the current `main` branch.

---

## 1. Architectural Overview & Design Principles

**ZERO-DAY SYNDICATE（零日無間）** is a multiplayer real-time hacker social-deduction web game combining **live real-world security/tech events**, **reverse-mole asymmetric infiltration** (Hackers vs. Undercover Enforcement Agents), **double-layer digital forensics**, and **live dual-mode UI switching** (`WEBOS` ⇄ `TACTICAL`).

### Core Architectural Invariants
1. **Zero-Dependency Pure ESM Backend (`server/`)**:
   - The authoritative game engine, AI bot controller, world-event RSS/LLM synthesizer, and RFC 6455 WebSocket server use **only Node.js 22 built-in modules** (`node:http`, `node:https`, `node:crypto`, `node:fs`, `node:url`, global `fetch`).
   - Why: `Dockerfile.ws` runs `server/wsServer.mjs` on `node:22-alpine` **without** `npm install` or `node_modules`. Never import third-party npm packages inside `server/`.
2. **Shared Strict TypeScript Wire Contract (`src/shared/protocol.ts`)**:
   - Single source of truth for `Role`, `UIMode`, `MatchPhase`, `GlobalModifierType`, `ActionType`, `ACTION_CATALOG`, `PlayerMatchView`, `ClientToServerMessage`, and `ServerToClientMessage`.
3. **Dual-Source Client Multiplexing (`src/hooks/useGameClient.ts`)**:
   - Both live WebSocket multiplayer (`wsServer.mjs`) and the offline 2-chapter Beginner Tutorial Sandbox (`src/tutorial/tutorialController.ts`) emit the exact same `PlayerMatchView` shape. Every UI component (`TopHudBar`, `WebOSMode`, `TacticalDeckMode`, `EmergencyAuditModal`, `GameOverModal`) operates identically in live rooms and tutorial mode.
4. **Strict Anti-Cheat Perspective Filtering (`buildPlayerView`)**:
   - Hackers never receive Undercover identities, planted honeypot locations, or unverified tampering flags (`isTampered` is only exposed as `isChecksumMismatch: true` on logs whose `createdTick <= node.verifiedAtTick` after `VERIFY` runs).
5. **Component & Infrastructure Naming Isolation**:
   - All React UI CSS classes/containers, Docker services, images, containers, volumes, networks, and internal TLS certs use the `hacker-deduct-` prefix.

```mermaid
flowchart TB
    subgraph WorldEvents["Real-World Event Layer (server/worldEvents)"]
        RSS["rssFetcher.mjs (The Hacker News / Hacker News XML)"]
        Fallback["fallbackScenarios.mjs (4 Archive Scenarios + Keyword Synthesizer)"]
        Gen["scenarioGenerator.mjs (Optional Gemini / OpenAI LLM Rewriter)"]
    end

    subgraph Backend["Authoritative Node 22 ESM Server (server/)"]
        WS["wsServer.mjs (HTTP /api/* + WS /ws + 1Hz Tick)"]
        Frame["wsFrame.mjs (RFC 6455 Encoder & Streaming Decoder)"]
        Engine["heistEngine.mjs (Rooms, Actions, Forensics, Perspective Filter)"]
        Bots["botController.mjs (AI Hacker & Undercover Agents + Audit Chat)"]
    end

    subgraph Shared["Shared Contract (src/shared)"]
        Proto["protocol.ts (Action Catalog, MatchView, WS Messages)"]
    end

    subgraph Client["React + TypeScript SPA (src/)"]
        Hook["useGameClient.ts (WS Sync + UIMode Toggle + Sandbox Multiplexer)"]
        Tut["tutorialController.ts (2-Chapter / 7-Step Interactive Sandbox)"]
        Lobby["LobbyScreen.tsx (4-Digit Room / AI Bots / Live Event Picker)"]
        HUD["TopHudBar.tsx (EXFIL vs TRACE Meters + WEBOS/TACTICAL Switch)"]
        M1["WebOSMode.tsx (SVG Radar + Semi-Auto CLI + Raw Syslog + IRC)"]
        M2["TacticalDeckMode.tsx (Node Cards + Visual Timeline + Skill Deck)"]
        Audit["EmergencyAuditModal.tsx & GameOverModal.tsx"]
    end

    RSS --> Gen
    Fallback --> Gen
    Gen --> WS
    Frame --> WS
    WS <--> Engine
    Bots <--> Engine
    Proto -.-> Engine
    Proto -.-> Client
    WS <-->|"WSS /ws + HTTPS /api/*"| Hook
    Tut <-->|"Offline Sandbox State"| Hook
    Hook --> Lobby
    Hook --> HUD
    Hook --> M1
    Hook --> M2
    Hook --> Audit
```

---

## 2. End-to-End Gameplay & World-Event Workflow

```mermaid
flowchart LR
    Ingest["1. Fetch Live RSS / Custom Headline"] --> Synth["2. Synthesize 6-Node Topology & GlobalModifier"]
    Synth --> Lobby["3. Lobby: 4-Digit Room + AI Bot Fill (4-8 Players)"]
    Lobby --> Assign["4. Shuffle PROXY-01..08 & Assign Roles (Briefing 5s)"]
    Assign --> Live["5. Continuous Live Infiltration (240s Window)"]
    Live -->|"Honeypot Tripped OR Manual CALL_AUDIT"| Audit["6. Emergency Darknet Audit (45s Discussion & Vote)"]
    Audit -->|"Vote Ties / Skip / Mole Remains"| Live
    Live -->|"EXFIL = 100%"| HackerWin["7a. Hacker Syndicate Victory"]
    Audit -->|"All Undercovers Disconnected"| HackerWin
    Live -->|"TRACE = 100% OR Time = 0"| MoleWin["7b. Undercover Enforcement Victory"]
    Audit -->|"Alive Undercovers >= Alive Hackers"| MoleWin
    HackerWin --> Debrief["8. GameOverModal: Role Reveal & True Action Ledger"]
    MoleWin --> Debrief
```

---

## 3. Finite State Machine (`MatchPhase`)

`heistEngine.mjs` advances rooms via `tickRoom(room, deltaSec = 1)` at `1Hz` and synchronous player commands:

```mermaid
stateDiagram-v2
    [*] --> LOBBY: "createRoom() -> 4-digit code"
    LOBBY --> BRIEFING: "startMatch() (>=4 players, 5s countdown)"
    LOBBY --> LIVE_INFILTRATION: "startMatch({ skipBriefing: true })"
    BRIEFING --> LIVE_INFILTRATION: "briefingSecondsRemaining == 0"

    LIVE_INFILTRATION --> EMERGENCY_AUDIT: "Hacker BREACH/EXFIL trips Honeypot (+18% TRACE) OR CALL_AUDIT"
    EMERGENCY_AUDIT --> LIVE_INFILTRATION: "45s timer == 0 OR all alive voted (Skip/Tie)"

    LIVE_INFILTRATION --> GAME_OVER: "EXFIL >= 100% (HACKER) | TRACE >= 100% or time == 0 (UNDERCOVER)"
    EMERGENCY_AUDIT --> GAME_OVER: "aliveUndercovers == 0 (HACKER) | aliveUndercovers >= aliveHackers (UNDERCOVER)"
    GAME_OVER --> LOBBY: "Host calls returnToLobby()"
```

### Authoritative Match Constants
- **Player Count & Role Ratio (`startMatch`)**: `4–5` players → `1` Undercover; `6–8` players → `2` Undercovers.
- **Callsign Decoupling**: `PROXY-01` .. `PROXY-0N` are Fisher-Yates shuffled on every match start so proxy numbers never leak join order or host identity.
- **Timers**:
  - `briefingSecondsRemaining`: `5s`
  - `timeRemainingSec` (infiltration window): `240s`
  - `audit.secondsRemaining` (voting phase): `45s`
  - `SNIFF` subnet presence sliding window: `15` ticks (`15s`)
  - Passive `TRACE` drift during `LIVE_INFILTRATION`: `+0.30%/s` (`+0.42%/s` under `ZERO_DAY_STORM`).

---

## 4. Sequence Diagrams

### 4.1 Real-World Event Ingestion & LLM / Keyword Synthesis

```mermaid
sequenceDiagram
    actor Host as "Host Browser (LobbyScreen)"
    participant API as "wsServer.mjs (/api/scenarios*)"
    participant Gen as "scenarioGenerator.mjs"
    participant RSS as "rssFetcher.mjs"
    participant LLM as "Gemini / OpenAI API (Optional)"
    participant Rule as "fallbackScenarios.mjs"

    Host->>API: "GET /api/scenarios (or POST /api/scenarios/refresh)"
    API->>Gen: "getWorldScenarios(forceRefresh)"
    Gen->>RSS: "fetchLiveHeadlines() [4.5s timeout]"
    alt "Online & RSS feeds return items"
        RSS-->>Gen: "Top headlines from The Hacker News / Hacker News"
        alt "GEMINI_API_KEY or OPENAI_API_KEY set"
            Gen->>LLM: "Rewrite top headline to 6-node JSON scenario"
            LLM-->>Gen: "Structured WorldCrisisScenario (isLlmGenerated: true)"
        else "No API key or LLM timeout"
            Gen->>Rule: "synthesizeScenarioFromHeadline(headline, source)"
            Rule-->>Gen: "Scored keyword-profile 6-node scenario (isLiveRss: true)"
        end
        Gen-->>API: "[...liveScenarios, ...FALLBACK_SCENARIOS]"
    else "Offline / RSS unreachable"
        RSS-->>Gen: "[]"
        Gen-->>API: "FALLBACK_SCENARIOS (4 curated scenarios)"
    end
    API-->>Host: "200 OK { ok: true, scenarios }"

    opt "Player submits custom headline"
        Host->>API: "POST /api/scenarios/synthesize { headline }"
        API->>Gen: "generateScenarioWithOptionalLLM(headline)"
        Gen-->>API: "New WorldCrisisScenario"
        API-->>Host: "200 OK { ok: true, scenario }"
    end
```

### 4.2 Double-Layer Digital Forensics (`SPOOF` → `VERIFY` → `SNIFF` → `PIN_LOG`)

```mermaid
sequenceDiagram
    actor Mole as "Undercover (PROXY-04)"
    actor Hacker as "Hacker (PROXY-01)"
    participant Engine as "heistEngine.mjs"

    Mole->>Engine: "EXECUTE_ACTION { action: 'CONNECT', targetNodeId: 'relay-dns' }"
    Engine->>Engine: "Record presence { PROXY-04, tick } on relay-dns"
    Hacker->>Engine: "EXECUTE_ACTION { action: 'CONNECT', targetNodeId: 'relay-dns' }"
    Engine->>Engine: "Record presence { PROXY-01, tick } on relay-dns"

    Mole->>Engine: "EXECUTE_ACTION { action: 'SPOOF', targetProxyId: 'PROXY-02' }"
    Engine->>Engine: "appendNodeLog(proxyId='PROXY-02', trueActor='PROXY-04', isTampered=true)"
    Engine-->>Hacker: "buildPlayerView(): shows PROXY-02 log with isChecksumMismatch=false"

    Note over Hacker: "Hacker suspects framing because PROXY-02 wasn't nearby"
    Hacker->>Engine: "EXECUTE_ACTION { action: 'VERIFY' }"
    Engine->>Engine: "Set relay-dns.verifiedAtTick = tickCount"
    Engine-->>Hacker: "ACTION_FEEDBACK + MATCH_STATE: isChecksumMismatch=true revealed!"

    Hacker->>Engine: "EXECUTE_ACTION { action: 'SNIFF' }"
    Engine->>Engine: "Filter presenceHistory where tick >= tickCount - 15"
    Engine-->>Hacker: "SniffReport { observedProxies: ['PROXY-01', 'PROXY-04'] } (PROXY-02 absent!)"

    Hacker->>Engine: "PIN_LOG { logId }"
    Engine-->>Hacker: "Log pinned to shared Emergency Audit evidence board"
```

### 4.3 Honeypot Detonation, Emergency Darknet Audit & Bot Debate

```mermaid
sequenceDiagram
    actor Mole as "Undercover Bot / Player"
    actor Hacker as "Hacker Player"
    participant Engine as "heistEngine.mjs"
    participant Bots as "botController.mjs"

    Mole->>Engine: "EXECUTE_ACTION { action: 'HONEYPOT' } on relay-dns"
    Engine->>Engine: "Set relay-dns.honeypotBy = Mole.proxyId (hidden from Hackers)"

    Hacker->>Engine: "EXECUTE_ACTION { action: 'BREACH' } on relay-dns"
    Engine->>Engine: "Honeypot triggered! traceProgress += 18, append HONEYPOT_TRIPPED log"
    Engine->>Engine: "triggerEmergencyAudit() -> phase = 'EMERGENCY_AUDIT' (45s timer)"
    Engine-->>Hacker: "Broadcast MATCH_STATE (opens EmergencyAuditModal)"

    loop "1Hz Simulation Tick during EMERGENCY_AUDIT"
        Bots->>Engine: "stepRoomBots(): Hackers cite verified mismatch logs; Moles deflect"
        Bots->>Engine: "stepRoomBots(): Bots cast strategic CAST_VOTE (<= 26s remaining)"
    end

    Hacker->>Engine: "CAST_VOTE { voteTargetProxy: Mole.proxyId }"
    Engine->>Engine: "All alive voted -> resolveAuditVotes()"
    Engine->>Engine: "Eliminate Mole -> checkVictory() -> phase = 'GAME_OVER' (winner='HACKER')"
    Engine-->>Hacker: "Broadcast MATCH_STATE with revealedRole & debriefLedger"
```

---

## 5. Game Mechanics, Action Catalog & Perspective Anti-Cheat Specification

### 5.1 Complete Action Catalog (`ACTION_BASE_COOLDOWN` in `heistEngine.mjs` & `ACTION_CATALOG` in `protocol.ts`)

| ActionType | CLI | Card Title | Role | Base CD | State Effect & Digital Trail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CONNECT` | `connect <nodeId>` | 跳板切換 | All | `2s` (`+1s` in `CABLE_LATENCY_DRIFT`) | Moves player to adjacent node; **no public syslog**, writes `{ proxyId, tick }` to node's `15s` `presenceHistory`. |
| `SCAN` | `scan` | 漏洞掃描 | All | `4s` | Inspects node firewall; sets `hasAnomalySignal = true` if `honeypotBy !== null` or any log has `isTampered`. |
| `BREACH` | `breach` | 滲透破防 | All | `5s` | If Hacker & `honeypotBy` armed: detonates trap (`TRACE +18%`, triggers `EMERGENCY_AUDIT`). Otherwise advances breach `+25%` (`+34%` in `ZERO_DAY_STORM`), `TRACE +1.5%` (`+2.5%` in storm), writes `[BREACH]`. |
| `EXFIL` | `exfil` | 數據撤離 | All | `6s` | Same honeypot check. Requires `isBreached === true` and `VAULT` (`+16%` EXFIL) or `DATABASE` (`+10%` EXFIL). Blocked under `DUAL_VAULT_LOCKDOWN` until all `VAULT` nodes are breached. Writes `[EXFIL]`. |
| `VERIFY` | `verify` | 校驗鑑識 | All | `10s` (`5s` in `AI_FORENSIC_SURGE`) | Sets `node.verifiedAtTick = tickCount`, exposing `isChecksumMismatch: true` on tampered/scrubbed logs created up to that tick. |
| `SNIFF` | `sniff` | 子網嗅探 | All | `12s` | Generates private `SniffReport` listing deduplicated sorted `proxyId`s seen in `presenceHistory` within `[tickCount - 15, tickCount]`. |
| `SCRUB` | `scrub <logId>` | 日誌粉碎 | All | `14s` | Replaces target log's `proxyId` with `UNKNOWN_SCRUBBED` and marks `isScrubbedGap = true`, `isTampered = true`. |
| `HONEYPOT` | `honeypot` | 蜜罐陷阱 | **UNDERCOVER** | `18s` | Arms `node.honeypotBy = player.proxyId` on non-`GATEWAY` nodes with zero public log. |
| `SPOOF` | `spoof <proxy>` | 跳板嫁禍 | **UNDERCOVER** | `16s` (`8s` in `AI_FORENSIC_SURGE`) | Appends `[OUTBOUND_LEAK]` log blaming `targetProxyId`, with `trueActorProxy = player.proxyId` and `isTampered = true`. |
| `EVIDENCE` | `evidence` | 犯罪取證 | **UNDERCOVER** | `14s` | Uploads forensic packet: `TRACE +11%` if node has genuine `[BREACH]`/`[EXFIL]` logs (`+6%` otherwise); writes anonymous `ENCRYPTED_RELAY` `[OUTBOUND_PING]`. |
| `THROTTLE` | `throttle` | 暗中降速 | **UNDERCOVER** | `10s` | Reduces non-gateway node `breachProgress` by `-15%` (clears `isBreached` if `<100%`) and adds `TRACE +4%`. |

### 5.2 Global World Modifiers (`GlobalModifierType`)

| Modifier Type | Triggered By (Keyword / Archive) | Gameplay Formula Impact |
| :--- | :--- | :--- |
| `ZERO_DAY_STORM` | CVE / Zero-Day / Backdoor / Exploit news | `BREACH` gain `+25% → +34%`; `BREACH` trace `+1.5% → +2.5%`; passive trace `+0.30%/s → +0.42%/s`. |
| `CABLE_LATENCY_DRIFT` | Cloud BGP / Outage / Default infra news | `CONNECT` cooldown `2s → 3s`; log `timestampLabel` drifts randomly by `[-3s, +3s]`. |
| `DUAL_VAULT_LOCKDOWN` | FinTech / SWIFT / Sanction / Crypto news | Generates 2 `VAULT` nodes; `EXFIL` fails until **every** `VAULT` reaches `100%` breach. |
| `AI_FORENSIC_SURGE` | AI / LLM / GPU / Compute / Model news | Halves cooldowns on both `VERIFY` (`10s → 5s`) and `SPOOF` (`16s → 8s`). |

### 5.3 Perspective Anti-Cheat Filtering (`buildPlayerView(room, playerId)`)

| Field in `PlayerMatchView` | `HACKER` during match | `UNDERCOVER` during match | Any player at `GAME_OVER` |
| :--- | :--- | :--- | :--- |
| `players[i].revealedRole` | `HACKER` for self only; `null` for all others | `UNDERCOVER` for self & fellow moles; `null` for Hackers | True `Role` for every player |
| `nodes[i].plantedHoneypotBy` | Always `null` | Exact `proxyId` of planter | Exact `proxyId` of planter |
| `nodes[i].logs[j].isChecksumMismatch` | `true` **only** if `verifiedAtTick !== null && createdTick <= verifiedAtTick && isTampered` | Same | `true` for all tampered logs |
| `nodes[i].classifiedIntel` | `null` until `node.isBreached === true` | Same | `null` unless breached |
| `debriefLedger` | `null` | `null` | Full chronological array of `trueActorProxy` vs `proxyId` |

---

## 6. Wire Protocol & Custom RFC 6455 WebSocket Engine

### 6.1 Binary Codec (`server/wsFrame.mjs`)
- `encodeWsFrame(opcode, payloadBuf)`: Encodes FIN+opcode byte and 7-bit (`<126`), 16-bit (`126`), or 64-bit (`127`) payload length header.
- `createWsFrameDecoder(onFrame)`: Stateful chunk accumulator handling TCP fragmentation, coalesced multi-frame packets, and 4-byte XOR client masking (`payload[i] ^ maskKey[i & 3]`). Handles Close (`0x08`), Ping (`0x09` → Pong `0x0a`), and Text (`0x01`).

### 6.2 HTTP REST Endpoints (`server/wsServer.mjs`)
- `GET /healthz` and `GET /api/health` → `200 { ok: true, service: "hacker-deduct-ws", rooms: number }`
- `GET /api/scenarios` → `200 { ok: true, scenarios: WorldCrisisScenario[] }` (5-minute memory cache)
- `POST /api/scenarios/refresh` → Forces fresh live RSS fetch + optional LLM synthesis
- `POST /api/scenarios/synthesize` (`{ headline, source? }`) → Generates and prepends a custom playable scenario

### 6.3 WebSocket Messages (`/ws`)
- **Client → Server (`ClientToServerMessage`)**:
  `CREATE_ROOM`, `JOIN_ROOM`, `LEAVE_ROOM`, `ADD_BOT`, `REMOVE_BOT`, `SELECT_SCENARIO`, `START_MATCH`, `EXECUTE_ACTION`, `PIN_LOG`, `CALL_AUDIT`, `SEND_CHAT`, `CAST_VOTE`, `RETURN_LOBBY`, `PING`.
- **Server → Client (`ServerToClientMessage`)**:
  `WELCOME` (`playerId`), `MATCH_STATE` (`state: PlayerMatchView`), `ACTION_FEEDBACK` (`ok, message`), `ERROR` (`message`), `PONG`.

---

## 7. Dual-Mode UI (`WEBOS` ⇄ `TACTICAL`) & 2-Chapter Tutorial Engine

### 7.1 Dual-Mode Interface Architecture
`TopHudBar.tsx` switches `uiMode` (`'WEBOS' | 'TACTICAL'`) locally inside `useGameClient.ts` without touching the WebSocket session:
- **Mode 1 (`WebOSMode.tsx` / `.hacker-deduct-webos`)**: 4-window hacker desktop:
  1. `NET_TOPOLOGY_RADAR`: Interactive `<svg viewBox="0 0 100 100">` node graph; clicking an adjacent node dispatches `CONNECT`.
  2. `/var/log/syslog`: Monospace log stream showing CRC hex, `CHECKSUM_MISMATCH` badges, and `📌 釘選證據`.
  3. `ROOT_SHELL`: Semi-auto CLI supporting `Tab` autocompletion (command names, adjacent node IDs, living `PROXY-XX` targets), keyboard history, and clickable Quick Command Chips.
  4. `DARKNET_IRC`: Live room chat & latest `SniffReport` display.
- **Mode 2 (`TacticalDeckMode.tsx` / `.hacker-deduct-tactical`)**: Card-driven party UX:
  1. Graphical Node Cards with progress bars, anomaly alerts, unlocked classified intel, and 1-click travel.
  2. Visual Evidence Timeline cards with 1-click pinning.
  3. Cyberpunk Action Card Hand with live cooldown labels, target dropdown for `SPOOF`, and crimson Undercover covert cards.

### 7.2 Interactive 2-Chapter Tutorial Sandbox (`src/tutorial/tutorialController.ts`)
- Persists completion in `localStorage['hacker_deduct_tutorial_completed_v1']`.
- **Chapter 1 — Hacker Perspective (Steps 1–5)**:
  1. Toggle `WEBOS` ⇄ `TACTICAL` UI mode via `TopHudBar`.
  2. `CONNECT` to `tut-vault` and run `SCAN`.
  3. Run `BREACH` (`75% → 100%`) and `EXFIL` (`+16%`), triggering an Undercover spoofed log (`tut-spoof-trap`).
  4. Run `VERIFY` (exposing `CHECKSUM_MISMATCH`) and `SNIFF` (showing only `PROXY-01` & `PROXY-02` visited).
  5. Pin `tut-spoof-trap`, trigger `CALL_AUDIT`, and vote out `PROXY-02` to win Chapter 1.
- **Chapter 2 — Undercover Perspective (Steps 6–7)**:
  6. Role switches to `UNDERCOVER` (`PROXY-01`); plant `HONEYPOT` (AI Hacker `PROXY-03` trips it → `TRACE` jumps to `83%`).
  7. Execute `SPOOF` (`PROXY-03`) and `EVIDENCE` (`TRACE → 100%`) to graduate.

---

## 8. End-to-End HTTPS Deployment Topology (`hacker-deduction.toniclab.ai`)

### 8.1 Network & TLS Architecture

```mermaid
flowchart LR
    Browser["Player Browser (HTTPS :443 / WSS /ws)"] -->|"Public TLS (Let's Encrypt)"| Edge["Edge Caddy (:80 / :443)<br/>hacker-deduction.toniclab.ai"]
    Edge -->|"reverse_proxy /ws* /api*<br/>tls_insecure_skip_verify"| WS["hacker-deduct-ws (:8444 TLS)<br/>Node 22 Pure ESM + Self-Signed Cert<br/>Health: :8081/healthz"]
    Edge -->|"reverse_proxy /*<br/>tls_insecure_skip_verify"| Web["hacker-deduct-web (:8443 TLS)<br/>Caddy 2 Static SPA (/srv/hacker-deduct-web)<br/>Health: :8080/healthz"]
```

### 8.2 Deployment Options & `ERR_SSL_PROTOCOL_ERROR` Diagnosis

> [!WARNING]
> **Why `https://hacker-deduction.toniclab.ai` throws `ERR_SSL_PROTOCOL_ERROR` before server deployment**:
> DNS for `hacker-deduction.toniclab.ai` resolves to `129.121.103.43`. That VPS currently runs an existing Caddy proxy (`shootingduel-proxy`) bound to `:80` and `:443` that only contains a site block for `shooting-duel.toniclab.ai`. When a browser sends a TLS `ClientHello` with `SNI = hacker-deduction.toniclab.ai`, Caddy has no matching certificate/site block and aborts the handshake.

#### Option A: Dedicated Server (Host ports 80/443 free)
Uses [docker-compose.yml](../docker-compose.yml) and [deploy/Caddyfile.proxy](../deploy/Caddyfile.proxy):
```bash
cp .env.example .env   # Optional: set GEMINI_API_KEY or OPENAI_API_KEY
docker compose up -d --build
```

#### Option B: Co-Hosting on `129.121.103.43` alongside `shootingduel-proxy`
Uses [docker-compose.cohost.yml](../docker-compose.cohost.yml) and [deploy/Caddyfile.cohost.example](../deploy/Caddyfile.cohost.example) so `hacker-deduct-web` and `hacker-deduct-ws` share the existing Caddy edge on `:80/:443` without port conflicts:
```bash
# 1. Start hacker-deduct-web and hacker-deduct-ws on hacker-deduct-net
docker compose -f docker-compose.cohost.yml up -d --build

# 2. Attach existing front-door Caddy container to hacker-deduct-net
docker network connect hacker-deduct-net shootingduel-proxy

# 3. Append the hacker-deduction.toniclab.ai block from deploy/Caddyfile.cohost.example
#    to the host's front-door Caddyfile, then reload Caddy:
docker exec shootingduel-proxy caddy reload --config /etc/caddy/Caddyfile
```

---

## 9. Automated Test Case Matrix & Verification Commands

### 9.1 Vitest Automated Suite (`npm test` → `vitest run`)

| Suite File | Test Case | What It Asserts |
| :--- | :--- | :--- |
| `src/__tests__/wsFrame.test.ts` | `encodes and decodes unmasked frames cleanly` | Coalesced 7-bit + 16-bit frames (`'hello'`, `'x'.repeat(200)`) fed across fragmented chunks decode identically. |
| `src/__tests__/wsFrame.test.ts` | `unmasks client frames properly` | Masked client frame (`0x81`, `0x80\|len`, 4-byte XOR mask) decodes to exact JSON string. |
| `src/__tests__/worldEvents.test.ts` | `parses RSS 2.0 and Atom items cleanly` | `parseRssXml()` extracts CDATA title, `pubDate`, `link`, and source attribution. |
| `src/__tests__/worldEvents.test.ts` | `synthesizes connected 6-node scenarios with matching GlobalModifier from real headlines` | AI headline maps to `AI_FORENSIC_SURGE`; banking/SWIFT headline maps to `DUAL_VAULT_LOCKDOWN` with 2 `VAULT` nodes. |
| `src/__tests__/worldEvents.test.ts` | `validates all built-in fallback scenarios have bidirectional or reachable graphs and vaults` | Every scenario in `FALLBACK_SCENARIOS` has `>=6` nodes, valid connection IDs, and at least 1 `VAULT`. |
| `src/__tests__/heistEngine.test.ts` | `enforces perspective filtering so Hackers cannot see Undercover identities or hidden honeypots` | `buildPlayerView()` strips Undercover `revealedRole` and `plantedHoneypotBy` from Hackers while keeping them visible to Undercovers. |
| `src/__tests__/heistEngine.test.ts` | `reveals spoofed logs only after VERIFY and lists real proxies on SNIFF` | `SPOOF` hides `isChecksumMismatch` until `VERIFY` runs; `SNIFF` returns actual 15s visitors (`p1`, `p4`) excluding framed victim (`p2`). |
| `src/__tests__/heistEngine.test.ts` | `triggers EMERGENCY_AUDIT when a Hacker trips a Honeypot and lets Hackers win by voting out the mole` | Armed `HONEYPOT` triggers on `BREACH` (`traceProgress >= 18`, `EMERGENCY_AUDIT`); voting out `p4` ends match with `winner === 'HACKER'`. |
| `src/__tests__/heistEngine.test.ts` | `gives UNDERCOVER victory when traceProgress reaches 100%` | `tickRoom()` pushes `traceProgress` over `100` and transitions to `GAME_OVER` (`winner === 'UNDERCOVER'`). |
| `src/__tests__/tutorialController.test.ts` | `progresses cleanly through Chapter 1 (Hacker forensics & audit vote)` | Exercises all 5 Chapter 1 steps: UI toggle → `CONNECT`/`SCAN` → `BREACH`/`EXFIL` → `VERIFY`/`SNIFF` → `PIN_LOG`/`CALL_AUDIT`/vote `PROXY-02`. |
| `src/__tests__/tutorialController.test.ts` | `progresses cleanly through Chapter 2 (Undercover honeypot, spoof & evidence)` | Exercises Steps 6–7: `HONEYPOT` (`traceProgress = 83`) → `SPOOF` + `EVIDENCE` (`traceProgress = 100`, `completed = true`). |

### 9.2 Verification Commands

```bash
# 1. Unit tests & strict TypeScript + Vite production build
npm test
npm run build

# 2. Standalone Node 22 backend smoke test
WS_PORT=18788 HEALTH_PORT=18081 node -e "import('./server/wsServer.mjs').then(async ({ startStandaloneServer }) => { const s = await startStandaloneServer(); const h = await fetch('http://127.0.0.1:18081/healthz'); const api = await fetch('http://127.0.0.1:18788/api/scenarios'); console.log(h.status, api.status); await s.stop(); })"

# 3. Post-deploy live HTTPS verification
curl -fsS -I https://hacker-deduction.toniclab.ai
curl -fsS https://hacker-deduction.toniclab.ai/api/health
curl -fsS https://hacker-deduction.toniclab.ai/api/scenarios | head -c 400
```
