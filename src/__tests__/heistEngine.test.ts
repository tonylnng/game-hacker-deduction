import { describe, expect, it } from 'vitest';
// @ts-expect-error Pure ESM backend module
import { createHeistManager } from '../../server/game/heistEngine.mjs';
import type { NetworkNodeView, PlayerPublicView } from '../shared/protocol';

function setupFourPlayerMatch(forceUndercoverIndices = [3]) {
  const manager = createHeistManager();
  const room = manager.createRoom('p1', 'Alpha', 'crisis-bgp-cloud-collapse');
  manager.joinRoom(room.code, 'p2', 'Beta');
  manager.joinRoom(room.code, 'p3', 'Gamma');
  manager.joinRoom(room.code, 'p4', 'Mole');
  const started = manager.startMatch(room.code, 'p1', {
    skipBriefing: true,
    forceUndercoverIndices,
  });
  expect(started.ok).toBe(true);
  return { manager, room };
}

describe('HeistEngine core rules, forensics, and perspective security', () => {
  it('enforces perspective filtering so Hackers cannot see Undercover identities or hidden honeypots', () => {
    const { manager, room } = setupFourPlayerMatch([3]);
    const p1 = room.players[0]; // HACKER
    const p4 = room.players[3]; // UNDERCOVER

    // Undercover moves to relay-dns and plants honeypot
    manager.executeAction(room.code, p4.id, { action: 'CONNECT', targetNodeId: 'relay-dns' });
    const hp = manager.executeAction(room.code, p4.id, { action: 'HONEYPOT' });
    expect(hp.ok).toBe(true);

    const hackerView = manager.buildPlayerView(room, p1.id)!;
    const undercoverView = manager.buildPlayerView(room, p4.id)!;

    // Hacker must NOT see p4's role or plantedHoneypotBy
    const p4FromHacker = hackerView.players.find((p: PlayerPublicView) => p.id === p4.id)!;
    expect(p4FromHacker.revealedRole).toBeNull();
    const relayFromHacker = hackerView.nodes.find((n: NetworkNodeView) => n.id === 'relay-dns')!;
    expect(relayFromHacker.plantedHoneypotBy).toBeNull();

    // Undercover sees their own planted honeypot
    const relayFromMole = undercoverView.nodes.find((n: NetworkNodeView) => n.id === 'relay-dns')!;
    expect(relayFromMole.plantedHoneypotBy).toBe(p4.proxyId);
  });

  it('reveals spoofed logs only after VERIFY and lists real proxies on SNIFF', () => {
    const { manager, room } = setupFourPlayerMatch([3]);
    const p1 = room.players[0]; // HACKER
    const p2 = room.players[1]; // HACKER
    const p4 = room.players[3]; // UNDERCOVER

    manager.executeAction(room.code, p1.id, { action: 'CONNECT', targetNodeId: 'relay-dns' });
    manager.executeAction(room.code, p4.id, { action: 'CONNECT', targetNodeId: 'relay-dns' });

    // Undercover spoofs p2's proxyId at relay-dns
    const spoofRes = manager.executeAction(room.code, p4.id, {
      action: 'SPOOF',
      targetProxyId: p2.proxyId,
    });
    expect(spoofRes.ok).toBe(true);

    // Before verify, mismatch flag MUST remain hidden
    let hackerView = manager.buildPlayerView(room, p1.id)!;
    let relay = hackerView.nodes.find((n: NetworkNodeView) => n.id === 'relay-dns')!;
    expect(relay.logs[0].proxyId).toBe(p2.proxyId);
    expect(relay.logs[0].isChecksumMismatch).toBe(false);

    // After verify, mismatch is exposed
    manager.executeAction(room.code, p1.id, { action: 'VERIFY' });
    hackerView = manager.buildPlayerView(room, p1.id)!;
    relay = hackerView.nodes.find((n: NetworkNodeView) => n.id === 'relay-dns')!;
    expect(relay.logs[0].isChecksumMismatch).toBe(true);

    // Sniff reveals p1 and p4 were present, NOT p2
    const sniffRes = manager.executeAction(room.code, p1.id, { action: 'SNIFF' });
    expect(sniffRes.ok).toBe(true);
    hackerView = manager.buildPlayerView(room, p1.id)!;
    const observed = hackerView.recentSniffReports[0].observedProxies;
    expect(observed).toContain(p1.proxyId);
    expect(observed).toContain(p4.proxyId);
    expect(observed).not.toContain(p2.proxyId);
  });

  it('triggers EMERGENCY_AUDIT when a Hacker trips a Honeypot and lets Hackers win by voting out the mole', () => {
    const { manager, room } = setupFourPlayerMatch([3]);
    const p1 = room.players[0];
    const p2 = room.players[1];
    const p3 = room.players[2];
    const p4 = room.players[3];

    manager.executeAction(room.code, p4.id, { action: 'CONNECT', targetNodeId: 'relay-dns' });
    manager.executeAction(room.code, p4.id, { action: 'HONEYPOT' });

    manager.executeAction(room.code, p1.id, { action: 'CONNECT', targetNodeId: 'relay-dns' });
    manager.executeAction(room.code, p1.id, { action: 'BREACH' });

    expect(room.phase).toBe('EMERGENCY_AUDIT');
    expect(room.traceProgress).toBeGreaterThanOrEqual(18);

    // All players vote out p4
    manager.castVote(room.code, p1.id, p4.proxyId);
    manager.castVote(room.code, p2.id, p4.proxyId);
    manager.castVote(room.code, p3.id, p4.proxyId);
    manager.castVote(room.code, p4.id, p1.proxyId);

    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner).toBe('HACKER');
  });

  it('gives UNDERCOVER victory when traceProgress reaches 100%', () => {
    const { manager, room } = setupFourPlayerMatch([3]);
    room.traceProgress = 99.8;
    manager.tickRoom(room, 2);
    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner).toBe('UNDERCOVER');
  });
});
