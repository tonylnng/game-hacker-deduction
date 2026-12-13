import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActionType,
  ClientToServerMessage,
  PlayerMatchView,
  ServerToClientMessage,
  UIMode,
  WorldCrisisScenario,
} from '../shared/protocol';
import {
  createTutorialSession,
  handleTutorialAction,
  handleTutorialCallAudit,
  handleTutorialChat,
  handleTutorialPinLog,
  handleTutorialUiModeToggle,
  handleTutorialVote,
  type TutorialSession,
} from '../tutorial/tutorialController';

export function useGameClient() {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [myPlayerId, setMyPlayerId] = useState<string>('');
  const [matchView, setMatchView] = useState<PlayerMatchView | null>(null);
  const [scenarios, setScenarios] = useState<WorldCrisisScenario[]>([]);
  const [loadingScenarios, setLoadingScenarios] = useState(false);
  const [uiMode, setUiMode] = useState<UIMode>('WEBOS');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [tutorial, setTutorial] = useState<TutorialSession | null>(null);

  const showToast = useCallback((ok: boolean, text: string) => {
    setFeedback({ ok, text });
  }, []);

  const fetchScenarios = useCallback(async (refresh = false) => {
    setLoadingScenarios(true);
    try {
      const endpoint = refresh ? '/api/scenarios/refresh' : '/api/scenarios';
      const resp = await fetch(endpoint, { method: refresh ? 'POST' : 'GET' });
      const data = await resp.json();
      if (data?.ok && Array.isArray(data.scenarios)) {
        setScenarios(data.scenarios);
      }
    } catch {
      // Non-fatal; lobby handles empty state gracefully
    } finally {
      setLoadingScenarios(false);
    }
  }, []);

  const synthesizeCustomScenario = useCallback(
    async (headline: string): Promise<WorldCrisisScenario | null> => {
      setLoadingScenarios(true);
      try {
        const resp = await fetch('/api/scenarios/synthesize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ headline, source: '玩家自選新聞頭條' }),
        });
        const data = await resp.json();
        if (data?.ok && data.scenario) {
          setScenarios((prev) => [data.scenario, ...prev.filter((s) => s.id !== data.scenario.id)]);
          showToast(true, `已根據真實新聞生成劇本：${data.scenario.codename}`);
          return data.scenario;
        }
        showToast(false, data?.error || '劇本生成失敗。');
        return null;
      } catch {
        showToast(false, '無法連線劇本引擎。');
        return null;
      } finally {
        setLoadingScenarios(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchScenarios(false);

    let active = true;
    let reconnectTimer: number | undefined;

    function connect() {
      if (!active) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => {
        if (!active) return;
        setConnected(true);
      };

      socket.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as ServerToClientMessage;
          if (msg.type === 'WELCOME' && msg.playerId) {
            setMyPlayerId(msg.playerId);
          } else if (msg.type === 'MATCH_STATE' && msg.state) {
            setMatchView(msg.state);
          } else if (msg.type === 'ACTION_FEEDBACK' && msg.message) {
            showToast(Boolean(msg.ok), msg.message);
          } else if (msg.type === 'ERROR' && msg.message) {
            showToast(false, msg.message);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onclose = () => {
        if (!active) return;
        setConnected(false);
        reconnectTimer = window.setTimeout(connect, 2000);
      };
    }

    connect();
    return () => {
      active = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [fetchScenarios, showToast]);

  const sendWs = useCallback((msg: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      showToast(false, '尚未連線至遊戲伺服器，請稍候再試。');
      return;
    }
    ws.send(JSON.stringify(msg));
  }, [showToast]);

  // Unified UI mode toggle (works in both live multiplayer and tutorial mode)
  const toggleUiMode = useCallback(
    (nextMode?: UIMode) => {
      setUiMode((prev) => {
        const target = nextMode || (prev === 'WEBOS' ? 'TACTICAL' : 'WEBOS');
        if (tutorial) {
          setTutorial((cur) => (cur ? handleTutorialUiModeToggle(cur, target) : null));
        }
        return target;
      });
    },
    [tutorial]
  );

  // Tutorial Controls
  const startTutorial = useCallback((chapter: 1 | 2 = 1) => {
    const session = createTutorialSession(chapter);
    setTutorial(session);
    setUiMode('TACTICAL');
    showToast(true, `已啟動新手實戰教學：第 ${chapter} 章`);
  }, [showToast]);

  const exitTutorial = useCallback(() => {
    setTutorial(null);
  }, []);

  // Unified game actions routed either to Tutorial Sandbox or WebSocket Multiplayer
  const executeAction = useCallback(
    (action: ActionType, params: { targetNodeId?: string; targetProxyId?: string; targetLogId?: string } = {}) => {
      if (tutorial) {
        const res = handleTutorialAction(tutorial, action, params);
        setTutorial(res.session);
        showToast(res.ok, res.message);
        return;
      }
      sendWs({ type: 'EXECUTE_ACTION', action, ...params });
    },
    [tutorial, sendWs, showToast]
  );

  const pinLog = useCallback(
    (logId: string) => {
      if (tutorial) {
        setTutorial((cur) => (cur ? handleTutorialPinLog(cur, logId) : null));
        showToast(true, '已釘選為會議證據！');
        return;
      }
      sendWs({ type: 'PIN_LOG', logId });
    },
    [tutorial, sendWs, showToast]
  );

  const callAudit = useCallback(() => {
    if (tutorial) {
      const res = handleTutorialCallAudit(tutorial);
      setTutorial(res.session);
      showToast(res.ok, res.message);
      return;
    }
    sendWs({ type: 'CALL_AUDIT' });
  }, [tutorial, sendWs, showToast]);

  const sendChat = useCallback(
    (text: string, citedLogId?: string) => {
      if (tutorial) {
        setTutorial((cur) => (cur ? handleTutorialChat(cur, text, citedLogId) : null));
        return;
      }
      sendWs({ type: 'SEND_CHAT', text, citedLogId });
    },
    [tutorial, sendWs]
  );

  const castVote = useCallback(
    (voteTargetProxy: string | 'SKIP') => {
      if (tutorial) {
        const res = handleTutorialVote(tutorial, voteTargetProxy);
        setTutorial(res.session);
        showToast(res.ok, res.message);
        return;
      }
      sendWs({ type: 'CAST_VOTE', voteTargetProxy });
    },
    [tutorial, sendWs, showToast]
  );

  const activeView = tutorial ? tutorial.view : matchView;

  return {
    connected,
    myPlayerId,
    activeView,
    isTutorial: Boolean(tutorial),
    tutorial,
    scenarios,
    loadingScenarios,
    uiMode,
    feedback,
    clearFeedback: () => setFeedback(null),
    toggleUiMode,
    fetchScenarios,
    synthesizeCustomScenario,
    startTutorial,
    exitTutorial,
    createRoom: (callsign: string, scenarioId?: string) =>
      sendWs({ type: 'CREATE_ROOM', callsign, scenarioId }),
    joinRoom: (roomCode: string, callsign: string) =>
      sendWs({ type: 'JOIN_ROOM', roomCode, callsign }),
    leaveRoom: () => sendWs({ type: 'LEAVE_ROOM' }),
    addBot: () => sendWs({ type: 'ADD_BOT' }),
    removeBot: () => sendWs({ type: 'REMOVE_BOT' }),
    selectScenario: (scenarioId: string, customScenario?: WorldCrisisScenario) =>
      sendWs({ type: 'SELECT_SCENARIO', scenarioId, customScenario }),
    startMatch: () => sendWs({ type: 'START_MATCH' }),
    returnToLobby: () => sendWs({ type: 'RETURN_LOBBY' }),
    executeAction,
    pinLog,
    callAudit,
    sendChat,
    castVote,
  };
}
