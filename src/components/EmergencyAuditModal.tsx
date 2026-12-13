import { useState } from 'react';
import type { PlayerMatchView } from '../shared/protocol';

interface EmergencyAuditModalProps {
  view: PlayerMatchView;
  onSendChat: (text: string, citedLogId?: string) => void;
  onCastVote: (targetProxy: string | 'SKIP') => void;
}

export function EmergencyAuditModal({ view, onSendChat, onCastVote }: EmergencyAuditModalProps) {
  const [chatText, setChatText] = useState('');
  const [selectedCiteLogId, setSelectedCiteLogId] = useState<string>('');

  if (view.phase !== 'EMERGENCY_AUDIT' || !view.audit) return null;

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const myAlive = Boolean(me?.alive);
  const myVoted = me?.votedForProxy;

  // Collect all pinned logs + any mismatch logs across nodes
  const evidenceLogs = view.nodes.flatMap((n) =>
    n.logs
      .filter((l) => l.pinnedBy.length > 0 || l.isChecksumMismatch || view.pinnedLogIds.includes(l.id))
      .map((l) => ({ nodeName: n.name, log: l }))
  );

  const voteCounts: Record<string, number> = {};
  for (const vote of Object.values(view.audit.votesByProxy)) {
    voteCounts[vote] = (voteCounts[vote] || 0) + 1;
  }

  return (
    <div className="hacker-deduct-modal-backdrop">
      <div className="hacker-deduct-audit">
        <div className="hacker-deduct-audit-header">
          <div>
            <span className="hacker-deduct-pill-trap">⚠ EMERGENCY DARKNET AUDIT</span>
            <h2>緊急暗網審查：{view.audit.reason}</h2>
          </div>
          <div className="hacker-deduct-audit-timer">
            投票倒數 <strong>{view.audit.secondsRemaining}s</strong>
          </div>
        </div>

        <div className="hacker-deduct-audit-grid">
          {/* Column 1: Shared Evidence Board */}
          <section className="hacker-deduct-audit-col">
            <h3>📌 共享數位證據板</h3>
            {view.recentSniffReports.length > 0 && (
              <div className="hacker-deduct-sniff-box">
                <strong>你的子網嗅探紀錄：</strong>
                {view.recentSniffReports.slice(0, 2).map((r) => (
                  <div key={r.id}>{r.note}</div>
                ))}
              </div>
            )}
            <div className="hacker-deduct-evidence-list">
              {evidenceLogs.length === 0 ? (
                <div className="hacker-deduct-empty-log">
                  尚無被釘選的異常 Log。大家可透過聊天室對質近期移動與不在場證明！
                </div>
              ) : (
                evidenceLogs.map(({ nodeName, log }) => (
                  <div
                    key={log.id}
                    className={`hacker-deduct-timeline-card ${log.isChecksumMismatch ? 'is-mismatch' : ''}`}
                  >
                    <div className="hacker-deduct-timeline-head">
                      <span>[{log.timestampLabel}]</span>
                      <strong>{log.proxyId}</strong>
                      <span>@ {nodeName}</span>
                    </div>
                    <p>{log.detail}</p>
                    {log.isChecksumMismatch && (
                      <div className="hacker-deduct-tag-mismatch">⚠ CHECKSUM_MISMATCH 偽造/刪改破綻</div>
                    )}
                    <button
                      type="button"
                      className="hacker-deduct-btn hacker-deduct-btn-secondary"
                      onClick={() => setSelectedCiteLogId(log.id)}
                    >
                      {selectedCiteLogId === log.id ? '✔ 已選為引用證據' : '💬 引用到聊天室'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Column 2: Disconnect Voting */}
          <section className="hacker-deduct-audit-col">
            <h3>🔌 投票切斷可疑跳板連線</h3>
            <div className="hacker-deduct-vote-list">
              {view.players.map((p) => {
                const count = voteCounts[p.proxyId] || 0;
                const isSelf = p.id === view.myPlayerId;
                return (
                  <div
                    key={p.id}
                    className={`hacker-deduct-vote-row ${!p.alive ? 'is-dead' : ''} ${
                      myVoted === p.proxyId ? 'is-my-vote' : ''
                    }`}
                  >
                    <div>
                      <strong>{p.proxyId}</strong> · {p.callsign}{' '}
                      {isSelf && <span className="hacker-deduct-tag-host">(你)</span>}
                      {p.revealedRole === 'UNDERCOVER' && (
                        <span className="hacker-deduct-text-red"> [臥底同伴]</span>
                      )}
                      {!p.alive && <span className="hacker-deduct-muted"> [已斷線]</span>}
                    </div>
                    <div className="hacker-deduct-vote-actions">
                      {count > 0 && <span className="hacker-deduct-vote-count">{count} 票</span>}
                      <button
                        type="button"
                        disabled={!myAlive || !p.alive || Boolean(myVoted)}
                        className="hacker-deduct-btn hacker-deduct-btn-danger-outline"
                        onClick={() => onCastVote(p.proxyId)}
                      >
                        {myVoted === p.proxyId ? '已投此人' : '投票斷線'}
                      </button>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                disabled={!myAlive || Boolean(myVoted)}
                className="hacker-deduct-btn hacker-deduct-btn-ghost hacker-deduct-skip-btn"
                onClick={() => onCastVote('SKIP')}
              >
                {myVoted === 'SKIP'
                  ? '✔ 已選擇暫不斷線'
                  : `暫不斷線 (SKIP) · 目前 ${voteCounts.SKIP || 0} 票`}
              </button>
            </div>
          </section>

          {/* Column 3: Darknet Debate Chat */}
          <section className="hacker-deduct-audit-col">
            <h3>💬 暗網即時對質頻道</h3>
            <div className="hacker-deduct-audit-chat-feed">
              {view.chatMessages.slice(-20).map((m) => (
                <div key={m.id} className={`hacker-deduct-irc-msg ${m.isSystem ? 'is-sys' : ''}`}>
                  <div>
                    <strong>{m.senderProxy}</strong> ({m.senderName}): {m.text}
                  </div>
                  {m.citedLog && (
                    <div className="hacker-deduct-cited-box">📎 {m.citedLog.summary}</div>
                  )}
                </div>
              ))}
            </div>
            <div className="hacker-deduct-audit-chat-input">
              {selectedCiteLogId && (
                <div className="hacker-deduct-citing-pill">
                  <span>將附帶證據 Log 一起發送</span>
                  <button type="button" onClick={() => setSelectedCiteLogId('')}>
                    取消
                  </button>
                </div>
              )}
              <div className="hacker-deduct-irc-input">
                <input
                  type="text"
                  disabled={!myAlive}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (chatText.trim() || selectedCiteLogId)) {
                      onSendChat(chatText, selectedCiteLogId || undefined);
                      setChatText('');
                      setSelectedCiteLogId('');
                    }
                  }}
                  placeholder={myAlive ? '提出不在場證明或指控可疑對象...' : '已斷線，僅可旁聽'}
                />
                <button
                  type="button"
                  disabled={!myAlive}
                  className="hacker-deduct-btn hacker-deduct-btn-primary"
                  onClick={() => {
                    if (!chatText.trim() && !selectedCiteLogId) return;
                    onSendChat(chatText, selectedCiteLogId || undefined);
                    setChatText('');
                    setSelectedCiteLogId('');
                  }}
                >
                  發送
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
