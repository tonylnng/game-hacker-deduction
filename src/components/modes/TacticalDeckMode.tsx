import { useState } from 'react';
import { ACTION_CATALOG, type ActionType, type PlayerMatchView } from '../../shared/protocol';

interface TacticalDeckModeProps {
  view: PlayerMatchView;
  onExecuteAction: (
    action: ActionType,
    params?: { targetNodeId?: string; targetProxyId?: string; targetLogId?: string }
  ) => void;
  onPinLog: (logId: string) => void;
}

const NODE_KIND_ICON: Record<string, string> = {
  GATEWAY: '🌐 邊界閘道',
  RELAY: '🔀 路由中繼',
  DATABASE: '🗄 機密資料庫',
  VAULT: '🔐 核心金庫',
};

export function TacticalDeckMode({ view, onExecuteAction, onPinLog }: TacticalDeckModeProps) {
  const [spoofTargetProxy, setSpoofTargetProxy] = useState<string>('');
  const currentNode = view.nodes.find((n) => n.id === view.myNodeId) || view.nodes[0];
  const isUndercover = view.myRole === 'UNDERCOVER';
  const livingOthers = view.players.filter((p) => p.alive && p.proxyId !== view.myProxyId);
  const selectedSpoofTarget = spoofTargetProxy || livingOthers[0]?.proxyId || '';

  const baseCards: ActionType[] = ['SCAN', 'BREACH', 'EXFIL', 'VERIFY', 'SNIFF', 'SCRUB'];
  const covertCards: ActionType[] = isUndercover ? ['HONEYPOT', 'SPOOF', 'EVIDENCE', 'THROTTLE'] : [];

  return (
    <div className="hacker-deduct-tactical">
      <div className="hacker-deduct-tactical-top">
        {/* Left: Graphical Node Grid */}
        <section className="hacker-deduct-panel hacker-deduct-tactical-nodes">
          <div className="hacker-deduct-section-head">
            <h2>🕸 目標網絡節點戰術板（點擊相鄰節點移動）</h2>
            <span className="hacker-deduct-mono-muted">目前所在：{currentNode.name}</span>
          </div>

          <div className="hacker-deduct-node-grid">
            {view.nodes.map((node) => {
              const isHere = node.id === currentNode.id;
              const isAdjacent = currentNode.connections.includes(node.id);
              return (
                <div
                  key={node.id}
                  className={`hacker-deduct-node-card ${isHere ? 'is-here' : ''} ${
                    isAdjacent ? 'is-reachable' : ''
                  } ${node.hasAnomalySignal ? 'is-anomaly' : ''}`}
                  onClick={() => {
                    if (isAdjacent) onExecuteAction('CONNECT', { targetNodeId: node.id });
                  }}
                >
                  <div className="hacker-deduct-node-card-top">
                    <span className="hacker-deduct-node-kind">{NODE_KIND_ICON[node.kind]}</span>
                    {isHere && <span className="hacker-deduct-pill-live">你在這裡</span>}
                    {!isHere && isAdjacent && <span className="hacker-deduct-pill-move">點擊連線 →</span>}
                    {node.plantedHoneypotBy && <span className="hacker-deduct-pill-trap">🍯 蜜罐已埋</span>}
                  </div>
                  <h3>{node.name}</h3>
                  <div className="hacker-deduct-mono-muted">{node.subnet}</div>

                  <div className="hacker-deduct-node-progress-row">
                    <span>破防進度</span>
                    <strong>{node.breachProgress}%</strong>
                  </div>
                  <div className="hacker-deduct-meter-track">
                    <div
                      className={`hacker-deduct-meter-fill ${node.isBreached ? 'is-exfil' : 'is-breach'}`}
                      style={{ width: `${node.breachProgress}%` }}
                    />
                  </div>

                  {node.hasAnomalySignal && (
                    <div className="hacker-deduct-anomaly-badge">⚠ 掃描偵測到異常負載！</div>
                  )}
                  {node.classifiedIntel && (
                    <div className="hacker-deduct-intel-card-note">🔓 {node.classifiedIntel}</div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Visual Evidence Timeline & Sniff Intel */}
        <section className="hacker-deduct-panel hacker-deduct-tactical-timeline">
          <div className="hacker-deduct-section-head">
            <h2>🕒 視覺化證據時間軸 — {currentNode.name}</h2>
            <span className="hacker-deduct-mono-muted">
              {currentNode.verifiedAtTick !== null ? '✔ 雜湊已鑑定' : '提示：執行校驗鑑識可抓偽造'}
            </span>
          </div>

          {view.recentSniffReports.length > 0 && (
            <div className="hacker-deduct-sniff-box">
              <strong>📡 最新子網嗅探結果：</strong>
              <div>{view.recentSniffReports[0].note}</div>
            </div>
          )}

          <div className="hacker-deduct-timeline-list">
            {currentNode.logs.length === 0 ? (
              <div className="hacker-deduct-empty-log">此節點尚無操作時間軸事件。</div>
            ) : (
              currentNode.logs.map((log) => {
                const isPinned = view.pinnedLogIds.includes(log.id);
                return (
                  <div
                    key={log.id}
                    className={`hacker-deduct-timeline-card ${log.isChecksumMismatch ? 'is-mismatch' : ''}`}
                  >
                    <div className="hacker-deduct-timeline-head">
                      <span className="hacker-deduct-log-ts">{log.timestampLabel}</span>
                      <span className="hacker-deduct-log-proxy">{log.proxyId}</span>
                      <span className="hacker-deduct-log-code">{log.actionCode}</span>
                      {log.isChecksumMismatch && (
                        <span className="hacker-deduct-tag-mismatch">⚠ 偽造/竄改破綻</span>
                      )}
                    </div>
                    <p>{log.detail}</p>
                    <div className="hacker-deduct-timeline-foot">
                      <span className="hacker-deduct-mono-muted">CRC {log.crcDisplay}</span>
                      <button
                        type="button"
                        className={`hacker-deduct-btn-pin ${isPinned ? 'is-pinned' : ''}`}
                        onClick={() => onPinLog(log.id)}
                      >
                        {isPinned ? '📌 已釘選至會議白板' : '📌 釘選為會議證據'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Bottom: Cyberpunk Action Card Deck */}
      <section className="hacker-deduct-panel hacker-deduct-card-deck">
        <div className="hacker-deduct-section-head">
          <h2>🃏 戰術技能手牌槽（目前目標：{currentNode.name}）</h2>
          {isUndercover && livingOthers.length > 0 && (
            <div className="hacker-deduct-spoof-picker">
              <span>嫁禍目標：</span>
              <select
                value={selectedSpoofTarget}
                onChange={(e) => setSpoofTargetProxy(e.target.value)}
              >
                {livingOthers.map((p) => (
                  <option key={p.proxyId} value={p.proxyId}>
                    {p.proxyId} ({p.callsign})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="hacker-deduct-cards-row">
          {[...baseCards, ...covertCards].map((actType) => {
            const def = ACTION_CATALOG[actType];
            const cd = view.cooldownsRemaining[actType] || 0;
            return (
              <button
                key={actType}
                type="button"
                disabled={cd > 0}
                className={`hacker-deduct-skill-card ${def.undercoverOnly ? 'is-covert' : ''}`}
                onClick={() => {
                  if (actType === 'SPOOF') {
                    onExecuteAction('SPOOF', { targetProxyId: selectedSpoofTarget });
                  } else if (actType === 'SCRUB') {
                    onExecuteAction('SCRUB', { targetLogId: currentNode.logs[0]?.id });
                  } else {
                    onExecuteAction(actType);
                  }
                }}
              >
                <div className="hacker-deduct-skill-head">
                  <strong>{def.cardTitle}</strong>
                  <span>{def.cliCommand.toUpperCase()}</span>
                </div>
                <p>{def.shortDesc}</p>
                <div className="hacker-deduct-skill-foot">
                  <span>{def.undercoverOnly ? '🕵️ 臥底特勤' : '⚡ 全員可用'}</span>
                  <strong>{cd > 0 ? `冷卻 ${cd}s` : '就緒'}</strong>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
