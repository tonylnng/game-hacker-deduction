export type Role = 'HACKER' | 'UNDERCOVER';
export type UIMode = 'WEBOS' | 'TACTICAL';
export type MatchPhase =
  | 'LOBBY'
  | 'BRIEFING'
  | 'LIVE_INFILTRATION'
  | 'EMERGENCY_AUDIT'
  | 'GAME_OVER';

export type GlobalModifierType =
  | 'ZERO_DAY_STORM'
  | 'CABLE_LATENCY_DRIFT'
  | 'DUAL_VAULT_LOCKDOWN'
  | 'AI_FORENSIC_SURGE';

export type ActionType =
  | 'CONNECT'
  | 'SCAN'
  | 'BREACH'
  | 'EXFIL'
  | 'VERIFY'
  | 'SNIFF'
  | 'SCRUB'
  | 'HONEYPOT'
  | 'SPOOF'
  | 'EVIDENCE'
  | 'THROTTLE';

export type NodeKind = 'GATEWAY' | 'RELAY' | 'DATABASE' | 'VAULT';

export interface ScenarioNodeTemplate {
  id: string;
  name: string;
  subnet: string;
  kind: NodeKind;
  x: number;
  y: number;
  connections: string[];
  classifiedIntel: string;
}

export interface WorldCrisisScenario {
  id: string;
  realHeadline: string;
  realSource: string;
  publishedAt: string;
  isLiveRss: boolean;
  isLlmGenerated: boolean;
  codename: string;
  targetOrg: string;
  briefing: string;
  modifier: {
    type: GlobalModifierType;
    label: string;
    description: string;
  };
  nodes: ScenarioNodeTemplate[];
}

export interface NodeLogEntry {
  id: string;
  nodeId: string;
  timestampLabel: string;
  proxyId: string;
  actionCode: string;
  detail: string;
  crcDisplay: string;
  /** Only becomes true/visible on client after VERIFY has been run on this node */
  isChecksumMismatch: boolean;
  isScrubbedGap: boolean;
  pinnedBy: string[];
}

export interface NetworkNodeView {
  id: string;
  name: string;
  subnet: string;
  kind: NodeKind;
  x: number;
  y: number;
  connections: string[];
  breachProgress: number;
  isBreached: boolean;
  hasAnomalySignal: boolean;
  verifiedAtTick: number | null;
  classifiedIntel: string | null;
  /** Visible ONLY to Undercover players (or in GAME_OVER debrief) */
  plantedHoneypotBy: string | null;
  logs: NodeLogEntry[];
}

export interface SniffReport {
  id: string;
  nodeId: string;
  nodeName: string;
  tick: number;
  observedProxies: string[];
  note: string;
}

export interface ChatMessage {
  id: string;
  senderProxy: string;
  senderName: string;
  isSystem: boolean;
  text: string;
  citedLog?: {
    logId: string;
    nodeId: string;
    summary: string;
  };
  createdAt: number;
}

export interface PlayerPublicView {
  id: string;
  callsign: string;
  proxyId: string;
  isBot: boolean;
  isHost: boolean;
  alive: boolean;
  connected: boolean;
  /** Only populated for self, fellow Undercovers (when self is Undercover), or GAME_OVER */
  revealedRole: Role | null;
  votedForProxy: string | null;
  hasVoted: boolean;
}

export interface AuditStateView {
  triggeredByProxy: string;
  reason: string;
  alarmNodeId: string | null;
  secondsRemaining: number;
  votesByProxy: Record<string, string | 'SKIP'>;
  lastEliminatedProxy: string | null;
  lastEliminatedRole: Role | null;
}

export interface DebriefEntry {
  tick: number;
  proxyId: string;
  trueActorProxy: string;
  actionCode: string;
  nodeId: string;
  note: string;
}

export interface PlayerMatchView {
  roomCode: string;
  phase: MatchPhase;
  myPlayerId: string;
  myProxyId: string;
  myRole: Role | null;
  myNodeId: string;
  exfilProgress: number;
  traceProgress: number;
  timeRemainingSec: number;
  briefingSecondsRemaining: number;
  tickCount: number;
  auditChargesRemaining: number;
  winner: Role | null;
  winReason: string | null;
  scenario: WorldCrisisScenario;
  players: PlayerPublicView[];
  nodes: NetworkNodeView[];
  cooldownsRemaining: Record<ActionType, number>;
  recentSniffReports: SniffReport[];
  pinnedLogIds: string[];
  chatMessages: ChatMessage[];
  actionFeed: string[];
  audit: AuditStateView | null;
  /** Only populated during GAME_OVER */
  debriefLedger: DebriefEntry[] | null;
  isTutorial?: boolean;
}

