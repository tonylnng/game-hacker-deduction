import { describe, expect, it } from 'vitest';
import {
  createTutorialSession,
  getCurrentTutorialStep,
  handleTutorialAction,
  handleTutorialCallAudit,
  handleTutorialPinLog,
  handleTutorialUiModeToggle,
  handleTutorialVote,
} from '../tutorial/tutorialController';

describe('2-Chapter Interactive Tutorial Controller', () => {
  it('progresses cleanly through Chapter 1 (Hacker forensics & audit vote)', () => {
    let s = createTutorialSession(1);
    expect(getCurrentTutorialStep(s).stepNumber).toBe(1);

    // Step 1: Toggle UI mode
    s = handleTutorialUiModeToggle(s, 'WEBOS');
    expect(getCurrentTutorialStep(s).stepNumber).toBe(2);

    // Step 2: Connect to vault & scan
    s = handleTutorialAction(s, 'CONNECT', { targetNodeId: 'tut-vault' }).session;
    s = handleTutorialAction(s, 'SCAN').session;
    expect(getCurrentTutorialStep(s).stepNumber).toBe(3);

    // Step 3: Breach & Exfil (triggers spoof trap -> Step 4)
    s = handleTutorialAction(s, 'BREACH').session;
    s = handleTutorialAction(s, 'EXFIL').session;
    expect(getCurrentTutorialStep(s).stepNumber).toBe(4);

    // Step 4: Verify & Sniff -> Step 5
    s = handleTutorialAction(s, 'VERIFY').session;
    const vault = s.view.nodes.find((n) => n.id === 'tut-vault')!;
    expect(vault.logs.some((l) => l.isChecksumMismatch)).toBe(true);
    s = handleTutorialAction(s, 'SNIFF').session;
    expect(getCurrentTutorialStep(s).stepNumber).toBe(5);

    // Step 5: Pin, call audit, and disconnect PROXY-02
    s = handleTutorialPinLog(s, 'tut-spoof-trap');
    s = handleTutorialCallAudit(s).session;
    expect(s.view.phase).toBe('EMERGENCY_AUDIT');

    const voteRes = handleTutorialVote(s, 'PROXY-02');
    expect(voteRes.ok).toBe(true);
    expect(voteRes.session.view.phase).toBe('GAME_OVER');
    expect(voteRes.session.view.winner).toBe('HACKER');
  });

  it('progresses cleanly through Chapter 2 (Undercover honeypot, spoof & evidence)', () => {
    let s = createTutorialSession(2);
    expect(s.view.myRole).toBe('UNDERCOVER');
    expect(getCurrentTutorialStep(s).stepNumber).toBe(6);

    s = handleTutorialAction(s, 'HONEYPOT').session;
    expect(s.view.traceProgress).toBe(83);
    expect(getCurrentTutorialStep(s).stepNumber).toBe(7);

    s = handleTutorialAction(s, 'SPOOF', { targetProxyId: 'PROXY-03' }).session;
    const finalRes = handleTutorialAction(s, 'EVIDENCE');
    expect(finalRes.session.completed).toBe(true);
    expect(finalRes.session.view.phase).toBe('GAME_OVER');
    expect(finalRes.session.view.winner).toBe('UNDERCOVER');
  });
});
