import type { PlayerMatchView } from '../shared/protocol';

interface GameOverModalProps {
  view: PlayerMatchView;
  isTutorial: boolean;
  tutorialChapter?: 1 | 2;
  onStartTutorialChapter?: (chapter: 1 | 2) => void;
  onReturnLobby: () => void;
  onExit: () => void;
}

export function GameOverModal({
  view,
  isTutorial,
  tutorialChapter,
  onStartTutorialChapter,
  onReturnLobby,
  onExit,
}: GameOverModalProps) {
  if (view.phase !== 'GAME_OVER') return null;

  const isHost = Boolean(view.players.find((p) => p.id === view.myPlayerId)?.isHost);
  const hackerWon = view.winner === 'HACKER';

  return (
    <div className="hacker-deduct-modal-backdrop">
      <div className="hacker-deduct-gameover">
        <div className={`hacker-deduct-gameover-banner ${hackerWon ? 'is-hacker' : 'is-undercover'}`}>
          <span>{hackerWon ? '💻 HACKER SYNDICATE VICTORY' : '🕵️ UNDERCOVER ENFORCEMENT VICTORY'}</span>
          <h2>{hackerWon ? '黑客團夥勝利！' : '執法臥底收網勝利！'}</h2>
          <p>{view.winReason}</p>
        </div>

        <div className="hacker-deduct-gameover-grid">
          <section>
            <h3>🎭 全員真實身份揭曉</h3>
            <ul className="hacker-deduct-reveal-list">
              {view.players.map((p) => (
                <li key={p.id} className="hacker-deduct-reveal-item">
                  <span>
                    <strong>{p.proxyId}</strong> · {p.callsign} {p.isBot ? '(AI)' : ''}
                  </span>
                  <span
                    className={
                      p.revealedRole === 'UNDERCOVER' ? 'hacker-deduct-text-red' : 'hacker-deduct-text-cyan'
                    }
                  >
                    {p.revealedRole === 'UNDERCOVER' ? '🕵️ 執法臥底' : '💻 黑客團夥'}
                    {!p.alive && ' · 已斷線'}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3>📜 真相帳本（誰偽造了什麼？）</h3>
            <div className="hacker-deduct-ledger-list">
              {!view.debriefLedger || view.debriefLedger.length === 0 ? (
                <div className="hacker-deduct-empty-log">教學關卡結束。</div>
              ) : (
                view.debriefLedger.slice(-14).map((entry, idx) => (
                  <div key={idx} className="hacker-deduct-ledger-row">
                    <span>[T+{entry.tick}s]</span>
                    <strong>{entry.trueActorProxy}</strong>
                    {entry.trueActorProxy !== entry.proxyId && (
                      <span className="hacker-deduct-text-red"> (偽裝成 {entry.proxyId})</span>
                    )}
                    <span> → {entry.actionCode}: {entry.note}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="hacker-deduct-gameover-actions">
          {isTutorial ? (
            <>
              {tutorialChapter === 1 && onStartTutorialChapter && (
                <button
                  type="button"
                  className="hacker-deduct-btn hacker-deduct-btn-danger"
                  onClick={() => onStartTutorialChapter(2)}
                >
                  ▶ 進入第 2 章：扮演執法臥底設陷阱
                </button>
              )}
              <button type="button" className="hacker-deduct-btn hacker-deduct-btn-primary" onClick={onExit}>
                返回大廳開始實戰對局
              </button>
            </>
          ) : (
            <>
              {isHost && (
                <button
                  type="button"
                  className="hacker-deduct-btn hacker-deduct-btn-primary"
                  onClick={onReturnLobby}
                >
                  回到房間大廳再來一局
                </button>
              )}
              <button type="button" className="hacker-deduct-btn hacker-deduct-btn-ghost" onClick={onExit}>
                離開房間
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
