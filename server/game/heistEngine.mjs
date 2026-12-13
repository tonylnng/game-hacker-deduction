import crypto from 'node:crypto';
import { FALLBACK_SCENARIOS } from '../worldEvents/fallbackScenarios.mjs';

export const ACTION_BASE_COOLDOWN = {
  CONNECT: 2,
  SCAN: 4,
  BREACH: 5,
  EXFIL: 6,
  VERIFY: 10,
  SNIFF: 12,
  SCRUB: 14,
  HONEYPOT: 18,
  SPOOF: 16,
  EVIDENCE: 14,
  THROTTLE: 10,
};

const BOT_CALLSIGNS = [
  'Kestrel',
  'CipherFox',
  'NullPtr',
  'Vesper',
  'ByteWolf',
  'ZeroCool',
  'Phantom_K',
  'NyxRoot',
];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTickTime(tickCount, driftSec = 0) {
  const baseSec = Math.max(0, 120 + tickCount + driftSec);
  const hh = '22';
  const mm = String(Math.floor(baseSec / 60) % 60).padStart(2, '0');
  const ss = String(baseSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function randomCrc(seed) {
  return crypto.createHash('sha1').update(String(seed) + ':' + Math.random()).digest('hex').slice(0, 6).toUpperCase();
}

export function createHeistManager(initialScenarios = FALLBACK_SCENARIOS) {
  /** @type {Map<string, any>} */
  const rooms = new Map();
  let scenarios = [...initialScenarios];

  function setScenarios(nextList) {
    if (Array.isArray(nextList) && nextList.length > 0) {
      scenarios = [...nextList];
    }
  }

  function generateRoomCode() {
    for (let i = 0; i < 60; i++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      if (!rooms.has(code)) return code;
    }
    return String(Date.now()).slice(-4);
  }

  function createPlayerObj({ id, callsign, isBot, isHost }) {
    return {
      id,
      callsign: String(callsign || 'Ghost').trim().slice(0, 18) || 'Ghost',
      proxyId: 'PROXY-00',
      isBot: Boolean(isBot),
      isHost: Boolean(isHost),
      alive: true,
      connected: true,
      role: null,
      nodeId: '',
      cooldownUntilTick: {},
      auditChargesRemaining: 1,
      recentSniffReports: [],
      pinnedLogIds: [],
      votedForProxy: null,
      lastBotActTick: -5,
      lastAuditChatSec: 999,
    };
  }

  function initNodesFromScenario(scenario) {
    return scenario.nodes.map((tpl) => ({
      id: tpl.id,
      name: tpl.name,
      subnet: tpl.subnet,
      kind: tpl.kind,
      x: tpl.x,
      y: tpl.y,
      connections: [...tpl.connections],
      classifiedIntelTemplate: tpl.classifiedIntel,
      breachProgress: tpl.kind === 'GATEWAY' ? 100 : 0,
      isBreached: tpl.kind === 'GATEWAY',
      honeypotBy: null,
      scannedAnomalyRevealed: false,
      verifiedAtTick: null,
      logs: [],
      presenceHistory: [], // { proxyId, tick }
    }));
  }

  function addSystemChat(room, text, citedLog = undefined) {
    room.chatMessages.push({
      id: `msg-${++room.seq}`,
      senderProxy: 'SYSTEM',
      senderName: 'DARKNET_CORE',
      isSystem: true,
      text,
      citedLog,
      createdAt: Date.now(),
    });
    if (room.chatMessages.length > 80) {
      room.chatMessages.shift();
    }
  }

  function pushFeed(room, text) {
    room.actionFeed.unshift(`[T+${room.tickCount}s] ${text}`);
    if (room.actionFeed.length > 30) {
      room.actionFeed.pop();
    }
  }

  function createRoom(hostId, callsign, scenarioId) {
    const code = generateRoomCode();
    const scenario = scenarios.find((s) => s.id === scenarioId) || scenarios[0];
    const host = createPlayerObj({ id: hostId, callsign, isBot: false, isHost: true });
    const room = {
      code,
      phase: 'LOBBY',
      scenario: structuredClone(scenario),
      players: [host],
      nodes: initNodesFromScenario(scenario),
      exfilProgress: 0,
      traceProgress: 0,
      timeRemainingSec: 240,
      briefingSecondsRemaining: 5,
      tickCount: 0,
      winner: null,
      winReason: null,
      chatMessages: [],
      actionFeed: [],
      audit: null,
      debriefLedger: [],
      seq: 0,
    };
    rooms.set(code, room);
    return room;
  }

  function joinRoom(roomCode, playerId, callsign) {
    const room = rooms.get(String(roomCode || '').trim());
    if (!room) return { ok: false, error: '找不到該 4 位數房號。' };
    const existing = room.players.find((p) => p.id === playerId);
    if (existing) {
      existing.connected = true;
      return { ok: true, room };
    }
    if (room.phase !== 'LOBBY') return { ok: false, error: '該房間已在對局中，無法中途加入。' };
    if (room.players.length >= 8) return { ok: false, error: '房間人數已達上限（8 人）。' };

    const player = createPlayerObj({ id: playerId, callsign, isBot: false, isHost: false });
    room.players.push(player);
    return { ok: true, room };
  }

  function leaveRoom(playerId) {
    for (const [code, room] of rooms.entries()) {
      const idx = room.players.findIndex((p) => p.id === playerId);
      if (idx === -1) continue;
      const leaving = room.players[idx];
      if (room.phase === 'LOBBY') {
        room.players.splice(idx, 1);
        if (room.players.filter((p) => !p.isBot).length === 0) {
          rooms.delete(code);
          return null;
        }
        if (leaving.isHost) {
          const nextHuman = room.players.find((p) => !p.isBot) || room.players[0];
          if (nextHuman) nextHuman.isHost = true;
        }
      } else {
        leaving.connected = false;
        if (room.players.filter((p) => !p.isBot && p.connected).length === 0) {
          rooms.delete(code);
          return null;
        }
      }
      return room;
    }
    return null;
  }

  function addBot(roomCode, requesterId) {
    const room = rooms.get(roomCode);
    if (!room) return { ok: false, error: '房間不存在。' };
    const req = room.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return { ok: false, error: '僅房主可新增 AI 玩家。' };
    if (room.phase !== 'LOBBY') return { ok: false, error: '僅可在大廳新增 AI 玩家。' };
    if (room.players.length >= 8) return { ok: false, error: '已達 8 人上限。' };

    const usedNames = new Set(room.players.map((p) => p.callsign));
    const available = BOT_CALLSIGNS.find((name) => !usedNames.has(name)) || `Bot-${room.players.length + 1}`;
    const bot = createPlayerObj({
      id: `bot-${++room.seq}`,
      callsign: available,
      isBot: true,
      isHost: false,
    });
    room.players.push(bot);
    return { ok: true, room };
  }

  function removeBot(roomCode, requesterId) {
    const room = rooms.get(roomCode);
    if (!room) return { ok: false, error: '房間不存在。' };
    const req = room.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return { ok: false, error: '僅房主可移除 AI 玩家。' };
    if (room.phase !== 'LOBBY') return { ok: false, error: '僅可在大廳移除 AI 玩家。' };

    for (let i = room.players.length - 1; i >= 0; i--) {
      if (room.players[i].isBot) {
        room.players.splice(i, 1);
        return { ok: true, room };
      }
    }
    return { ok: false, error: '目前沒有可移除的 AI 玩家。' };
  }

  function selectScenario(roomCode, requesterId, scenarioId, customScenario) {
    const room = rooms.get(roomCode);
    if (!room) return { ok: false, error: '房間不存在。' };
    const req = room.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return { ok: false, error: '僅房主可更換真實事件劇本。' };
    if (room.phase !== 'LOBBY') return { ok: false, error: '僅可在大廳更換劇本。' };

    const target = customScenario || scenarios.find((s) => s.id === scenarioId);
    if (!target) return { ok: false, error: '找不到指定劇本。' };

    room.scenario = structuredClone(target);
    room.nodes = initNodesFromScenario(room.scenario);
    return { ok: true, room };
  }

  function startMatch(roomCode, requesterId, options = {}) {
    const room = rooms.get(roomCode);
    if (!room) return { ok: false, error: '房間不存在。' };
    const req = room.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return { ok: false, error: '僅房主可開始對局。' };
    if (room.phase !== 'LOBBY') return { ok: false, error: '對局已在進行中。' };
    if (room.players.length < 4) {
      return { ok: false, error: '至少需要 4 名玩家（可點擊「+ AI 補位」）才能開局。' };
    }

    room.nodes = initNodesFromScenario(room.scenario);
    const gatewayId = room.nodes[0]?.id || '';
    room.exfilProgress = 0;
    room.traceProgress = 0;
    room.timeRemainingSec = 240;
    room.briefingSecondsRemaining = options.skipBriefing ? 0 : 5;
    room.tickCount = 0;
    room.winner = null;
    room.winReason = null;
    room.chatMessages = [];
    room.actionFeed = [];
    room.audit = null;
    room.debriefLedger = [];

    const undercoverCount = room.players.length >= 6 ? 2 : 1;
    const shuffledIndices = shuffle(room.players.map((_, idx) => idx));
    const undercoverIndices = new Set(
      Array.isArray(options.forceUndercoverIndices)
        ? options.forceUndercoverIndices
        : shuffledIndices.slice(0, undercoverCount)
    );
    const proxyNums = shuffle(room.players.map((_, idx) => `PROXY-0${idx + 1}`));

    room.players.forEach((player, idx) => {
      player.role = undercoverIndices.has(idx) ? 'UNDERCOVER' : 'HACKER';
      player.proxyId = proxyNums[idx];
      player.alive = true;
      player.nodeId = gatewayId;
      player.cooldownUntilTick = {};
      player.auditChargesRemaining = 1;
      player.recentSniffReports = [];
      player.pinnedLogIds = [];
      player.votedForProxy = null;
      player.lastBotActTick = -2;
      player.lastAuditChatSec = 999;
      recordPresence(room, gatewayId, player.proxyId);
    });

    room.phase = room.briefingSecondsRemaining > 0 ? 'BRIEFING' : 'LIVE_INFILTRATION';
    addSystemChat(
      room,
      `任務代號 ${room.scenario.codename} 已啟動！全體成員已通過 ${room.nodes[0]?.name} 潛入。現實事件規則：${room.scenario.modifier.label}。`
    );
    pushFeed(room, `滲透行動開始：目標 ${room.scenario.targetOrg}`);
    return { ok: true, room };
  }

  function recordPresence(room, nodeId, proxyId) {
    const node = room.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    node.presenceHistory.push({ proxyId, tick: room.tickCount });
  }

  function getCooldownRemaining(room, player, actionType) {
    const until = player.cooldownUntilTick[actionType] ?? 0;
    return Math.max(0, until - room.tickCount);
  }

  function computeEffectiveCooldown(room, actionType) {
    let cd = ACTION_BASE_COOLDOWN[actionType] ?? 5;
    const mod = room.scenario.modifier.type;
    if (mod === 'CABLE_LATENCY_DRIFT' && actionType === 'CONNECT') {
      cd += 1;
    }
    if (mod === 'AI_FORENSIC_SURGE' && (actionType === 'VERIFY' || actionType === 'SPOOF')) {
      cd = Math.max(3, Math.floor(cd / 2));
    }
    return cd;
  }

  function appendNodeLog(room, node, { proxyId, trueActorProxy, actionCode, detail, isTampered = false }) {
    const mod = room.scenario.modifier.type;
    const drift = mod === 'CABLE_LATENCY_DRIFT' ? Math.floor(Math.random() * 7) - 3 : 0;
    const log = {
      id: `log-${++room.seq}`,
      nodeId: node.id,
      createdTick: room.tickCount,
      timestampLabel: formatTickTime(room.tickCount, drift),
      proxyId,
      trueActorProxy,
      actionCode,
      detail,
      crcDisplay: randomCrc(`${node.id}:${proxyId}:${room.tickCount}`),
      isTampered,
      isScrubbedGap: false,
      pinnedBy: [],
    };
    node.logs.unshift(log);
    if (node.logs.length > 25) {
      node.logs.pop();
    }
    room.debriefLedger.push({
      tick: room.tickCount,
      proxyId,
      trueActorProxy,
      actionCode,
      nodeId: node.id,
      note: detail,
    });
    return log;
  }

  function checkVictory(room) {
    if (room.phase === 'GAME_OVER') return true;
    const aliveHackers = room.players.filter((p) => p.alive && p.role === 'HACKER').length;
    const aliveUndercovers = room.players.filter((p) => p.alive && p.role === 'UNDERCOVER').length;

    if (room.exfilProgress >= 100) {
      room.phase = 'GAME_OVER';
      room.winner = 'HACKER';
      room.winReason = '機密數據已 100% 撤離至暗網安全節點，黑客團夥成功脫身！';
      return true;
    }
    if (aliveUndercovers === 0) {
      room.phase = 'GAME_OVER';
      room.winner = 'HACKER';
      room.winReason = '所有執法臥底的跳板已被識破並切斷連線，黑客團夥完全掌控網絡！';
      return true;
    }
    if (room.traceProgress >= 100) {
      room.phase = 'GAME_OVER';
      room.winner = 'UNDERCOVER';
      room.winReason = '執法追蹤進度達到 100%！特勤組成功鎖定黑客團夥真實位址並實施收網。';
      return true;
    }
    if (aliveUndercovers >= aliveHackers) {
      room.phase = 'GAME_OVER';
      room.winner = 'UNDERCOVER';
      room.winReason = '黑客陣營減員過重，存活執法臥底已接管過半節點控制權！';
      return true;
    }
    if (room.timeRemainingSec <= 0) {
      room.phase = 'GAME_OVER';
      room.winner = 'UNDERCOVER';
      room.winReason = '行動窗口倒數歸零，目標機構完成緊急封網，執法臥底守住防線！';
      return true;
    }
    return false;
  }

  function triggerEmergencyAudit(room, triggeredByProxy, reason, alarmNodeId = null) {
    if (room.phase !== 'LIVE_INFILTRATION') return;
    room.phase = 'EMERGENCY_AUDIT';
    room.players.forEach((p) => {
      p.votedForProxy = null;
      p.lastAuditChatSec = 45;
    });
    room.audit = {
      triggeredByProxy,
      reason,
      alarmNodeId,
      secondsRemaining: 45,
      votesByProxy: {},
      lastEliminatedProxy: null,
      lastEliminatedRole: null,
    };
    addSystemChat(room, `⚠ 緊急暗網審查啟動！發起者：${triggeredByProxy}｜原因：${reason}`);
    pushFeed(room, `進入緊急暗網審查（${triggeredByProxy}）`);
  }

  function resolveAuditVotes(room) {
    if (room.phase !== 'EMERGENCY_AUDIT' || !room.audit) return;
    const counts = new Map();
    let skipCount = 0;
    for (const p of room.players) {
      if (!p.alive) continue;
      if (!p.votedForProxy || p.votedForProxy === 'SKIP') {
        skipCount += 1;
      } else {
        counts.set(p.votedForProxy, (counts.get(p.votedForProxy) || 0) + 1);
      }
    }

    let topProxy = null;
    let topVotes = 0;
    let isTie = false;
    for (const [proxy, cnt] of counts.entries()) {
      if (cnt > topVotes) {
        topVotes = cnt;
        topProxy = proxy;
        isTie = false;
      } else if (cnt === topVotes && cnt > 0) {
        isTie = true;
      }
    }

    if (!topProxy || isTie || skipCount >= topVotes) {
      const msg = isTie ? '票數平手，無人被切斷連線。' : '多數選擇暫不斷線，繼續滲透行動。';
      addSystemChat(room, `投票結果：${msg}`);
      pushFeed(room, `審查結束：${msg}`);
      room.audit = null;
      room.phase = 'LIVE_INFILTRATION';
      return;
    }

    const victim = room.players.find((p) => p.proxyId === topProxy && p.alive);
    if (victim) {
      victim.alive = false;
      room.audit.lastEliminatedProxy = victim.proxyId;
      room.audit.lastEliminatedRole = victim.role;
      const roleLabel = victim.role === 'UNDERCOVER' ? '【執法臥底】' : '【黑客隊友】';
      addSystemChat(room, `已切斷 ${victim.proxyId}（${victim.callsign}）連線！真實身份為 ${roleLabel}。`);
      pushFeed(room, `${victim.proxyId} 被切斷連線（${roleLabel}）`);
    }

    room.audit = null;
    room.phase = 'LIVE_INFILTRATION';
    checkVictory(room);
  }

  function executeAction(roomCode, playerId, payload) {
    const room = rooms.get(roomCode);
    if (!room) return { ok: false, message: '房間不存在。' };
    if (room.phase !== 'LIVE_INFILTRATION') {
      return { ok: false, message: '目前階段無法執行節點操作。' };
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.alive) {
      return { ok: false, message: '你的連線已被切斷，目前僅可觀戰。' };
    }

    const action = payload.action;
    if (!ACTION_BASE_COOLDOWN[action]) {
      return { ok: false, message: `未知指令：${action}` };
    }

    const undercoverOnly = ['HONEYPOT', 'SPOOF', 'EVIDENCE', 'THROTTLE'].includes(action);
    if (undercoverOnly && player.role !== 'UNDERCOVER') {
      return { ok: false, message: '權限不足：僅執法臥底可使用該特勤技能。' };
    }

    const cdLeft = getCooldownRemaining(room, player, action);
    if (cdLeft > 0) {
      return { ok: false, message: `冷卻中，尚餘 ${cdLeft} 秒。` };
    }

    const currentNode = room.nodes.find((n) => n.id === player.nodeId);
    if (!currentNode) return { ok: false, message: '找不到當前節點。' };

    const setCooldown = () => {
      player.cooldownUntilTick[action] = room.tickCount + computeEffectiveCooldown(room, action);
    };

    const modType = room.scenario.modifier.type;

    if (action === 'CONNECT') {
      const targetNode = room.nodes.find((n) => n.id === payload.targetNodeId);
      if (!targetNode) return { ok: false, message: '目標節點不存在。' };
      if (targetNode.id === currentNode.id) return { ok: false, message: '你已連線在該節點。' };
      if (!currentNode.connections.includes(targetNode.id)) {
        return { ok: false, message: `無法直連 ${targetNode.name}，請先經過相鄰中繼節點。` };
      }
      player.nodeId = targetNode.id;
      recordPresence(room, targetNode.id, player.proxyId);
      setCooldown();
      return { ok: true, message: `已跳轉至 ${targetNode.name} (${targetNode.subnet})。` };
    }

    if (action === 'SCAN') {
      setCooldown();
      if (currentNode.honeypotBy !== null || currentNode.logs.some((l) => l.isTampered)) {
        currentNode.scannedAnomalyRevealed = true;
      }
      const anomalyMsg = currentNode.scannedAnomalyRevealed
        ? '⚠ 警告：偵測到異常封包負載（疑似藏有蜜罐或日誌異常）！'
        : '節點負載正常，未測得異常背景訊號。';
      return {
        ok: true,
        message: `[SCAN ${currentNode.name}] 防火牆破防度 ${currentNode.breachProgress}%｜${anomalyMsg}`,
      };
    }

    if (action === 'BREACH') {
      if (currentNode.honeypotBy && player.role === 'HACKER') {
        const trapSetter = currentNode.honeypotBy;
        currentNode.honeypotBy = null;
        currentNode.scannedAnomalyRevealed = false;
        room.traceProgress = Math.min(100, room.traceProgress + 18);
        setCooldown();
        appendNodeLog(room, currentNode, {
          proxyId: player.proxyId,
          trueActorProxy: player.proxyId,
          actionCode: 'HONEYPOT_TRIPPED',
          detail: `在 ${currentNode.name} 觸發執法蜜罐警報！(佈置者 ${trapSetter})`,
        });
        if (!checkVictory(room)) {
          triggerEmergencyAudit(
            room,
            player.proxyId,
            `${player.proxyId} 於 ${currentNode.name} 踩中執法蜜罐警報（追蹤 +18%）`,
            currentNode.id
          );
        }
        return { ok: true, message: '⚠ 警告！你觸發了執法臥底預埋的蜜罐陷阱！' };
      }

      if (currentNode.isBreached) {
        return { ok: false, message: '此節點防火牆已 100% 攻破，請前往下一節點或執行 exfil。' };
      }
      const gain = modType === 'ZERO_DAY_STORM' ? 34 : 25;
      currentNode.breachProgress = Math.min(100, currentNode.breachProgress + gain);
      if (currentNode.breachProgress >= 100) currentNode.isBreached = true;
      const traceDelta = modType === 'ZERO_DAY_STORM' ? 2.5 : 1.5;
      room.traceProgress = Math.min(100, +(room.traceProgress + traceDelta).toFixed(1));
      appendNodeLog(room, currentNode, {
        proxyId: player.proxyId,
        trueActorProxy: player.proxyId,
        actionCode: 'BREACH',
        detail: `注入破防載荷，節點進度達 ${currentNode.breachProgress}%`,
      });
      setCooldown();
      pushFeed(room, `${player.proxyId} 推進 ${currentNode.name} 至 ${currentNode.breachProgress}%`);
      checkVictory(room);
      return { ok: true, message: `滲透成功！${currentNode.name} 破防度 ${currentNode.breachProgress}%。` };
    }

    if (action === 'EXFIL') {
      if (currentNode.honeypotBy && player.role === 'HACKER') {
        currentNode.honeypotBy = null;
        currentNode.scannedAnomalyRevealed = false;
        room.traceProgress = Math.min(100, room.traceProgress + 18);
        setCooldown();
        appendNodeLog(room, currentNode, {
          proxyId: player.proxyId,
          trueActorProxy: player.proxyId,
          actionCode: 'HONEYPOT_TRIPPED',
          detail: `撤離封包在 ${currentNode.name} 誤觸執法蜜罐陷阱！`,
        });
        if (!checkVictory(room)) {
          triggerEmergencyAudit(
            room,
            player.proxyId,
            `${player.proxyId} 於 ${currentNode.name} 執行撤離時引爆蜜罐警報（追蹤 +18%）`,
            currentNode.id
          );
        }
        return { ok: true, message: '⚠ 撤離時誤觸執法蜜罐！全場進入緊急審查！' };
      }

      if (!currentNode.isBreached) {
        return { ok: false, message: '必須先將此節點破防至 100% 才可撤離機密！' };
      }
      if (currentNode.kind !== 'VAULT' && currentNode.kind !== 'DATABASE') {
        return { ok: false, message: '僅核心金庫 (VAULT) 或資料庫 (DATABASE) 存有可撤離機密！' };
      }
      if (modType === 'DUAL_VAULT_LOCKDOWN') {
        const allVaultsBreached = room.nodes.filter((n) => n.kind === 'VAULT').every((n) => n.isBreached);
        if (!allVaultsBreached) {
          return {
            ok: false,
            message: '【雙金庫聯防鎖定中】必須先攻破場上全部 VAULT 金庫節點，才可開始撤離數據！',
          };
        }
      }

      const exfilGain = currentNode.kind === 'VAULT' ? 16 : 10;
      room.exfilProgress = Math.min(100, room.exfilProgress + exfilGain);
      appendNodeLog(room, currentNode, {
        proxyId: player.proxyId,
        trueActorProxy: player.proxyId,
        actionCode: 'EXFIL',
        detail: `成功抽取加密分片（全域撤離度 +${exfilGain}%）`,
      });
      setCooldown();
      pushFeed(room, `${player.proxyId} 自 ${currentNode.name} 撤離數據 (+${exfilGain}%)`);
      checkVictory(room);
      return { ok: true, message: `數據撤離完成！全域進度 ${room.exfilProgress}%。` };
    }

    if (action === 'VERIFY') {
      currentNode.verifiedAtTick = room.tickCount;
      setCooldown();
      const mismatches = currentNode.logs.filter((l) => l.isTampered || l.isScrubbedGap).length;
      return {
        ok: true,
        message:
          mismatches > 0
            ? `⚠ 鑑識警報：在 ${currentNode.name} 發現 ${mismatches} 筆 CHECKSUM_MISMATCH 偽造/刪改痕跡！`
            : `鑑識完成：${currentNode.name} 現有 ${currentNode.logs.length} 筆日誌雜湊全數吻合。`,
      };
    }

    if (action === 'SNIFF') {
      const cutoff = room.tickCount - 15;
      const observed = Array.from(
        new Set(currentNode.presenceHistory.filter((h) => h.tick >= cutoff).map((h) => h.proxyId))
      ).sort();
      const report = {
        id: `sniff-${++room.seq}`,
        nodeId: currentNode.id,
        nodeName: currentNode.name,
        tick: room.tickCount,
        observedProxies: observed,
        note: `過去 15s 曾駐留 ${currentNode.name} 的跳板：${observed.join(', ') || '無'}`,
      };
      player.recentSniffReports.unshift(report);
      if (player.recentSniffReports.length > 6) player.recentSniffReports.pop();
      setCooldown();
      return { ok: true, message: report.note };
    }

    if (action === 'SCRUB') {
      const targetLog = currentNode.logs.find((l) => l.id === payload.targetLogId) || currentNode.logs[0];
      if (!targetLog) return { ok: false, message: '此節點尚無可供粉碎的 Log 紀錄。' };
      targetLog.proxyId = 'UNKNOWN_SCRUBBED';
      targetLog.isScrubbedGap = true;
      targetLog.isTampered = true;
      targetLog.detail = '[日誌已被強行抹除 — 建議執行 verify 校驗異常]';
      setCooldown();
      return { ok: true, message: `已抹除日誌 ${targetLog.id} 的發起跳板代號。` };
    }

    if (action === 'HONEYPOT') {
      if (currentNode.kind === 'GATEWAY') {
        return { ok: false, message: '邊界閘道無法埋設蜜罐，請深入中繼或金庫節點。' };
      }
      if (currentNode.honeypotBy) {
        return { ok: false, message: '此節點已有執法蜜罐待命。' };
      }
      currentNode.honeypotBy = player.proxyId;
      setCooldown();
      return { ok: true, message: `已在 ${currentNode.name} 暗中佈置執法蜜罐（無公開 Log）。` };
    }

    if (action === 'SPOOF') {
      const targetProxy = payload.targetProxyId;
      const targetPlayer = room.players.find((p) => p.proxyId === targetProxy && p.alive);
      if (!targetPlayer) {
        return { ok: false, message: '請指定存活中的目標跳板代號（如 PROXY-03）。' };
      }
      if (targetPlayer.proxyId === player.proxyId) {
        return { ok: false, message: '無需嫁禍給自己。' };
      }
      appendNodeLog(room, currentNode, {
        proxyId: targetPlayer.proxyId,
        trueActorProxy: player.proxyId,
        actionCode: 'OUTBOUND_LEAK',
        detail: `偵測到 ${targetPlayer.proxyId} 向執法特徵庫回傳異常握手封包`,
        isTampered: true,
      });
      setCooldown();
      return { ok: true, message: `已偽造 ${targetPlayer.proxyId} 的可疑 Log 至 ${currentNode.name}！` };
    }

    if (action === 'EVIDENCE') {
      const hasRecentCrime = currentNode.logs.some(
        (l) => !l.isTampered && (l.actionCode === 'BREACH' || l.actionCode === 'EXFIL')
      );
      const gain = hasRecentCrime ? 11 : 6;
      room.traceProgress = Math.min(100, room.traceProgress + gain);
      appendNodeLog(room, currentNode, {
        proxyId: 'ENCRYPTED_RELAY',
        trueActorProxy: player.proxyId,
        actionCode: 'OUTBOUND_PING',
        detail: `匿名節點向外部加密端點回傳了 ${hasRecentCrime ? '高價值犯罪封包' : '環境遙測'}`,
      });
      setCooldown();
      checkVictory(room);
      return { ok: true, message: `已暗中上傳犯罪取證封包！執法追蹤 +${gain}%。` };
    }

    if (action === 'THROTTLE') {
      const drop = currentNode.kind === 'GATEWAY' ? 0 : 15;
      currentNode.breachProgress = Math.max(0, currentNode.breachProgress - drop);
      if (currentNode.breachProgress < 100 && currentNode.kind !== 'GATEWAY') {
        currentNode.isBreached = false;
      }
      room.traceProgress = Math.min(100, room.traceProgress + 4);
      setCooldown();
      checkVictory(room);
      return { ok: true, message: `已注入暗中降速封包：節點破防度 -${drop}%，追蹤 +4%。` };
    }

    return { ok: false, message: '指令未處理。' };
  }

  function pinLog(roomCode, playerId, logId) {
    const room = rooms.get(roomCode);
    if (!room) return { ok: false };
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return { ok: false };
    for (const node of room.nodes) {
      const log = node.logs.find((l) => l.id === logId);
      if (log) {
        if (!log.pinnedBy.includes(player.proxyId)) {
          log.pinnedBy.push(player.proxyId);
        }
        if (!player.pinnedLogIds.includes(logId)) {
          player.pinnedLogIds.push(logId);
        }
        return { ok: true, room };
      }
    }
    return { ok: false };
  }

  function callAudit(roomCode, playerId) {
    const room = rooms.get(roomCode);
    if (!room || room.phase !== 'LIVE_INFILTRATION') return { ok: false, error: '目前無法發起緊急審查。' };
    const player = room.players.find((p) => p.id === playerId && p.alive);
    if (!player) return { ok: false, error: '無效或已斷線玩家。' };
    if (player.auditChargesRemaining <= 0) return { ok: false, error: '你的緊急暗網審查次數已用盡。' };

    player.auditChargesRemaining -= 1;
    triggerEmergencyAudit(room, player.proxyId, `${player.proxyId} 主動發起緊急安全審查`);
    return { ok: true, room };
  }

  function sendChat(roomCode, playerId, text, citedLogId) {
    const room = rooms.get(roomCode);
    if (!room) return { ok: false };
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.alive) return { ok: false, error: '已斷線玩家無法發言。' };
    const cleanText = String(text || '').trim().slice(0, 220);
    if (!cleanText && !citedLogId) return { ok: false };

    let citedLog;
    if (citedLogId) {
      for (const node of room.nodes) {
        const found = node.logs.find((l) => l.id === citedLogId);
        if (found) {
          const mismatchTag = node.verifiedAtTick !== null && found.isTampered ? ' [⚠校驗異常]' : '';
          citedLog = {
            logId: found.id,
            nodeId: node.id,
            summary: `[${found.timestampLabel}] ${found.proxyId} @ ${node.name}: ${found.actionCode}${mismatchTag}`,
          };
          break;
        }
      }
    }

    room.chatMessages.push({
      id: `msg-${++room.seq}`,
      senderProxy: player.proxyId,
      senderName: player.callsign,
      isSystem: false,
      text: cleanText || '請檢視我引用的系統日誌證據：',
      citedLog,
      createdAt: Date.now(),
    });
    if (room.chatMessages.length > 80) room.chatMessages.shift();
    return { ok: true, room };
  }

  function castVote(roomCode, playerId, voteTargetProxy) {
    const room = rooms.get(roomCode);
    if (!room || room.phase !== 'EMERGENCY_AUDIT' || !room.audit) {
      return { ok: false, error: '目前不在投票階段。' };
    }
    const voter = room.players.find((p) => p.id === playerId && p.alive);
    if (!voter) return { ok: false, error: '已斷線玩家無法投票。' };

    if (voteTargetProxy !== 'SKIP') {
      const target = room.players.find((p) => p.proxyId === voteTargetProxy && p.alive);
      if (!target) return { ok: false, error: '無效投票目標。' };
    }

    voter.votedForProxy = voteTargetProxy;
    room.audit.votesByProxy[voter.proxyId] = voteTargetProxy;

    const allAliveVoted = room.players.filter((p) => p.alive).every((p) => p.votedForProxy !== null);
    if (allAliveVoted) {
      resolveAuditVotes(room);
    }
    return { ok: true, room };
  }

  function returnToLobby(roomCode, playerId) {
    const room = rooms.get(roomCode);
    if (!room) return { ok: false };
    const req = room.players.find((p) => p.id === playerId);
    if (!req?.isHost) return { ok: false };
    room.phase = 'LOBBY';
    room.audit = null;
    room.winner = null;
    room.winReason = null;
    room.nodes = initNodesFromScenario(room.scenario);
    return { ok: true, room };
  }

  function tickRoom(room, deltaSec = 1) {
    if (!room) return;
    if (room.phase === 'BRIEFING') {
      room.briefingSecondsRemaining = Math.max(0, room.briefingSecondsRemaining - deltaSec);
      if (room.briefingSecondsRemaining === 0) {
        room.phase = 'LIVE_INFILTRATION';
      }
      return;
    }

    if (room.phase === 'LIVE_INFILTRATION') {
      room.tickCount += deltaSec;
      room.timeRemainingSec = Math.max(0, room.timeRemainingSec - deltaSec);
      const passiveTrace = room.scenario.modifier.type === 'ZERO_DAY_STORM' ? 0.42 : 0.3;
      room.traceProgress = Math.min(100, +(room.traceProgress + passiveTrace * deltaSec).toFixed(2));

      const cutoff = room.tickCount - 15;
      for (const node of room.nodes) {
        node.presenceHistory = node.presenceHistory.filter((h) => h.tick >= cutoff);
      }
      checkVictory(room);
      return;
    }

    if (room.phase === 'EMERGENCY_AUDIT' && room.audit) {
      room.audit.secondsRemaining = Math.max(0, room.audit.secondsRemaining - deltaSec);
      if (room.audit.secondsRemaining === 0) {
        resolveAuditVotes(room);
      }
    }
  }

  function buildPlayerView(room, playerId) {
    const self = room.players.find((p) => p.id === playerId);
    if (!self) return null;
    const isGameOver = room.phase === 'GAME_OVER';
    const isSelfUndercover = self.role === 'UNDERCOVER';

    const cooldownsRemaining = {};
    for (const action of Object.keys(ACTION_BASE_COOLDOWN)) {
      cooldownsRemaining[action] = getCooldownRemaining(room, self, action);
    }

    const players = room.players.map((p) => {
      let revealedRole = null;
      if (isGameOver || p.id === self.id || (isSelfUndercover && p.role === 'UNDERCOVER')) {
        revealedRole = p.role;
      }
      return {
        id: p.id,
        callsign: p.callsign,
        proxyId: p.proxyId,
        isBot: p.isBot,
        isHost: p.isHost,
        alive: p.alive,
        connected: p.connected,
        revealedRole,
        votedForProxy: p.votedForProxy,
        hasVoted: p.votedForProxy !== null,
      };
    });

    const nodes = room.nodes.map((node) => {
      const logs = node.logs.map((l) => {
        const verifiedVisible =
          (node.verifiedAtTick !== null && l.createdTick <= node.verifiedAtTick) || isGameOver;
        return {
          id: l.id,
          nodeId: l.nodeId,
          timestampLabel: l.timestampLabel,
          proxyId: l.proxyId,
          actionCode: l.actionCode,
          detail: l.detail,
          crcDisplay: l.crcDisplay,
          isChecksumMismatch: Boolean(verifiedVisible && l.isTampered),
          isScrubbedGap: l.isScrubbedGap,
          pinnedBy: [...l.pinnedBy],
        };
      });

      return {
        id: node.id,
        name: node.name,
        subnet: node.subnet,
        kind: node.kind,
        x: node.x,
        y: node.y,
        connections: [...node.connections],
        breachProgress: node.breachProgress,
        isBreached: node.isBreached,
        hasAnomalySignal: node.scannedAnomalyRevealed,
        verifiedAtTick: node.verifiedAtTick,
        classifiedIntel: node.isBreached ? node.classifiedIntelTemplate : null,
        plantedHoneypotBy: isSelfUndercover || isGameOver ? node.honeypotBy : null,
        logs,
      };
    });

    return {
      roomCode: room.code,
      phase: room.phase,
      myPlayerId: self.id,
      myProxyId: self.proxyId,
      myRole: self.role,
      myNodeId: self.nodeId,
      exfilProgress: Math.round(room.exfilProgress),
      traceProgress: Math.round(room.traceProgress),
      timeRemainingSec: room.timeRemainingSec,
      briefingSecondsRemaining: room.briefingSecondsRemaining,
      tickCount: room.tickCount,
      auditChargesRemaining: self.auditChargesRemaining,
      winner: room.winner,
      winReason: room.winReason,
      scenario: room.scenario,
      players,
      nodes,
      cooldownsRemaining,
      recentSniffReports: self.recentSniffReports,
      pinnedLogIds: self.pinnedLogIds,
      chatMessages: room.chatMessages,
      actionFeed: room.actionFeed,
      audit: room.audit,
      debriefLedger: isGameOver ? room.debriefLedger : null,
    };
  }

  return {
    rooms,
    getScenarios: () => scenarios,
    setScenarios,
    createRoom,
    joinRoom,
    leaveRoom,
    addBot,
    removeBot,
    selectScenario,
    startMatch,
    executeAction,
    pinLog,
    callAudit,
    sendChat,
    castVote,
    returnToLobby,
    tickRoom,
    buildPlayerView,
  };
}
