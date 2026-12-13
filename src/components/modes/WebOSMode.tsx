import { useState, type KeyboardEvent } from 'react';
import { ACTION_CATALOG, type ActionType, type PlayerMatchView } from '../../shared/protocol';

interface WebOSModeProps {
  view: PlayerMatchView;
  onExecuteAction: (
    action: ActionType,
    params?: { targetNodeId?: string; targetProxyId?: string; targetLogId?: string }
  ) => void;
  onPinLog: (logId: string) => void;
  onSendChat: (text: string, citedLogId?: string) => void;
}

const CLI_BASE_COMMANDS = ['connect', 'scan', 'breach', 'exfil', 'verify', 'sniff', 'scrub', 'honeypot', 'spoof', 'evidence', 'throttle', 'help', 'clear'];

export function WebOSMode({ view, onExecuteAction, onPinLog, onSendChat }: WebOSModeProps) {
  const [cmdInput, setCmdInput] = useState('');
  const [cliHistory, setCliHistory] = useState<string[]>([
    'ZeroDayOS v2.4.1 // tty0 connected.',
    '輸入指令或點擊下方「快捷指令膠囊」（輸入 help 查看清單，Tab 自動補全）。',
  ]);
  const [chatText, setChatText] = useState('');

  const currentNode = view.nodes.find((n) => n.id === view.myNodeId) || view.nodes[0];
  const isUndercover = view.myRole === 'UNDERCOVER';
  const livingOthers = view.players.filter((p) => p.alive && p.proxyId !== view.myProxyId);

  const appendCli = (line: string) => {
    setCliHistory((prev) => [...prev.slice(-28), line]);
  };

  const runCliCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    appendCli(`${view.myProxyId}@${currentNode.id}:~$ ${trimmed}`);

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts[1];

    if (cmd === 'clear') {
      setCliHistory([]);
      return;
    }
    if (cmd === 'help') {
      appendCli('可用指令: connect <nodeId>, scan, breach, exfil, verify, sniff, scrub <logId>');
      if (isUndercover) {
        appendCli('臥底特勤指令: honeypot, spoof <PROXY-XX>, evidence, throttle');
      }
      return;
    }

    const matched = Object.values(ACTION_CATALOG).find((a) => a.cliCommand === cmd);
    if (!matched) {
      appendCli(`bash: ${cmd}: command not found (輸入 help 查看指令)`);
      return;
    }

    if (matched.type === 'CONNECT') {
      if (!arg) {
        appendCli(`用法: connect <nodeId> (相鄰節點: ${currentNode.connections.join(', ')})`);
        return;
      }
      onExecuteAction('CONNECT', { targetNodeId: arg });
      return;
    }

    if (matched.type === 'SPOOF') {
      const target = arg?.toUpperCase() || livingOthers[0]?.proxyId;
      onExecuteAction('SPOOF', { targetProxyId: target });
      return;
    }

    if (matched.type === 'SCRUB') {
      onExecuteAction('SCRUB', { targetLogId: arg || currentNode.logs[0]?.id });
      return;
    }

    onExecuteAction(matched.type);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const parts = cmdInput.split(/\s+/);
      if (parts.length <= 1) {
        const hit = CLI_BASE_COMMANDS.find((c) => c.startsWith(parts[0].toLowerCase()));
        if (hit) setCmdInput(hit + (hit === 'connect' || hit === 'spoof' ? ' ' : ''));
      } else if (parts[0].toLowerCase() === 'connect') {
        const hit = currentNode.connections.find((id) => id.startsWith(parts[1]));
        if (hit) setCmdInput(`connect ${hit}`);
      } else if (parts[0].toLowerCase() === 'spoof') {
        const hit = livingOthers.find((p) => p.proxyId.toLowerCase().startsWith(parts[1].toLowerCase()));
        if (hit) setCmdInput(`spoof ${hit.proxyId}`);
      }
    } else if (e.key === 'Enter') {
      runCliCommand(cmdInput);
      setCmdInput('');
    }
  };

  const quickActions: ActionType[] = isUndercover
    ? ['SCAN', 'BREACH', 'EXFIL', 'VERIFY', 'SNIFF', 'HONEYPOT', 'EVIDENCE', 'THROTTLE']
    : ['SCAN', 'BREACH', 'EXFIL', 'VERIFY', 'SNIFF', 'SCRUB'];

  return (
    <div className="hacker-deduct-webos">
      {/* Window 1: SVG Topology Radar */}
      <section className="hacker-deduct-os-win hacker-deduct-win-radar">
        <div className="hacker-deduct-win-title">
          <span>[ WIN_01 ] NET_TOPOLOGY_RADAR // {view.scenario.targetOrg}</span>
          <span className="hacker-deduct-mono-muted">目前節點：{currentNode.name}</span>
        </div>
        <div className="hacker-deduct-radar-body">
          <svg viewBox="0 0 100 100" className="hacker-deduct-radar-svg" preserveAspectRatio="xMidYMid meet">
            {/* Edges */}
            {view.nodes.flatMap((n) =>
              n.connections
                .filter((cid) => n.id < cid)
                .map((cid) => {
                  const target = view.nodes.find((other) => other.id === cid);
                  if (!target) return null;
                  const isAdj =
                    (n.id === currentNode.id && currentNode.connections.includes(cid)) ||
                    (cid === currentNode.id && currentNode.connections.includes(n.id));
                  return (
                    <line
                      key={`${n.id}-${cid}`}
                      x1={n.x}
                      y1={n.y}
                      x2={target.x}
                      y2={target.y}
                      stroke={isAdj ? '#22d3ee' : '#1e293b'}
                      strokeWidth={isAdj ? 0.9 : 0.55}
                      strokeDasharray={isAdj ? undefined : '1.5 1.5'}
                    />
                  );
                })
            )}

            {/* Nodes */}
            {view.nodes.map((node) => {
              const isHere = node.id === currentNode.id;
              const isAdjacent = currentNode.connections.includes(node.id);
              const hasHoneypot = Boolean(node.plantedHoneypotBy);
              const fill =
                node.kind === 'VAULT'
                  ? '#f59e0b'
                  : node.isBreached
                    ? '#10b981'
                    : '#0ea5e9';
              return (
                <g
                  key={node.id}
                  className={`hacker-deduct-svg-node ${isAdjacent ? 'is-clickable' : ''}`}
                  onClick={() => {
                    if (isAdjacent) onExecuteAction('CONNECT', { targetNodeId: node.id });
                  }}
                >
                  {isHere && (
                    <circle cx={node.x} cy={node.y} r="7.5" fill="none" stroke="#22d3ee" strokeWidth="0.8" />
                  )}
                  {hasHoneypot && (
                    <circle cx={node.x} cy={node.y} r="6.2" fill="none" stroke="#ef4444" strokeWidth="0.7" />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="4.5"
                    fill="#090d16"
                    stroke={node.hasAnomalySignal ? '#ef4444' : fill}
                    strokeWidth="1.2"
                  />
                  <text x={node.x} y={node.y + 1.2} textAnchor="middle" fontSize="2.8" fill="#e2e8f0">
                    {node.breachProgress}%
                  </text>
                  <text x={node.x} y={node.y - 6.8} textAnchor="middle" fontSize="2.9" fill="#94a3b8">
                    {node.name}
                  </text>
                  <text x={node.x} y={node.y + 8.5} textAnchor="middle" fontSize="2.3" fill="#64748b">
                    {node.id}
                  </text>
                </g>
              );
            })}
          </svg>
          {currentNode.classifiedIntel && (
            <div className="hacker-deduct-intel-strip">
              <strong>🔓 解鎖現實情報：</strong>
              <span>{currentNode.classifiedIntel}</span>
            </div>
          )}
        </div>
      </section>

      {/* Window 2: Raw Syslog Inspector */}
      <section className="hacker-deduct-os-win hacker-deduct-win-syslog">
        <div className="hacker-deduct-win-title">
          <span>[ WIN_02 ] /var/log/syslog — {currentNode.name}</span>
          <span className="hacker-deduct-mono-muted">
            {currentNode.verifiedAtTick !== null ? '✔ 已校驗雜湊' : '⚠ 未鑑識雜湊'}
          </span>
        </div>
        <div className="hacker-deduct-syslog-list">
          {currentNode.logs.length === 0 ? (
            <div className="hacker-deduct-empty-log">尚無節點寫入紀錄。執行 breach / exfil 或等待其他跳板操作...</div>
          ) : (
            currentNode.logs.map((log) => {
              const isPinned = view.pinnedLogIds.includes(log.id);
              return (
                <div
                  key={log.id}
                  className={`hacker-deduct-syslog-row ${log.isChecksumMismatch ? 'is-mismatch' : ''}`}
                >
                  <div className="hacker-deduct-syslog-main">
                    <span className="hacker-deduct-log-ts">[{log.timestampLabel}]</span>
                    <span className="hacker-deduct-log-proxy">{log.proxyId}</span>
                    <span className="hacker-deduct-log-code">{log.actionCode}</span>
                    <span className="hacker-deduct-log-crc">CRC:{log.crcDisplay}</span>
                    {log.isChecksumMismatch && (
                      <span className="hacker-deduct-tag-mismatch">⚠ CHECKSUM_MISMATCH</span>
                    )}
                  </div>
                  <div className="hacker-deduct-syslog-sub">
                    <span>{log.detail}</span>
                    <button
                      type="button"
                      className={`hacker-deduct-btn-pin ${isPinned ? 'is-pinned' : ''}`}
                      onClick={() => onPinLog(log.id)}
                    >
                      {isPinned ? '📌 已釘選' : '📌 釘選證據'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Window 3: Semi-Auto CLI Terminal */}
      <section className="hacker-deduct-os-win hacker-deduct-win-cli">
        <div className="hacker-deduct-win-title">
          <span>[ WIN_03 ] ROOT_SHELL // 半自動補全終端機</span>
          <span className="hacker-deduct-mono-muted">Tab 自動補全 · 可點選快捷膠囊</span>
        </div>

        <div className="hacker-deduct-chip-bar">
          {currentNode.connections.map((cid) => (
            <button
              key={cid}
              type="button"
              className="hacker-deduct-chip is-nav"
              onClick={() => onExecuteAction('CONNECT', { targetNodeId: cid })}
            >
              connect {cid}
            </button>
          ))}
          {quickActions.map((act) => {
            const def = ACTION_CATALOG[act];
            const cd = view.cooldownsRemaining[act] || 0;
            return (
              <button
                key={act}
                type="button"
                disabled={cd > 0}
                className={`hacker-deduct-chip ${def.undercoverOnly ? 'is-covert' : ''}`}
                onClick={() => runCliCommand(def.cliCommand)}
                title={def.shortDesc}
              >
                {def.cliCommand} {cd > 0 ? `(${cd}s)` : ''}
              </button>
            );
          })}
          {isUndercover &&
            livingOthers.map((p) => {
              const cd = view.cooldownsRemaining.SPOOF || 0;
              return (
                <button
                  key={p.proxyId}
                  type="button"
                  disabled={cd > 0}
                  className="hacker-deduct-chip is-covert"
                  onClick={() => onExecuteAction('SPOOF', { targetProxyId: p.proxyId })}
                >
                  spoof {p.proxyId} {cd > 0 ? `(${cd}s)` : ''}
                </button>
              );
            })}
        </div>

        <div className="hacker-deduct-cli-output">
          {cliHistory.map((line, i) => (
            <div key={i} className="hacker-deduct-cli-line">
              {line}
            </div>
          ))}
          {view.recentSniffReports[0] && (
            <div className="hacker-deduct-cli-sniff">
              [SNIFF_REPORT] {view.recentSniffReports[0].note}
            </div>
          )}
        </div>

        <div className="hacker-deduct-cli-input-row">
          <span className="hacker-deduct-cli-prompt">
            {view.myProxyId}@{currentNode.id}:~$
          </span>
          <input
            type="text"
            value={cmdInput}
            onChange={(e) => setCmdInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="輸入指令（如 breach, verify, sniff, connect ...）"
          />
          <button
            type="button"
            className="hacker-deduct-btn hacker-deduct-btn-primary"
            onClick={() => {
              runCliCommand(cmdInput);
              setCmdInput('');
            }}
          >
            執行
          </button>
        </div>
      </section>

      {/* Window 4: Darknet IRC & Sniff Intel */}
      <section className="hacker-deduct-os-win hacker-deduct-win-irc">
        <div className="hacker-deduct-win-title">
          <span>[ WIN_04 ] DARKNET_IRC // 即時頻道與嗅探情報</span>
        </div>
        <div className="hacker-deduct-irc-feed">
          {view.chatMessages.slice(-14).map((m) => (
            <div key={m.id} className={`hacker-deduct-irc-msg ${m.isSystem ? 'is-sys' : ''}`}>
              <strong>{m.senderProxy}:</strong> {m.text}
            </div>
          ))}
        </div>
        <div className="hacker-deduct-irc-input">
          <input
            type="text"
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && chatText.trim()) {
                onSendChat(chatText);
                setChatText('');
              }
            }}
            placeholder="在暗網頻道發送訊息..."
          />
          <button
            type="button"
            className="hacker-deduct-btn hacker-deduct-btn-secondary"
            onClick={() => {
              if (!chatText.trim()) return;
              onSendChat(chatText);
              setChatText('');
            }}
          >
            傳送
          </button>
        </div>
      </section>
    </div>
  );
}
