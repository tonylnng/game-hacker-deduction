function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Drives AI Hacker & AI Undercover Bot decisions during LIVE_INFILTRATION & EMERGENCY_AUDIT.
 */
export function stepRoomBots(manager, room) {
  if (!room) return false;
  let changed = false;

  if (room.phase === 'LIVE_INFILTRATION') {
    for (const bot of room.players) {
      if (!bot.isBot || !bot.alive) continue;
      if (room.tickCount - bot.lastBotActTick < 3) continue;
      bot.lastBotActTick = room.tickCount;

      const currentNode = room.nodes.find((n) => n.id === bot.nodeId);
      if (!currentNode) continue;

      const cd = (act) => (bot.cooldownUntilTick[act] ?? 0) <= room.tickCount;

      if (bot.role === 'HACKER') {
        // Check if current node has unverified logs and trace spiked
        if (currentNode.logs.length > 0 && currentNode.verifiedAtTick === null && cd('VERIFY') && Math.random() < 0.35) {
          manager.executeAction(room.code, bot.id, { action: 'VERIFY' });
          const tampered = currentNode.logs.find((l) => l.isTampered);
          if (tampered) {
            manager.pinLog(room.code, bot.id, tampered.id);
          }
          changed = true;
          continue;
        }

        if (currentNode.isBreached && (currentNode.kind === 'VAULT' || currentNode.kind === 'DATABASE') && cd('EXFIL')) {
          const res = manager.executeAction(room.code, bot.id, { action: 'EXFIL' });
          if (res.ok) {
            changed = true;
            continue;
          }
        }

        if (!currentNode.isBreached && cd('BREACH')) {
          manager.executeAction(room.code, bot.id, { action: 'BREACH' });
          changed = true;
          continue;
        }

        if (cd('CONNECT')) {
          const candidates = currentNode.connections
            .map((id) => room.nodes.find((n) => n.id === id))
            .filter(Boolean);
          const unbreached = candidates.filter((n) => !n.isBreached);
          const vaults = candidates.filter((n) => n.kind === 'VAULT' || n.kind === 'DATABASE');
          const next = pickRandom(unbreached.length > 0 ? unbreached : vaults.length > 0 ? vaults : candidates);
          if (next) {
            manager.executeAction(room.code, bot.id, { action: 'CONNECT', targetNodeId: next.id });
            changed = true;
          }
        }
      } else {
        // UNDERCOVER BOT
        const othersHere = room.players.filter((p) => p.id !== bot.id && p.alive && p.nodeId === bot.nodeId);

        if (othersHere.length === 0 && currentNode.kind !== 'GATEWAY' && !currentNode.honeypotBy && cd('HONEYPOT') && Math.random() < 0.55) {
          manager.executeAction(room.code, bot.id, { action: 'HONEYPOT' });
          changed = true;
          continue;
        }

        if (cd('SPOOF') && Math.random() < 0.4) {
          const targets = room.players.filter((p) => p.alive && p.role === 'HACKER');
          if (targets.length > 0) {
            const victim = pickRandom(targets);
            manager.executeAction(room.code, bot.id, { action: 'SPOOF', targetProxyId: victim.proxyId });
            changed = true;
            continue;
          }
        }

        if (cd('EVIDENCE') && currentNode.logs.length > 0 && Math.random() < 0.5) {
          manager.executeAction(room.code, bot.id, { action: 'EVIDENCE' });
          changed = true;
          continue;
        }

        // Blend in occasionally with a scan or move
        if (!currentNode.isBreached && cd('BREACH') && Math.random() < 0.25) {
          manager.executeAction(room.code, bot.id, { action: 'BREACH' });
          changed = true;
          continue;
        }

        if (cd('CONNECT')) {
          const nextId = pickRandom(currentNode.connections);
          if (nextId) {
            manager.executeAction(room.code, bot.id, { action: 'CONNECT', targetNodeId: nextId });
            changed = true;
          }
        }
      }
    }
  } else if (room.phase === 'EMERGENCY_AUDIT' && room.audit) {
    const secLeft = room.audit.secondsRemaining;
    for (const bot of room.players) {
      if (!bot.isBot || !bot.alive) continue;

      // Send one contextual message around 35-38s remaining
      if (bot.lastAuditChatSec > 39 && secLeft <= 38 && secLeft >= 30 && Math.random() < 0.45) {
        bot.lastAuditChatSec = secLeft;
        const mismatchLogs = room.nodes.flatMap((n) =>
          n.verifiedAtTick !== null ? n.logs.filter((l) => l.isTampered) : []
        );

        if (bot.role === 'HACKER' && mismatchLogs.length > 0) {
          const suspect = mismatchLogs[0];
          manager.sendChat(
            room.code,
            bot.id,
            `我在節點鑑識出 ${suspect.proxyId} 相關的雜湊異常紀錄，大家小心檢查子網嗅探！`,
            suspect.id
          );
        } else if (bot.role === 'UNDERCOVER') {
          const hackers = room.players.filter((p) => p.alive && p.role === 'HACKER');
          const scapegoat = hackers.length > 0 ? pickRandom(hackers).proxyId : '某位隊友';
          manager.sendChat(
            room.code,
            bot.id,
            `剛才追蹤值突然暴衝，我看到 ${scapegoat} 一直在金庫附近繞圈，有點可疑。`
          );
        } else {
          const node = room.nodes.find((n) => n.id === bot.nodeId);
          manager.sendChat(
            room.code,
            bot.id,
            `我剛才都在 ${node?.name || '中繼節點'} 負責破防，還沒抓到確切偽造 Log 的人。`
          );
        }
        changed = true;
      }

      // Cast vote around 20-26s remaining
      if (bot.votedForProxy === null && secLeft <= 26) {
        const others = room.players.filter((p) => p.alive && p.id !== bot.id);
        if (bot.role === 'UNDERCOVER') {
          const hackers = others.filter((p) => p.role === 'HACKER');
          const target = hackers.length > 0 && Math.random() < 0.7 ? pickRandom(hackers).proxyId : 'SKIP';
          manager.castVote(room.code, bot.id, target);
        } else {
          const target = Math.random() < 0.55 ? 'SKIP' : pickRandom(others).proxyId;
          manager.castVote(room.code, bot.id, target);
        }
        changed = true;
      }
    }
  }

  return changed;
}