export interface ClientToServerMessage {
  type:
    | 'CREATE_ROOM'
    | 'JOIN_ROOM'
    | 'LEAVE_ROOM'
    | 'ADD_BOT'
    | 'REMOVE_BOT'
    | 'SELECT_SCENARIO'
    | 'START_MATCH'
    | 'EXECUTE_ACTION'
    | 'PIN_LOG'
    | 'CALL_AUDIT'
    | 'SEND_CHAT'
    | 'CAST_VOTE'
    | 'RETURN_LOBBY'
    | 'PING';
  roomCode?: string;
  callsign?: string;
  scenarioId?: string;
  customScenario?: WorldCrisisScenario;
  action?: ActionType;
  targetNodeId?: string;
  targetProxyId?: string;
  targetLogId?: string;
  logId?: string;
  text?: string;
  citedLogId?: string;
  voteTargetProxy?: string | 'SKIP';
}

export interface ServerToClientMessage {
  type: 'WELCOME' | 'MATCH_STATE' | 'ACTION_FEEDBACK' | 'ERROR' | 'PONG';
  playerId?: string;
  state?: PlayerMatchView;
  ok?: boolean;
  message?: string;
}

export interface ActionDefinition {
  type: ActionType;
  cliCommand: string;
  cardTitle: string;
  shortDesc: string;
  cooldownSec: number;
  undercoverOnly: boolean;
  requiresTargetProxy?: boolean;
  requiresTargetLog?: boolean;
  requiresTargetNode?: boolean;
}

export const ACTION_CATALOG: Record<ActionType, ActionDefinition> = {
  CONNECT: {
    type: 'CONNECT',
    cliCommand: 'connect',
    cardTitle: '跳板切換',
    shortDesc: '連線至目標節點（留下 15s 子網駐留痕跡）',
    cooldownSec: 2,
    undercoverOnly: false,
    requiresTargetNode: true,
  },
  SCAN: {
    type: 'SCAN',
    cliCommand: 'scan',
    cardTitle: '漏洞掃描',
    shortDesc: '探測當前節點防火牆與異常高負載訊號',
    cooldownSec: 4,
    undercoverOnly: false,
  },
  BREACH: {
    type: 'BREACH',
    cliCommand: 'breach',
    cardTitle: '滲透破防',
    shortDesc: '推進當前節點破防度 +25%，寫入 [BREACH] Log',
    cooldownSec: 5,
    undercoverOnly: false,
  },
  EXFIL: {
    type: 'EXFIL',
    cliCommand: 'exfil',
    cardTitle: '數據撤離',
    shortDesc: '於已破防核心節點抽取機密，全域撤離 +12%',
    cooldownSec: 6,
    undercoverOnly: false,
  },
  VERIFY: {
    type: 'VERIFY',
    cliCommand: 'verify',
    cardTitle: '校驗鑑識',
    shortDesc: '掃描當前節點 Log 雜湊，揭露偽造或刪改破綻',
    cooldownSec: 10,
    undercoverOnly: false,
  },
  SNIFF: {
    type: 'SNIFF',
    cliCommand: 'sniff',
    cardTitle: '子網嗅探',
    shortDesc: '列出過去 15s 內曾連線此節點的真實跳板代號',
    cooldownSec: 12,
    undercoverOnly: false,
  },
  SCRUB: {
    type: 'SCRUB',
    cliCommand: 'scrub',
    cardTitle: '日誌粉碎',
    shortDesc: '抹除指定 Log 代號（經 verify 會露餡 [SCRUBBED]）',
    cooldownSec: 14,
    undercoverOnly: false,
    requiresTargetLog: true,
  },
  HONEYPOT: {
    type: 'HONEYPOT',
    cliCommand: 'honeypot',
    cardTitle: '蜜罐陷阱',
    shortDesc: '暗中佈置執法蜜罐；下一位黑客操作即引爆警報 +18% 追蹤',
    cooldownSec: 18,
    undercoverOnly: true,
  },
  SPOOF: {
    type: 'SPOOF',
    cliCommand: 'spoof',
    cardTitle: '跳板嫁禍',
    shortDesc: '偽造指定跳板的可疑破壞 Log（未鑑識前與真 Log 無異）',
    cooldownSec: 16,
    undercoverOnly: true,
    requiresTargetProxy: true,
  },
  EVIDENCE: {
    type: 'EVIDENCE',
    cliCommand: 'evidence',
    cardTitle: '犯罪取證',
    shortDesc: '暗中上傳同節點近期犯罪封包，全域追蹤 +11%',
    cooldownSec: 14,
    undercoverOnly: true,
  },
  THROTTLE: {
    type: 'THROTTLE',
    cliCommand: 'throttle',
    cardTitle: '暗中降速',
    shortDesc: '表面掩護實則倒扣節點破防 -15%，追蹤 +4%',
    cooldownSec: 10,
    undercoverOnly: true,
  },
};
