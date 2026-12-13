import { useEffect, useState } from 'react';
import { useGameClient } from './hooks/useGameClient';
import { LobbyScreen } from './components/LobbyScreen';
import { TopHudBar } from './components/TopHudBar';
import { TutorialGuideBanner } from './components/TutorialGuideBanner';
import { QuickHelpModal } from './components/QuickHelpModal';
import { WebOSMode } from './components/modes/WebOSMode';
import { TacticalDeckMode } from './components/modes/TacticalDeckMode';
import { EmergencyAuditModal } from './components/EmergencyAuditModal';
import { GameOverModal } from './components/GameOverModal';

export function App() {
  const client = useGameClient();
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (!client.feedback) return;
    const t = window.setTimeout(() => client.clearFeedback(), 4200);
    return () => window.clearTimeout(t);
  }, [client.feedback, client.clearFeedback]);

  const view = client.activeView;
  const inLobby = !view || view.phase === 'LOBBY';

  return (
    <div className="hacker-deduct-app">
      {client.feedback && (
        <div
          className={`hacker-deduct-toast ${client.feedback.ok ? 'is-ok' : 'is-err'}`}
          onClick={client.clearFeedback}
        >
          {client.feedback.text}
        </div>
      )}

      {inLobby ? (
        <LobbyScreen
          connected={client.connected}
          matchView={view}
          scenarios={client.scenarios}
          loadingScenarios={client.loadingScenarios}
          onRefreshScenarios={() => client.fetchScenarios(true)}
          onSynthesizeCustom={client.synthesizeCustomScenario}
          onCreateRoom={client.createRoom}
          onJoinRoom={client.joinRoom}
          onLeaveRoom={client.leaveRoom}
          onAddBot={client.addBot}
          onRemoveBot={client.removeBot}
          onSelectScenario={client.selectScenario}
          onStartMatch={client.startMatch}
          onStartTutorial={client.startTutorial}
          onOpenHelp={() => setHelpOpen(true)}
        />
      ) : (
        <div className="hacker-deduct-match-shell">
          <TopHudBar
            view={view}
            uiMode={client.uiMode}
            isTutorial={client.isTutorial}
            onToggleUiMode={client.toggleUiMode}
            onCallAudit={client.callAudit}
            onOpenHelp={() => setHelpOpen(true)}
            onExitMatch={client.isTutorial ? client.exitTutorial : client.leaveRoom}
          />

          {client.tutorial && (
            <TutorialGuideBanner
              session={client.tutorial}
              onSwitchChapter={(ch) => client.startTutorial(ch)}
              onExitTutorial={client.exitTutorial}
            />
          )}

          {view.phase === 'BRIEFING' ? (
            <div className="hacker-deduct-briefing-overlay">
              <div className="hacker-deduct-briefing-card">
                <span className="hacker-deduct-pill-live">身份已加密指派 · {view.briefingSecondsRemaining}s 後進入</span>
                <h2 className={view.myRole === 'UNDERCOVER' ? 'hacker-deduct-text-red' : 'hacker-deduct-text-cyan'}>
                  {view.myRole === 'UNDERCOVER'
                    ? `你是【執法臥底】(${view.myProxyId})`
                    : `你是【黑客團夥】(${view.myProxyId})`}
                </h2>
                <p>
                  {view.myRole === 'UNDERCOVER'
                    ? '暗中佈置蜜罐、嫁禍 Log 與上傳犯罪取證，將執法追蹤推進至 100% 或拖延至倒數結束！'
                    : '與隊友合作攻破節點並將核心機密撤離至 100%，同時留意假 Log 與蜜罐陷阱揪出臥底！'}
                </p>
                <div className="hacker-deduct-modifier-desc">
                  ⚡ 本局現實事件規則：{view.scenario.modifier.label} — {view.scenario.modifier.description}
                </div>
              </div>
            </div>
          ) : (
            <main className="hacker-deduct-stage">
              {client.uiMode === 'WEBOS' ? (
                <WebOSMode
                  view={view}
                  onExecuteAction={client.executeAction}
                  onPinLog={client.pinLog}
                  onSendChat={client.sendChat}
                />
              ) : (
                <TacticalDeckMode
                  view={view}
                  onExecuteAction={client.executeAction}
                  onPinLog={client.pinLog}
                />
              )}
            </main>
          )}

          <EmergencyAuditModal
            view={view}
            onSendChat={client.sendChat}
            onCastVote={client.castVote}
          />

          <GameOverModal
            view={view}
            isTutorial={client.isTutorial}
            tutorialChapter={client.tutorial?.chapter}
            onStartTutorialChapter={client.startTutorial}
            onReturnLobby={client.returnToLobby}
            onExit={client.isTutorial ? client.exitTutorial : client.leaveRoom}
          />
        </div>
      )}

      <QuickHelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
