import { useState } from 'react';
import type { PlayerMatchView, WorldCrisisScenario } from '../shared/protocol';
import { hasCompletedTutorial } from '../tutorial/tutorialController';

interface LobbyScreenProps {
  connected: boolean;
  matchView: PlayerMatchView | null;
  scenarios: WorldCrisisScenario[];
  loadingScenarios: boolean;
  onRefreshScenarios: () => void;
  onSynthesizeCustom: (headline: string) => Promise<WorldCrisisScenario | null>;
  onCreateRoom: (callsign: string, scenarioId?: string) => void;
  onJoinRoom: (roomCode: string, callsign: string) => void;
  onLeaveRoom: () => void;
  onAddBot: () => void;
  onRemoveBot: () => void;
  onSelectScenario: (scenarioId: string, customScenario?: WorldCrisisScenario) => void;
  onStartMatch: () => void;
  onStartTutorial: (chapter: 1 | 2) => void;
  onOpenHelp: () => void;
}

export function LobbyScreen(props: LobbyScreenProps) {
  const urlRoom =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('room') || '' : '';

  const [callsign, setCallsign] = useState('ZeroGhost');
  const [joinCode, setJoinCode] = useState(urlRoom);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(props.scenarios[0]?.id || '');
  const [customHeadline, setCustomHeadline] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const tutorialDone = hasCompletedTutorial();
  const activeRoom = props.matchView;
  const activeScenario =
    activeRoom?.scenario ||
    props.scenarios.find((s) => s.id === selectedScenarioId) ||
    props.scenarios[0];

  const isHost = activeRoom
    ? Boolean(activeRoom.players.find((p) => p.id === activeRoom.myPlayerId)?.isHost)
    : false;

  const handleCopyInvite = () => {
    if (!activeRoom) return;
    const url = `${window.location.origin}/?room=${activeRoom.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleSynthesize = async () => {
    if (!customHeadline.trim()) return;
    const created = await props.onSynthesizeCustom(customHeadline.trim());
    if (created) {
      setSelectedScenarioId(created.id);
      if (activeRoom && isHost) {
        props.onSelectScenario(created.id, created);
      }
      setCustomHeadline('');
    }
  };

  return (
    <div className="hacker-deduct-lobby">
      <header className="hacker-deduct-lobby-header">
        <div className="hacker-deduct-brand">
          <span className="hacker-deduct-badge-live">
            {props.connected ? '● DARKNET NODE ONLINE' : '○ RECONNECTING...'}
          </span>
          <h1>ZERO-DAY SYNDICATE // 零日無間</h1>
          <p className="hacker-deduct-subtitle">
            真實世界危機 × 黑客劫案 × 反向臥底社交推理（支援雙介面即時切換）
          </p>
        </div>

        <div className="hacker-deduct-header-actions">
          <button type="button" className="hacker-deduct-btn hacker-deduct-btn-ghost" onClick={props.onOpenHelp}>
            ? 戰術手冊
          </button>
          <button
            type="button"
            className="hacker-deduct-btn hacker-deduct-btn-tutorial"
            onClick={() => props.onStartTutorial(1)}
          >
            🎓 新手實戰教學 {tutorialDone ? '(已完成 · 可重玩)' : '(推薦先玩)'}
          </button>
          <button
            type="button"
            className="hacker-deduct-btn hacker-deduct-btn-ghost"
            onClick={() => props.onStartTutorial(2)}
          >
            🕵️ 體驗第 2 章：臥底視角
          </button>
        </div>
      </header>

      <main className="hacker-deduct-lobby-grid">
        {/* Left Column: Room / Matchmaking */}
        <section className="hacker-deduct-panel hacker-deduct-lobby-room">
          {!activeRoom ? (
            <>
              <h2>01 // 接入暗網對局</h2>
              <label className="hacker-deduct-field">
                <span>你的黑客代號 (Callsign)</span>
                <input
                  type="text"
                  maxLength={18}
                  value={callsign}
                  onChange={(e) => setCallsign(e.target.value)}
                  placeholder="輸入代號..."
                />
              </label>

              <div className="hacker-deduct-room-actions">
                <button
                  type="button"
                  className="hacker-deduct-btn hacker-deduct-btn-primary"
                  onClick={() => props.onCreateRoom(callsign, activeScenario?.id)}
                >
                  + 建立新劫案房間
                </button>

                <div className="hacker-deduct-join-row">
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="4 位數房號"
                  />
                  <button
                    type="button"
                    className="hacker-deduct-btn hacker-deduct-btn-secondary"
                    disabled={joinCode.length !== 4}
                    onClick={() => props.onJoinRoom(joinCode, callsign)}
                  >
                    加入房間
                  </button>
                </div>
              </div>

              <div className="hacker-deduct-tutorial-card">
                <div className="hacker-deduct-tutorial-card-title">🔰 第一次玩？3 分鐘雙章實戰教學</div>
                <p>
                  無需找滿 4 人即可單人進入沙盒：第 1 章教你用 <code>verify</code> 與 <code>sniff</code>{' '}
                  抓出假 Log 嫁禍，第 2 章讓你親自扮演執法臥底埋設蜜罐！
                </p>
                <div className="hacker-deduct-tutorial-btns">
                  <button
                    type="button"
                    className="hacker-deduct-btn hacker-deduct-btn-tutorial"
                    onClick={() => props.onStartTutorial(1)}
                  >
                    啟動第 1 章（黑客教學）
                  </button>
                  <button
                    type="button"
                    className="hacker-deduct-btn hacker-deduct-btn-danger-outline"
                    onClick={() => props.onStartTutorial(2)}
                  >
                    啟動第 2 章（臥底教學）
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="hacker-deduct-room-topbar">
                <div>
                  <span className="hacker-deduct-room-label">加密房號</span>
                  <div className="hacker-deduct-room-code">{activeRoom.roomCode}</div>
                </div>
                <div className="hacker-deduct-room-topbtns">
                  <button type="button" className="hacker-deduct-btn hacker-deduct-btn-ghost" onClick={handleCopyInvite}>
                    {copiedInvite ? '✔ 已複製連結' : '🔗 複製邀請連結'}
                  </button>
                  <button type="button" className="hacker-deduct-btn hacker-deduct-btn-danger-outline" onClick={props.onLeaveRoom}>
                    離開房間
                  </button>
                </div>
              </div>

              <div className="hacker-deduct-player-list-head">
                <span>連線成員 ({activeRoom.players.length}/8，最少 4 人開局)</span>
                {isHost && (
                  <div className="hacker-deduct-bot-controls">
                    <button type="button" className="hacker-deduct-btn hacker-deduct-btn-secondary" onClick={props.onAddBot}>
                      + AI 補位
                    </button>
                    <button type="button" className="hacker-deduct-btn hacker-deduct-btn-ghost" onClick={props.onRemoveBot}>
                      - 移除 AI
                    </button>
                  </div>
                )}
              </div>

              <ul className="hacker-deduct-player-list">
                {activeRoom.players.map((p) => (
                  <li key={p.id} className="hacker-deduct-player-item">
                    <span>
                      <strong>{p.callsign}</strong>{' '}
                      {p.isHost && <em className="hacker-deduct-tag-host">房主</em>}
                      {p.isBot && <em className="hacker-deduct-tag-bot">AI BOT</em>}
                    </span>
                    <span className="hacker-deduct-mono-muted">開局隨機分配 PROXY</span>
                  </li>
                ))}
              </ul>

              <div className="hacker-deduct-room-footer">
                <div className="hacker-deduct-role-preview">
                  陣營配置：{activeRoom.players.length >= 6 ? '4~6 黑客 vs 2 執法臥底' : '3~4 黑客 vs 1 執法臥底'}
                </div>
                {isHost ? (
                  <button
                    type="button"
                    className="hacker-deduct-btn hacker-deduct-btn-primary hacker-deduct-btn-lg"
                    disabled={activeRoom.players.length < 4}
                    onClick={props.onStartMatch}
                  >
                    {activeRoom.players.length < 4
                      ? `尚缺 ${4 - activeRoom.players.length} 人（可點 + AI 補位）`
                      : '▶ 啟動現實事件劫案'}
                  </button>
                ) : (
                  <div className="hacker-deduct-waiting-note">等待房主啟動滲透行動...</div>
                )}
              </div>
            </>
          )}
        </section>

        {/* Right Column: Real-World Event Scenarios */}
        <section className="hacker-deduct-panel hacker-deduct-lobby-events">
          <div className="hacker-deduct-events-head">
            <div>
              <h2>02 // 真實世界事件戰場（RSS / LLM 即時轉譯）</h2>
              <p className="hacker-deduct-muted">
                每一則真實資安/科技事件都會改寫目標機構拓撲與全局規則 Modifier
              </p>
            </div>
            <button
              type="button"
              className="hacker-deduct-btn hacker-deduct-btn-secondary"
              disabled={props.loadingScenarios}
              onClick={props.onRefreshScenarios}
            >
              {props.loadingScenarios ? '抓取中...' : '↻ 重新抓取真實新聞'}
            </button>
          </div>

          <div className="hacker-deduct-custom-news">
            <input
              type="text"
              value={customHeadline}
              onChange={(e) => setCustomHeadline(e.target.value)}
              placeholder="或貼上任何今日真實新聞標題（例如：Cloudflare BGP outage / OpenAI leak）即時生成戰場..."
            />
            <button
              type="button"
              className="hacker-deduct-btn hacker-deduct-btn-primary"
              disabled={!customHeadline.trim() || props.loadingScenarios}
              onClick={handleSynthesize}
            >
              即時轉譯劇本
            </button>
          </div>

          <div className="hacker-deduct-scenario-list">
            {props.scenarios.map((sc) => {
              const isSelected = activeScenario?.id === sc.id;
              const canSwitch = !activeRoom || isHost;
              return (
                <article
                  key={sc.id}
                  className={`hacker-deduct-scenario-card ${isSelected ? 'is-selected' : ''} ${canSwitch ? 'is-clickable' : ''}`}
                  onClick={() => {
                    if (!canSwitch) return;
                    setSelectedScenarioId(sc.id);
                    if (activeRoom && isHost) {
                      props.onSelectScenario(sc.id, sc);
                    }
                  }}
                >
                  <div className="hacker-deduct-scenario-meta">
                    <span className={sc.isLiveRss ? 'hacker-deduct-pill-live' : 'hacker-deduct-pill-archive'}>
                      {sc.isLlmGenerated ? 'LLM LIVE' : sc.isLiveRss ? 'LIVE RSS' : 'ARCHIVE'}
                    </span>
                    <span className="hacker-deduct-pill-mod">{sc.modifier.label}</span>
                    <span className="hacker-deduct-mono-muted">{sc.realSource}</span>
                  </div>
                  <h3>
                    {sc.codename} — <span className="hacker-deduct-target-org">{sc.targetOrg}</span>
                  </h3>
                  <div className="hacker-deduct-real-headline">📰 {sc.realHeadline}</div>
                  <p className="hacker-deduct-scenario-brief">{sc.briefing}</p>
                  <div className="hacker-deduct-modifier-desc">⚡ {sc.modifier.description}</div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
