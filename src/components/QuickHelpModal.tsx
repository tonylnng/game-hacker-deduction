import { ACTION_CATALOG } from '../shared/protocol';

interface QuickHelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickHelpModal({ open, onClose }: QuickHelpModalProps) {
  if (!open) return null;
  const actions = Object.values(ACTION_CATALOG);

  return (
    <div className="hacker-deduct-modal-backdrop" onClick={onClose}>
      <div className="hacker-deduct-help-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hacker-deduct-modal-head">
          <h2>📖 零日無間 // 戰術與推理速查手冊</h2>
          <button type="button" className="hacker-deduct-btn hacker-deduct-btn-ghost" onClick={onClose}>
            ✕ 關閉
          </button>
        </div>

        <div className="hacker-deduct-help-summary">
          <div className="hacker-deduct-help-box is-hacker">
            <h3>💻 黑客團夥勝利條件</h3>
            <ul>
              <li>合作攻破節點並在核心金庫執行 <code>exfil</code>，將「數據撤離 EXFIL」推進至 <strong>100%</strong>。</li>
              <li>或在「緊急暗網審查」會議中投票切斷所有執法臥底的跳板連線。</li>
            </ul>
          </div>
          <div className="hacker-deduct-help-box is-undercover">
            <h3>🕵️ 執法臥底勝利條件</h3>
            <ul>
              <li>暗中埋設 <code>honeypot</code> 蜜罐、上傳 <code>evidence</code> 或拖延至倒數結束，使「執法追蹤 TRACE」達 <strong>100%</strong>。</li>
              <li>或靠 <code>spoof</code> 嫁禍挑起內訌，讓存活臥底人數 ≥ 存活黑客。</li>
            </ul>
          </div>
        </div>

        <h3>⚡ 雙層數碼證據鏈（如何抓內鬼？）</h3>
        <p className="hacker-deduct-muted">
          1. 臥底用 <code>spoof</code> 偽造的 Log 在表面上看起來與真實 Log 完全一樣，但只要執行{' '}
          <code>verify</code>（校驗鑑識），偽造紀錄就會亮起紅色 <strong>CHECKSUM_MISMATCH</strong>。<br />
          2. 發現誰改過 Log 或懷疑誰埋了蜜罐時，立刻在該節點執行 <code>sniff</code>（子網嗅探），列出過去 15
          秒真正連線到這台機器的跳板代號，交叉比對即可鎖定真兇！
        </p>

        <h3>🛠 全部行動指令與技能卡對照表</h3>
        <div className="hacker-deduct-help-table-wrap">
          <table className="hacker-deduct-help-table">
            <thead>
              <tr>
                <th>CLI 指令</th>
                <th>戰術卡名</th>
                <th>陣營</th>
                <th>冷卻</th>
                <th>效果與痕跡</th>
              </tr>
            </thead>
            <tbody>
              {actions.map((a) => (
                <tr key={a.type}>
                  <td>
                    <code>{a.cliCommand}</code>
                  </td>
                  <td>{a.cardTitle}</td>
                  <td>{a.undercoverOnly ? <span className="hacker-deduct-text-red">臥底專屬</span> : '全員'}</td>
                  <td>{a.cooldownSec}s</td>
                  <td>{a.shortDesc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
