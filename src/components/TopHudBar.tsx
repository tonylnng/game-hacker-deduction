import { useState } from 'react';
import type { PlayerMatchView, UIMode } from '../shared/protocol';

interface TopHudBarProps {
  view: PlayerMatchView;
  uiMode: UIMode;
  isTutorial: boolean;
  onToggleUiMode: (mode: UIMode) => void;
  onCallAudit: () => void;
  onOpenHelp: () => void;
  onExitMatch: () => void;
}

export function TopHudBar(props: TopHudBarProps) {
  const { view, uiMode } = props;
  const [maskRole, setMaskRole] = useState(false);

  const isUndercover = view.myRole === 'UNDERCOVER';
  const meAlive = view.players.find((p) => p.id === view.myPlayerId)?.alive ?? true;
  const mins = String(Math.floor(view.timeRemainingSec / 60)).padStart(2, '0');
  const secs = String(view.timeRemainingSec % 60).padStart(2, '0');

  return (
    <header className="hacker-deduct-hud">
      {/* Left: News & Global Modifier */}
      <div className="hacker-deduct-hud-world">
        <div className="hacker-deduct-hud-headline" title={view.scenario.realHeadline}>
          <span className="hacker-deduct-pill-live">WORLD EVENT</span>
          <strong>{view.scenario.codename}</strong>
          <span className="hacker-deduct-hud-news-text">📰 {view.scenario.realHeadline}</span>
        </div>
        <div className="hacker-deduct-hud-modifier">
          <span className="hacker-deduct-pill-mod">⚡ {view.scenario.modifier.label}</span>
          <span>{view.scenario.modifier.description}</span>
        </div>
      </div>

      {/* Center: Dual Tug-of-War Progress Bars + Timer */}
      <div className="hacker-deduct-hud-meters">
        <div className="hacker-deduct-meter">
          <div className="hacker-deduct-meter-label">
            <span>數據撤離 EXFIL（黑客勝）</span>
            <strong>{view.exfilProgress}%</strong>
          </div>
          <div className="hacker-deduct-meter-track">
            <div className="hacker-deduct-meter-fill is-exfil" style={{ width: `${view.exfilProgress}%` }} />
          </div>
        </div>

        <div className="hacker-deduct-timer-pill">
          <span>{props.isTutorial ? 'SANDBOX' : `ROOM ${view.roomCode}`}</span>
          <strong>
            {mins}:{secs}
          </strong>
        </div>

        <div className="hacker-deduct-meter">
          <div className="hacker-deduct-meter-label">
            <span>執法追蹤 TRACE（臥底勝）</span>
            <strong>{view.traceProgress}%</strong>
          </div>
          <div className="hacker-deduct-meter-track">
            <div className="hacker-deduct-meter-fill is-trace" style={{ width: `${view.traceProgress}%` }} />
          </div>
        </div>
      </div>

      {/* Right: Identity, Mode Toggle & Emergency Audit */}
      <div className="hacker-deduct-hud-controls">
        <button
          type="button"
          className={`hacker-deduct-role-badge ${isUndercover ? 'is-undercover' : 'is-hacker'}`}
          onClick={() => setMaskRole((v) => !v)}
          title="點擊可隱藏/顯示身份（防實況窺屏）"
        >
          <span className="hacker-deduct-proxy-tag">{view.myProxyId}</span>
          <span>
            {maskRole
              ? '身份已遮罩（點擊顯示）'
              : isUndercover
                ? '🕵️ 執法臥底'
                : '💻 黑客團夥'}
          </span>
        </button>

        <div className="hacker-deduct-mode-switch" role="group" aria-label="切換介面模式">
          <button
            type="button"
            className={`hacker-deduct-mode-btn ${uiMode === 'WEBOS' ? 'is-active' : ''}`}
            onClick={() => props.onToggleUiMode('WEBOS')}
          >
            &gt;_ Mode 1: WebOS
          </button>
          <button
            type="button"
            className={`hacker-deduct-mode-btn ${uiMode === 'TACTICAL' ? 'is-active' : ''}`}
            onClick={() => props.onToggleUiMode('TACTICAL')}
          >
            ❖ Mode 2: 戰術卡牌
          </button>
        </div>

        <button
          type="button"
          className="hacker-deduct-btn hacker-deduct-btn-danger"
          disabled={!meAlive || view.phase !== 'LIVE_INFILTRATION' || view.auditChargesRemaining <= 0}
          onClick={props.onCallAudit}
        >
          ! 緊急暗網審查 ({view.auditChargesRemaining})
        </button>

        <button type="button" className="hacker-deduct-btn hacker-deduct-btn-ghost" onClick={props.onOpenHelp}>
          ? 手冊
        </button>

        <button type="button" className="hacker-deduct-btn hacker-deduct-btn-ghost" onClick={props.onExitMatch}>
          退出
        </button>
      </div>
    </header>
  );
}
