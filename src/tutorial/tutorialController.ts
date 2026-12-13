import type {
  ActionType,
  ChatMessage,
  NetworkNodeView,
  PlayerMatchView,
  UIMode,
} from '../shared/protocol';

export interface TutorialStepSpec {
  stepNumber: number;
  totalSteps: number;
  chapter: 1 | 2;
  chapterTitle: string;
  title: string;
  instruction: string;
  hint: string;
  expectedSummary: string;
}

export interface TutorialSession {
  chapter: 1 | 2;
  stepIndex: number;
  hasSwitchedUiMode: boolean;
  didConnect: boolean;
  didScan: boolean;
  didBreach: boolean;
  didExfil: boolean;
  didVerify: boolean;
  didSniff: boolean;
  didPin: boolean;
  didCiteChat: boolean;
  didHoneypot: boolean;
  didSpoof: boolean;
  didEvidence: boolean;
  completed: boolean;
  view: PlayerMatchView;
}

const TUTORIAL_STORAGE_KEY = 'hacker_deduct_tutorial_completed_v1';

export function hasCompletedTutorial(): boolean {
  try {
    return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTutorialCompleted(): void {
  try {
    window.localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

const TUTORIAL_SCENARIO = {
  id: 'tutorial-bgp-sandbox',
  realHeadline: 'Global Cloud Routing Anomaly Exposes Emergency Maintenance Window (Training Sim)',
  realSource: 'ZERO-DAY ACADEMY // 實戰訓練沙盒',
  publishedAt: '2026-12-13T22:00:00Z',
  isLiveRss: false,
  isLlmGenerated: false,
  codename: 'OP: TUTORIAL_SANDBOX',
  targetOrg: 'AetherCloud 教學靶場',
  briefing: '這是新進特工的模擬沙盒。你將體驗黑客滲透與鑑識，以及執法臥底設陷阱與嫁禍的雙重角度。',
  modifier: {
    type: 'ZERO_DAY_STORM' as const,
    label: '實戰教學沙盒',
    description: '冷卻大幅縮短，讓你順暢練習雙介面操作、校驗鑑識與蜜罐反制。',
  },
  nodes: [
    {
      id: 'tut-gw',
      name: '邊緣 BGP 閘道',
      subnet: '10.10.0.1/24',
      kind: 'GATEWAY' as const,
      x: 18,
      y: 50,
      connections: ['tut-relay', 'tut-vault'],
      classifiedIntel: '起點閘道已預先破防。',
    },
    {
      id: 'tut-relay',
      name: '監控中繼站',
      subnet: '10.10.20.4/24',
      kind: 'RELAY' as const,
      x: 50,
      y: 26,
      connections: ['tut-gw', 'tut-vault'],
      classifiedIntel: '發現有人企圖在系統日誌動手腳。',
    },
    {
      id: 'tut-vault',
      name: '根憑證核心金庫',
      subnet: '10.10.99.254/24',
      kind: 'VAULT' as const,
      x: 82,
      y: 50,
      connections: ['tut-gw', 'tut-relay'],
      classifiedIntel: '最高價值機密分片所在地，破防達 100% 後即可撤離數據！',
    },
  ],
};

function makeEmptyCooldowns(): Record<ActionType, number> {
  return {
    CONNECT: 0,
    SCAN: 0,
    BREACH: 0,
    EXFIL: 0,
    VERIFY: 0,
    SNIFF: 0,
    SCRUB: 0,
    HONEYPOT: 0,
    SPOOF: 0,
    EVIDENCE: 0,
    THROTTLE: 0,
  };
}

function buildBaseNodes(chapter: 1 | 2): NetworkNodeView[] {
  return [
    {
      ...TUTORIAL_SCENARIO.nodes[0],
      breachProgress: 100,
      isBreached: true,
      hasAnomalySignal: false,
      verifiedAtTick: null,
      classifiedIntel: TUTORIAL_SCENARIO.nodes[0].classifiedIntel,
      plantedHoneypotBy: null,
      logs: [],
    },
    {
      ...TUTORIAL_SCENARIO.nodes[1],
      breachProgress: 50,
      isBreached: false,
      hasAnomalySignal: false,
      verifiedAtTick: null,
      classifiedIntel: null,
      plantedHoneypotBy: null,
      logs: [],
    },
    {
      ...TUTORIAL_SCENARIO.nodes[2],
      breachProgress: chapter === 1 ? 75 : 100,
      isBreached: chapter === 2,
      hasAnomalySignal: false,
      verifiedAtTick: null,
      classifiedIntel: chapter === 2 ? TUTORIAL_SCENARIO.nodes[2].classifiedIntel : null,
      plantedHoneypotBy: null,
      logs:
        chapter === 2
          ? [
              {
                id: 'tut-ch2-crime-1',
                nodeId: 'tut-vault',
                timestampLabel: '22:04:11',
                proxyId: 'PROXY-03',
                actionCode: 'BREACH',
                detail: '目標金庫已被黑客 PROXY-03 攻破防火牆',
                crcDisplay: 'A9F21C',
                isChecksumMismatch: false,
                isScrubbedGap: false,
                pinnedBy: [],
              },
            ]
          : [],
    },
  ];
}

export function createTutorialSession(chapter: 1 | 2 = 1): TutorialSession {
  const isCh1 = chapter === 1;
  const view: PlayerMatchView = {
    roomCode: 'TRAIN',
    phase: 'LIVE_INFILTRATION',
    myPlayerId: 'tut-you',
    myProxyId: 'PROXY-01',
    myRole: isCh1 ? 'HACKER' : 'UNDERCOVER',
    myNodeId: isCh1 ? 'tut-gw' : 'tut-vault',
    exfilProgress: isCh1 ? 24 : 58,
    traceProgress: isCh1 ? 18 : 65,
    timeRemainingSec: 180,
    briefingSecondsRemaining: 0,
    tickCount: 12,
    auditChargesRemaining: 1,
    winner: null,
    winReason: null,
    scenario: TUTORIAL_SCENARIO,
    players: [
      {
        id: 'tut-you',
        callsign: '學員（你）',
        proxyId: 'PROXY-01',
        isBot: false,
        isHost: true,
        alive: true,
        connected: true,
        revealedRole: isCh1 ? 'HACKER' : 'UNDERCOVER',
        votedForProxy: null,
        hasVoted: false,
      },
      {
        id: 'tut-p2',
        callsign: 'Vesper_AI',
        proxyId: 'PROXY-02',
        isBot: true,
        isHost: false,
        alive: true,
        connected: true,
        revealedRole: null,
        votedForProxy: null,
        hasVoted: false,
      },
      {
        id: 'tut-p3',
        callsign: 'CipherFox_AI',
        proxyId: 'PROXY-03',
        isBot: true,
        isHost: false,
        alive: true,
        connected: true,
        revealedRole: null,
        votedForProxy: null,
        hasVoted: false,
      },
      {
        id: 'tut-p4',
        callsign: 'NullPtr_AI',
        proxyId: 'PROXY-04',
        isBot: true,
        isHost: false,
        alive: true,
        connected: true,
        revealedRole: null,
        votedForProxy: null,
        hasVoted: false,
      },
    ],
    nodes: buildBaseNodes(chapter),
    cooldownsRemaining: makeEmptyCooldowns(),
    recentSniffReports: [],
    pinnedLogIds: [],
    chatMessages: [
      {
        id: 'tut-sys-1',
        senderProxy: 'SYSTEM',
        senderName: 'ACADEMY_AI',
        isSystem: true,
        text: isCh1
          ? '歡迎進入第一章【黑客滲透與鑑識】：請依照上方綠色戰術導引完成實戰演練！'
          : '歡迎進入第二章【執法臥底與反制】：你潛伏在黑客團夥中，請依上方導引設局抓捕全場！',
        createdAt: Date.now(),
      },
    ],
    actionFeed: [isCh1 ? '教學沙盒啟動：第一章（黑客視角）' : '教學沙盒啟動：第二章（執法臥底視角）'],
    audit: null,
    debriefLedger: null,
    isTutorial: true,
  };

  return {
    chapter,
    stepIndex: isCh1 ? 0 : 5,
    hasSwitchedUiMode: false,
    didConnect: false,
    didScan: false,
    didBreach: false,
    didExfil: false,
    didVerify: false,
    didSniff: false,
    didPin: false,
    didCiteChat: false,
    didHoneypot: false,
    didSpoof: false,
    didEvidence: false,
    completed: false,
    view,
  };
}

export function getCurrentTutorialStep(session: TutorialSession): TutorialStepSpec {
  const steps: TutorialStepSpec[] = [
    {
      stepNumber: 1,
      totalSteps: 7,
      chapter: 1,
      chapterTitle: '第一章：黑客破防與反嫁禍鑑識',
      title: '1/7 · 認識介面與切換雙模式',
      instruction:
        '頂部有兩條進度條：【數據撤離 EXFIL】達 100% 黑客勝，【執法追蹤 TRACE】達 100% 臥底勝。請先點擊頂部的「Mode 1: WebOS ⇄ Mode 2: 戰術卡牌」切換按鈕體驗兩種操作風格！',
      hint: '在右上角找到「WebOS 桌面 / 戰術卡牌」切換按鈕並點一下。',
      expectedSummary: '切換操作介面模式',
    },
    {
      stepNumber: 2,
      totalSteps: 7,
      chapter: 1,
      chapterTitle: '第一章：黑客破防與反嫁禍鑑識',
      title: '2/7 · 潛入核心金庫與掃描',
      instruction:
        '請點擊（或輸入 connect tut-vault）跳轉至「根憑證核心金庫」，接著執行一次【漏洞掃描 (scan)】，確認金庫目前的安全狀態。',
      hint: '先選取「根憑證核心金庫」，再點「漏洞掃描」或輸入 scan。',
      expectedSummary: '連線至根憑證核心金庫並執行 scan',
    },
    {
      stepNumber: 3,
      totalSteps: 7,
      chapter: 1,
      chapterTitle: '第一章：黑客破防與反嫁禍鑑識',
      title: '3/7 · 攻破防火牆並撤離機密',
      instruction:
        '金庫目前破防度 75%！請執行【滲透破防 (breach)】將防火牆推到 100%，再執行【數據撤離 (exfil)】搶下加密分片！',
      hint: '依序點擊或輸入 breach，完成後再執行 exfil。',
      expectedSummary: '完成 breach 與 exfil',
    },
    {
      stepNumber: 4,
      totalSteps: 7,
      chapter: 1,
      chapterTitle: '第一章：黑客破防與反嫁禍鑑識',
      title: '4/7 · 揪出嫁禍與嗅探在場真兇',
      instruction:
        '警報！剛才有人在金庫偽造了一筆署名你（PROXY-01）的洩密 Log 企圖嫁禍給你！請立刻執行【校驗鑑識 (verify)】揭穿偽造破綻，再執行【子網嗅探 (sniff)】查看誰在場！',
      hint: '執行 verify 後，Log 會亮起紅色 CHECKSUM_MISMATCH；接著執行 sniff 看誰和你在同一節點。',
      expectedSummary: '執行 verify 與 sniff 反查真兇',
    },
    {
      stepNumber: 5,
      totalSteps: 7,
      chapter: 1,
      chapterTitle: '第一章：黑客破防與反嫁禍鑑識',
      title: '5/7 · 釘選證據並投票斷線臥底',
      instruction:
        '嗅探證實只有 PROXY-02 曾和你同時駐留金庫！請釘選該筆異常 Log（點擊「釘選證據」），按下頂部紅色【! 緊急暗網審查】，並在會議中投票將 PROXY-02 斷線！',
      hint: '釘選紅色異常 Log -> 點擊頂部「緊急暗網審查」 -> 投票給 PROXY-02。',
      expectedSummary: '釘選證據、召開會議並投票給 PROXY-02',
    },
    {
      stepNumber: 6,
      totalSteps: 7,
      chapter: 2,
      chapterTitle: '第二章：執法臥底設陷與嫁禍',
      title: '6/7 · 暗中佈置執法蜜罐陷阱',
      instruction:
        '角色切換！現在你是潛伏在團夥中的【執法臥底 PROXY-01】。你目前在已攻破的金庫中，請施放專屬技能【蜜罐陷阱 (honeypot)】，等待自投羅網的黑客！',
      hint: '點擊或輸入 honeypot（只有臥底看得到節點上的紅色蜜罐標記）。',
      expectedSummary: '佈置 honeypot 陷阱',
    },
    {
      stepNumber: 7,
      totalSteps: 7,
      chapter: 2,
      chapterTitle: '第二章：執法臥底設陷與嫁禍',
      title: '7/7 · 嫁禍他人並上傳犯罪鐵證',
      instruction:
        '目標黑客已踩中蜜罐使追蹤飆升至 83%！現在請對黑客 PROXY-03 施放【跳板嫁禍 (spoof)】，接著執行【犯罪取證 (evidence)】上傳封包，讓執法追蹤直衝 100% 完成收網！',
      hint: '選擇目標 PROXY-03 執行 spoof，再執行 evidence！',
      expectedSummary: '執行 spoof 與 evidence 完成收網',
    },
  ];
  return steps[Math.min(session.stepIndex, steps.length - 1)];
}

export function handleTutorialUiModeToggle(session: TutorialSession, _nextMode: UIMode): TutorialSession {
  const next = structuredClone(session);
  next.hasSwitchedUiMode = true;
  if (next.stepIndex === 0) {
    next.stepIndex = 1;
    next.view.actionFeed.unshift('✔ 完成步驟 1：已體驗雙介面切換！');
  }
  return next;
}

export function handleTutorialAction(
  session: TutorialSession,
  action: ActionType,
  params: { targetNodeId?: string; targetProxyId?: string } = {}
): { session: TutorialSession; ok: boolean; message: string } {
  const next = structuredClone(session);
  const view = next.view;
  const currentNode = view.nodes.find((n) => n.id === view.myNodeId)!;

  if (action === 'CONNECT') {
    const target = view.nodes.find((n) => n.id === params.targetNodeId);
    if (!target) return { session: next, ok: false, message: '請選擇目標節點。' };
    view.myNodeId = target.id;
    if (next.stepIndex === 1 && target.id === 'tut-vault') {
      next.didConnect = true;
    }
    return { session: next, ok: true, message: `已連線至 ${target.name}。` };
  }

  if (action === 'SCAN') {
    if (next.stepIndex === 1 && view.myNodeId !== 'tut-vault') {
      return { session: next, ok: false, message: '導引提示：請先移動到「根憑證核心金庫」再掃描！' };
    }
    next.didScan = true;
    if (next.stepIndex === 1 && next.didConnect) {
      next.stepIndex = 2;
    }
    return {
      session: next,
      ok: true,
      message: `[SCAN ${currentNode.name}] 破防度 ${currentNode.breachProgress}%｜無蜜罐警報。`,
    };
  }

  if (action === 'BREACH') {
    if (currentNode.id !== 'tut-vault') {
      return { session: next, ok: false, message: '請先切換至「根憑證核心金庫」。' };
    }
    currentNode.breachProgress = 100;
    currentNode.isBreached = true;
    currentNode.classifiedIntel = TUTORIAL_SCENARIO.nodes[2].classifiedIntel;
    currentNode.logs.unshift({
      id: 'tut-breach-1',
      nodeId: currentNode.id,
      timestampLabel: '22:02:15',
      proxyId: 'PROXY-01',
      actionCode: 'BREACH',
      detail: '成功攻破根憑證核心金庫防火牆 (100%)',
      crcDisplay: '4C91E0',
      isChecksumMismatch: false,
      isScrubbedGap: false,
      pinnedBy: [],
    });
    next.didBreach = true;
    return { session: next, ok: true, message: '金庫防火牆已 100% 攻破！現在請執行 exfil 撤離數據。' };
  }

  if (action === 'EXFIL') {
    if (!currentNode.isBreached) {
      return { session: next, ok: false, message: '金庫尚未破防至 100%，請先執行 breach！' };
    }
    view.exfilProgress = Math.min(100, view.exfilProgress + 16);
    currentNode.logs.unshift({
      id: 'tut-exfil-1',
      nodeId: currentNode.id,
      timestampLabel: '22:02:22',
      proxyId: 'PROXY-01',
      actionCode: 'EXFIL',
      detail: '成功抽取核心機密分片 (+16%)',
      crcDisplay: '8B2D11',
      isChecksumMismatch: false,
      isScrubbedGap: false,
      pinnedBy: [],
    });
    next.didExfil = true;

    // Trigger spoofed frame event for Step 4!
    if (next.stepIndex === 2) {
      currentNode.logs.unshift({
        id: 'tut-spoof-trap',
        nodeId: currentNode.id,
        timestampLabel: '22:02:24',
        proxyId: 'PROXY-01',
        actionCode: 'OUTBOUND_LEAK',
        detail: '偵測到 PROXY-01 向執法特徵庫回傳異常握手封包',
        crcDisplay: 'BAD77F',
        isChecksumMismatch: false, // Revealed only after VERIFY!
        isScrubbedGap: false,
        pinnedBy: [],
      });
      view.traceProgress += 8;
      view.actionFeed.unshift('⚠ 警報：有人偽造你的代號在金庫寫入洩密 Log！');
      next.stepIndex = 3;
    }
    return { session: next, ok: true, message: '數據撤離 +16%！注意：有人剛才偽造了你的 Log！' };
  }

  if (action === 'VERIFY') {
    currentNode.verifiedAtTick = view.tickCount;
    const targetLog = currentNode.logs.find((l) => l.id === 'tut-spoof-trap');
    if (targetLog) targetLog.isChecksumMismatch = true;
    next.didVerify = true;
    if (next.stepIndex === 3 && next.didSniff) {
      next.stepIndex = 4;
    }
    return {
      session: next,
      ok: true,
      message: '⚠ 鑑識揭露：tut-spoof-trap 的雜湊值異常 (CHECKSUM_MISMATCH)！確屬他人偽造嫁禍！',
    };
  }

  if (action === 'SNIFF') {
    const report = {
      id: `tut-sniff-${Date.now()}`,
      nodeId: currentNode.id,
      nodeName: currentNode.name,
      tick: view.tickCount,
      observedProxies: ['PROXY-01', 'PROXY-02'],
      note: '過去 15s 曾駐留金庫的真實跳板：PROXY-01 (你), PROXY-02 (Vesper_AI)',
    };
    view.recentSniffReports.unshift(report);
    next.didSniff = true;
    if (next.stepIndex === 3 && next.didVerify) {
      next.stepIndex = 4;
    }
    return { session: next, ok: true, message: report.note };
  }

  if (action === 'HONEYPOT') {
    if (next.chapter !== 2) {
      return { session: next, ok: false, message: '僅執法臥底可使用蜜罐陷阱。' };
    }
    currentNode.plantedHoneypotBy = 'PROXY-01';
    next.didHoneypot = true;
    // Simulate AI Hacker immediately tripping the honeypot
    view.traceProgress = 83;
    currentNode.plantedHoneypotBy = null;
    currentNode.logs.unshift({
      id: 'tut-ch2-honeypot',
      nodeId: currentNode.id,
      timestampLabel: '22:04:20',
      proxyId: 'PROXY-03',
      actionCode: 'HONEYPOT_TRIPPED',
      detail: '黑客 PROXY-03 踩中執法蜜罐！執法追蹤 +18% -> 83%',
      crcDisplay: 'F00D99',
      isChecksumMismatch: false,
      isScrubbedGap: false,
      pinnedBy: [],
    });
    view.actionFeed.unshift('🎯 PROXY-03 踩中你的蜜罐陷阱！追蹤進度躍升至 83%');
    if (next.stepIndex === 5) next.stepIndex = 6;
    return { session: next, ok: true, message: '🎯 命中目標！PROXY-03 剛才踩中蜜罐，追蹤進度達到 83%！' };
  }

  if (action === 'SPOOF') {
    if (next.chapter !== 2) {
      return { session: next, ok: false, message: '僅執法臥底可使用跳板嫁禍。' };
    }
    const target = params.targetProxyId || 'PROXY-03';
    currentNode.logs.unshift({
      id: `tut-ch2-spoof-${Date.now()}`,
      nodeId: currentNode.id,
      timestampLabel: '22:04:28',
      proxyId: target,
      actionCode: 'OUTBOUND_LEAK',
      detail: `偽造 ${target} 的異常外連封包以混淆黑客視聽`,
      crcDisplay: 'DEADB0',
      isChecksumMismatch: false,
      isScrubbedGap: false,
      pinnedBy: [],
    });
    next.didSpoof = true;
    if (next.didEvidence && next.stepIndex === 6) {
      return finishChapter2(next);
    }
    return { session: next, ok: true, message: `已成功嫁禍給 ${target}！請接著執行 evidence 上傳犯罪鐵證。` };
  }

  if (action === 'EVIDENCE') {
    if (next.chapter !== 2) {
      return { session: next, ok: false, message: '僅執法臥底可使用犯罪取證。' };
    }
    next.didEvidence = true;
    view.traceProgress = Math.min(100, view.traceProgress + 17);
    currentNode.logs.unshift({
      id: `tut-ch2-evid-${Date.now()}`,
      nodeId: currentNode.id,
      timestampLabel: '22:04:32',
      proxyId: 'ENCRYPTED_RELAY',
      actionCode: 'OUTBOUND_PING',
      detail: '已將金庫內黑客犯罪封包暗中上傳至特勤網安中心',
      crcDisplay: 'CAFE12',
      isChecksumMismatch: false,
      isScrubbedGap: false,
      pinnedBy: [],
    });
    if (next.didSpoof) {
      return finishChapter2(next);
    }
    return { session: next, ok: true, message: '已上傳犯罪封包！請再執行一次 spoof 嫁禍給 PROXY-03 即完成特訓！' };
  }

  return { session: next, ok: false, message: '本步驟暫不需要該指令，請參考上方導引提示。' };
}

function finishChapter2(next: TutorialSession): { session: TutorialSession; ok: boolean; message: string } {
  next.view.traceProgress = 100;
  next.view.phase = 'GAME_OVER';
  next.view.winner = 'UNDERCOVER';
  next.view.winReason = '🎓 新手教學全兩章通關完成！執法臥底追蹤進度達 100% 收網成功。';
  next.completed = true;
  markTutorialCompleted();
  return { session: next, ok: true, message: '🎓 恭喜完成全部新手實戰教學！' };
}

export function handleTutorialPinLog(session: TutorialSession, logId: string): TutorialSession {
  const next = structuredClone(session);
  for (const node of next.view.nodes) {
    const log = node.logs.find((l) => l.id === logId);
    if (log && !log.pinnedBy.includes('PROXY-01')) {
      log.pinnedBy.push('PROXY-01');
    }
  }
  if (!next.view.pinnedLogIds.includes(logId)) {
    next.view.pinnedLogIds.push(logId);
  }
  next.didPin = true;
  return next;
}

export function handleTutorialCallAudit(session: TutorialSession): { session: TutorialSession; ok: boolean; message: string } {
  const next = structuredClone(session);
  if (next.chapter === 1 && next.stepIndex < 4) {
    return {
      session: next,
      ok: false,
      message: '請先完成鑑識 (verify) 與子網嗅探 (sniff)，掌握證據再召開會議！',
    };
  }
  next.view.phase = 'EMERGENCY_AUDIT';
  next.view.audit = {
    triggeredByProxy: 'PROXY-01',
    reason: '發現偽造 Log 破綻與子網嗅探鐵證，召開緊急暗網審查！',
    alarmNodeId: 'tut-vault',
    secondsRemaining: 60,
    votesByProxy: {},
    lastEliminatedProxy: null,
    lastEliminatedRole: null,
  };
  const autoMsgs: ChatMessage[] = [
    {
      id: 'tut-audit-m1',
      senderProxy: 'PROXY-02',
      senderName: 'Vesper_AI',
      isSystem: false,
      text: '剛才好像是 PROXY-01 自己在金庫操作吧？怎麼還反咬一口？',
      createdAt: Date.now(),
    },
    {
      id: 'tut-audit-m2',
      senderProxy: 'PROXY-03',
      senderName: 'CipherFox_AI',
      isSystem: false,
      text: '誰有 verify 校驗異常或 sniff 目擊證據？快貼出來讓我們投票！',
      createdAt: Date.now() + 10,
    },
  ];
  next.view.chatMessages.push(...autoMsgs);
  return { session: next, ok: true, message: '已召開緊急暗網審查！' };
}

export function handleTutorialChat(
  session: TutorialSession,
  text: string,
  citedLogId?: string
): TutorialSession {
  const next = structuredClone(session);
  let citedLog;
  if (citedLogId) {
    for (const node of next.view.nodes) {
      const l = node.logs.find((entry) => entry.id === citedLogId);
      if (l) {
        citedLog = {
          logId: l.id,
          nodeId: node.id,
          summary: `[${l.timestampLabel}] ${l.proxyId} @ ${node.name}: ${l.actionCode}${l.isChecksumMismatch ? ' [⚠校驗異常]' : ''}`,
        };
      }
    }
  }
  next.view.chatMessages.push({
    id: `tut-chat-${Date.now()}`,
    senderProxy: 'PROXY-01',
    senderName: '學員（你）',
    isSystem: false,
    text: text || '請看我釘選的異常 Log 證據！',
    citedLog,
    createdAt: Date.now(),
  });
  next.didCiteChat = true;
  return next;
}

export function handleTutorialVote(
  session: TutorialSession,
  voteTargetProxy: string | 'SKIP'
): { session: TutorialSession; ok: boolean; message: string } {
  const next = structuredClone(session);
  if (voteTargetProxy !== 'PROXY-02') {
    return {
      session: next,
      ok: false,
      message: '提示：透過 sniff 你看到剛才與你同在金庫的只有 PROXY-02，請投票將 PROXY-02 斷線！',
    };
  }
  const p2 = next.view.players.find((p) => p.proxyId === 'PROXY-02');
  if (p2) {
    p2.alive = false;
    p2.revealedRole = 'UNDERCOVER';
  }
  next.view.phase = 'GAME_OVER';
  next.view.winner = 'HACKER';
  next.view.winReason = '✔ 第一章破關！你成功用 verify + sniff 識破嫁禍並斷線唯一臥底 PROXY-02！';
  next.view.audit = null;
  return { session: next, ok: true, message: '✔ 成功斷線臥底 PROXY-02！準備好切換至第二章扮演臥底嗎？' };
}
