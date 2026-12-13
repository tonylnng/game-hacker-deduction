import crypto from 'node:crypto';

/**
 * Built-in curated real-world crisis scenarios for instant zero-config play & fallback.
 */
export const FALLBACK_SCENARIOS = [
  {
    id: 'crisis-bgp-cloud-collapse',
    realHeadline: 'Major Cloud Provider Suffers Multi-Region BGP Routing & Control Plane Outage',
    realSource: 'Built-in Real-World Archive (Cloud Infrastructure)',
    publishedAt: '2026-12-13T09:30:00Z',
    isLiveRss: false,
    isLlmGenerated: false,
    codename: 'OPERATION: BROKEN_BGP',
    targetOrg: 'AetherCloud Global Edge',
    briefing:
      '現實全球雲端邊緣節點因 BGP 路由表錯亂陷入半癱瘓。我們趁控管中心降級檢查時潛入，搶在執法網安組接管備援機房前抽走邊境流量金鑰！',
    modifier: {
      type: 'CABLE_LATENCY_DRIFT',
      label: '路由震盪延遲',
      description: '跨節點連線冷卻 +1s，且系統 Log 時間戳產生 ±3s 漂移，考驗不在場證明推理。',
    },
    nodes: [
      {
        id: 'gw-edge',
        name: '邊緣 BGP 閘道',
        subnet: '10.42.0.1/24',
        kind: 'GATEWAY',
        x: 16,
        y: 50,
        connections: ['relay-dns', 'relay-iam'],
        classifiedIntel: 'BGP 路由異常公告源自 02:14 UTC 的未簽章 AS-PATH 注入封包。',
      },
      {
        id: 'relay-dns',
        name: '泛播 DNS 樞紐',
        subnet: '10.42.12.8/24',
        kind: 'RELAY',
        x: 40,
        y: 24,
        connections: ['gw-edge', 'db-telemetry', 'vault-keys'],
        classifiedIntel: '內部切換指令顯示工程團隊被迫停用自動化雙重簽章驗證。',
      },
      {
        id: 'relay-iam',
        name: '零信任 IAM 跳板',
        subnet: '10.42.19.4/24',
        kind: 'RELAY',
        x: 40,
        y: 76,
        connections: ['gw-edge', 'db-audit', 'vault-keys'],
        classifiedIntel: '緊急維運憑證臨時開放給執法單位與合作夥伴進行遠端備援。',
      },
      {
        id: 'db-telemetry',
        name: '全域流量遙測庫',
        subnet: '10.42.64.20/24',
        kind: 'DATABASE',
        x: 68,
        y: 22,
        connections: ['relay-dns', 'vault-keys'],
        classifiedIntel: '發現三條繞過主幹路由的秘密政府監聽鏡像通道。',
      },
      {
        id: 'db-audit',
        name: '控管鏡像日誌庫',
        subnet: '10.42.88.15/24',
        kind: 'DATABASE',
        x: 68,
        y: 78,
        connections: ['relay-iam', 'vault-keys'],
        classifiedIntel: '異常日誌片段指出事發前已有不明臥底節點預載了蜜罐模組。',
      },
      {
        id: 'vault-keys',
        name: '根憑證核心金庫',
        subnet: '10.42.99.254/24',
        kind: 'VAULT',
        x: 86,
        y: 50,
        connections: ['relay-dns', 'relay-iam', 'db-telemetry', 'db-audit'],
        classifiedIntel: '主權級 TLS 根簽章私鑰備份包，為本局最高價值撤離目標。',
      },
    ],
  },
  {
    id: 'crisis-supply-chain-0day',
    realHeadline: 'Critical Zero-Day Backdoor Discovered in Widely Used Open-Source Compression Daemon',
    realSource: 'Built-in Real-World Archive (CVE / CISA)',
    publishedAt: '2026-12-13T12:00:00Z',
    isLiveRss: false,
    isLlmGenerated: false,
    codename: 'OPERATION: SHADOW_TARBALL',
    targetOrg: 'OmniRepo Build Forge',
    briefing:
      '開源壓縮套件爆出高危零日供應鏈後門！全球建置伺服器防禦暫時鬆動，黑客團夥須搶在官方緊急修補完成前提取未公開的漏洞簽章清單。',
    modifier: {
      type: 'ZERO_DAY_STORM',
      label: '零日漏洞風暴',
      description: '全場破防速度 +35%，但高頻入侵引發警覺使執法追蹤上升速度 +20%。',
    },
    nodes: [
      {
        id: 'gw-mirror',
        name: '套件鏡像入口',
        subnet: '172.18.1.1/24',
        kind: 'GATEWAY',
        x: 16,
        y: 50,
        connections: ['relay-ci', 'relay-pkg'],
        classifiedIntel: '偽裝成合法維護者的提交帳號在兩年前就已逐步取得合併權限。',
      },
      {
        id: 'relay-ci',
        name: 'CI/CD 編譯叢集',
        subnet: '172.18.4.11/24',
        kind: 'RELAY',
        x: 42,
        y: 25,
        connections: ['gw-mirror', 'db-sbom', 'vault-signing'],
        classifiedIntel: '測試腳本在特定環境變數觸發時會動態注入一段混淆機械碼。',
      },
      {
        id: 'relay-pkg',
        name: '上游發行中繼站',
        subnet: '172.18.9.33/24',
        kind: 'RELAY',
        x: 42,
        y: 75,
        connections: ['gw-mirror', 'db-cve', 'vault-signing'],
        classifiedIntel: '執法調查人員正反向追蹤過去 72 小時下載該發行版的 IP 名單。',
      },
      {
        id: 'db-sbom',
        name: '全球依賴圖譜庫',
        subnet: '172.18.30.9/24',
        kind: 'DATABASE',
        x: 68,
        y: 25,
        connections: ['relay-ci', 'vault-signing'],
        classifiedIntel: '清單顯示超過 14,000 家金融與雲端企業伺服器已載入受影響版本。',
      },
      {
        id: 'db-cve',
        name: '未公開 CVE 暫存庫',
        subnet: '172.18.45.2/24',
        kind: 'DATABASE',
        x: 68,
        y: 75,
        connections: ['relay-pkg', 'vault-signing'],
        classifiedIntel: '內含尚未對外發布的熱修補驗證 POC 與指紋辨識規則。',
      },
      {
        id: 'vault-signing',
        name: '主簽章與漏洞金庫',
        subnet: '172.18.90.100/24',
        kind: 'VAULT',
        x: 86,
        y: 50,
        connections: ['relay-ci', 'relay-pkg', 'db-sbom', 'db-cve'],
        classifiedIntel: '存放零日完整利用鏈與各大廠緊急召回金鑰的最終保險庫。',
      },
    ],
  },
  {
    id: 'crisis-interbank-sanction-freeze',
    realHeadline: 'Cross-Border Clearing Network Imposes Emergency Dual-Custody Liquidity Freeze',
    realSource: 'Built-in Real-World Archive (FinTech Security)',
    publishedAt: '2026-12-13T14:15:00Z',
    isLiveRss: false,
    isLlmGenerated: false,
    codename: 'OPERATION: FROZEN_LEDGER',
    targetOrg: 'Meridian Clearing Trust',
    briefing:
      '國際跨行清算網路因應地緣危機啟動雙重金庫鎖定協議！我們必須同時突破兩座分散式帳本金庫，才能解密並撤離被凍結的暗池資金流向表。',
    modifier: {
      type: 'DUAL_VAULT_LOCKDOWN',
      label: '雙金庫聯防鎖定',
      description: '必須同時攻破兩座 VAULT 節點（100%），核心數據才能開始撤離（EXFIL）。',
    },
    nodes: [
      {
        id: 'gw-swift',
        name: '電文前置閘道',
        subnet: '192.168.10.1/24',
        kind: 'GATEWAY',
        x: 15,
        y: 50,
        connections: ['relay-fx', 'relay-aml'],
        classifiedIntel: '高頻匯兌電文在今日凌晨 04:00 起全部改走人工複核佇列。',
      },
      {
        id: 'relay-fx',
        name: '外匯對沖路由',
        subnet: '192.168.22.5/24',
        kind: 'RELAY',
        x: 40,
        y: 25,
        connections: ['gw-swift', 'vault-east', 'db-sanction'],
        classifiedIntel: '部分離島離岸帳戶已被標記為執法機關重點誘捕目標。',
      },
      {
        id: 'relay-aml',
        name: '反洗錢監控橋接',
        subnet: '192.168.29.7/24',
        kind: 'RELAY',
        x: 40,
        y: 75,
        connections: ['gw-swift', 'vault-west', 'db-sanction'],
        classifiedIntel: '臥底探員可藉由此節點的監控規則特徵快速上傳異常交易封包。',
      },
      {
        id: 'db-sanction',
        name: '凍結名單規則庫',
        subnet: '192.168.50.12/24',
        kind: 'DATABASE',
        x: 62,
        y: 50,
        connections: ['relay-fx', 'relay-aml', 'vault-east', 'vault-west'],
        classifiedIntel: '解密顯示有兩家大型加密交易所的冷錢包私鑰託管索引亦在名單內。',
      },
      {
        id: 'vault-east',
        name: '東區主帳本金庫 A',
        subnet: '192.168.91.10/24',
        kind: 'VAULT',
        x: 84,
        y: 27,
        connections: ['relay-fx', 'db-sanction'],
        classifiedIntel: '主帳本分片 A：包含亞太區離岸清算批次密鑰。',
      },
      {
        id: 'vault-west',
        name: '西區冷備份金庫 B',
        subnet: '192.168.92.10/24',
        kind: 'VAULT',
        x: 84,
        y: 73,
        connections: ['relay-aml', 'db-sanction'],
        classifiedIntel: '主帳本分片 B：與金庫 A 聯鎖，雙雙破防後即可執行全量撤離。',
      },
    ],
  },
  {
    id: 'crisis-ai-weights-exfil',
    realHeadline: 'Frontier AI Lab Investigates Suspected Model Weights & Training Cluster Breach',
    realSource: 'Built-in Real-World Archive (AI & Compute)',
    publishedAt: '2026-12-13T16:45:00Z',
    isLiveRss: false,
    isLlmGenerated: false,
    codename: 'OPERATION: WEIGHT_HEIST',
    targetOrg: 'Hyperion Neural Foundry',
    briefing:
      '前沿 AI 實驗室疑遭內部滲透，安全團隊正全力啟動 AI 自動鑑識模型掃描系統日誌——同時內鬼也懂得利用模型漏洞更快偽造假證據！',
    modifier: {
      type: 'AI_FORENSIC_SURGE',
      label: 'AI 鑑識與偽造雙加速',
      description: '全體人員 verify（校驗鑑識）冷卻減半，但臥底 spoof（跳板嫁禍）冷卻亦減半！',
    },
    nodes: [
      {
        id: 'gw-api',
        name: '推論 API 邊界閘道',
        subnet: '10.90.0.1/24',
        kind: 'GATEWAY',
        x: 16,
        y: 50,
        connections: ['relay-gpu', 'relay-soc'],
        classifiedIntel: '大量高頻率蒸餾請求於昨晚觸發了異常邊界防護。',
      },
      {
        id: 'relay-gpu',
        name: '張量算力調度站',
        subnet: '10.90.14.8/24',
        kind: 'RELAY',
        x: 41,
        y: 26,
        connections: ['gw-api', 'db-dataset', 'vault-weights'],
        classifiedIntel: '超過 4,000 張訓練卡正臨時切換至數位鑑識重演任務。',
      },
      {
        id: 'relay-soc',
        name: 'AI 自動監控中樞',
        subnet: '10.90.18.9/24',
        kind: 'RELAY',
        x: 41,
        y: 74,
        connections: ['gw-api', 'db-prompts', 'vault-weights'],
        classifiedIntel: '系統自動標記出部分偽造雜湊特徵，等待人類調查員或黑客確認。',
      },
      {
        id: 'db-dataset',
        name: '合成語料儲存陣列',
        subnet: '10.90.40.22/24',
        kind: 'DATABASE',
        x: 68,
        y: 26,
        connections: ['relay-gpu', 'vault-weights'],
        classifiedIntel: '檔案標頭顯示包含未公開的多模態對齊評估基準集。',
      },
      {
        id: 'db-prompts',
        name: '安全護欄紅隊日誌',
        subnet: '10.90.55.17/24',
        kind: 'DATABASE',
        x: 68,
        y: 74,
        connections: ['relay-soc', 'vault-weights'],
        classifiedIntel: '記錄了 17 種尚未修補的系統級越獄提示注入手法。',
      },
      {
        id: 'vault-weights',
        name: '檢查點權重金庫',
        subnet: '10.90.99.1/24',
        kind: 'VAULT',
        x: 86,
        y: 50,
        connections: ['relay-gpu', 'relay-soc', 'db-dataset', 'db-prompts'],
        classifiedIntel: '下一代旗艦模型完整權重與加密解密金鑰所在核心。',
      },
    ],
  },
];

const KEYWORD_PROFILES = [
  {
    keywords: ['zero-day', '0-day', 'cve', 'vulnerability', 'exploit', 'ransomware', 'malware', 'backdoor', 'breach', 'hack', 'leak'],
    modifier: {
      type: 'ZERO_DAY_STORM',
      label: '零日漏洞風暴',
      description: '現實資安漏洞消息發酵中：破防速度 +35%，但執法追蹤上升速度 +20%。',
    },
    codenamePrefix: 'ZERO_DAY',
    targetOrg: 'Vanguard Cyber Clearinghouse',
    nodeTheme: ['外網邊界閘道', '漏洞通報中繼', '修補程式倉庫', '遙測指紋庫', '滲透測試沙盒', '零日情資核心金庫'],
  },
  {
    keywords: ['ai', 'llm', 'model', 'gpu', 'openai', 'gemini', 'anthropic', 'nvidia', 'chip', 'neural', 'agent'],
    modifier: {
      type: 'AI_FORENSIC_SURGE',
      label: 'AI 鑑識與偽造雙加速',
      description: '現實 AI 算力焦點事件：verify 與 spoof 冷卻雙雙減半，真假日誌交鋒白熱化！',
    },
    codenamePrefix: 'NEURAL_TRACE',
    targetOrg: 'Helios Compute Consortium',
    nodeTheme: ['推論 API 閘道', '算力調度節點', '監控鑑識橋接', '訓練語料儲存庫', '紅隊越獄日誌庫', '核心權重金庫'],
  },
  {
    keywords: ['bank', 'crypto', 'bitcoin', 'swift', 'finance', 'sanction', 'payment', 'treasury', 'exchange', 'sec', 'fund'],
    modifier: {
      type: 'DUAL_VAULT_LOCKDOWN',
      label: '雙金庫聯防鎖定',
      description: '現實金融風暴聯動：須同時攻破兩座 VAULT 金庫節點才可啟動撤離。',
    },
    codenamePrefix: 'LEDGER_LOCK',
    targetOrg: 'Apex Sovereign Settlement',
    nodeTheme: ['金融電文閘道', '跨境清算跳板', '合規監控中繼', '風控規則資料庫', '主帳本金庫 A', '冷託管金庫 B'],
  },
];

const DEFAULT_PROFILE = {
  modifier: {
    type: 'CABLE_LATENCY_DRIFT',
    label: '路由震盪延遲',
    description: '現實基礎設施波動：跨節點連線冷卻 +1s，且 Log 時間戳產生 ±3s 漂移。',
  },
  codenamePrefix: 'SIGNAL_DRIFT',
  targetOrg: 'Meridian Global Backbone',
  nodeTheme: ['主幹邊界閘道', '海底路由中繼', '身份認證樞紐', '封包鏡像遙測庫', '系統稽核日誌庫', '核心數據金庫'],
};

/**
 * Synthesizes a complete playable 6-node parallel-world scenario directly from any live RSS headline.
 */
export function synthesizeScenarioFromHeadline(headline, source = 'Live RSS', publishedAt = new Date().toISOString()) {
  const lower = String(headline || '').toLowerCase();
  let matched = DEFAULT_PROFILE;
  let bestScore = 0;
  for (const profile of KEYWORD_PROFILES) {
    const score = profile.keywords.reduce((acc, kw) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`\\b${escaped}`, 'i');
      return acc + (re.test(lower) ? 1 : 0);
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      matched = profile;
    }
  }

  const hash = crypto.createHash('sha1').update(`${headline}:${source}`).digest('hex').slice(0, 8);
  const isDualVault = matched.modifier.type === 'DUAL_VAULT_LOCKDOWN';

  const coords = isDualVault
    ? [
        { id: 'gw-1', kind: 'GATEWAY', x: 15, y: 50, conns: ['rl-1', 'rl-2'] },
        { id: 'rl-1', kind: 'RELAY', x: 40, y: 25, conns: ['gw-1', 'db-1', 'v-1'] },
        { id: 'rl-2', kind: 'RELAY', x: 40, y: 75, conns: ['gw-1', 'db-1', 'v-2'] },
        { id: 'db-1', kind: 'DATABASE', x: 62, y: 50, conns: ['rl-1', 'rl-2', 'v-1', 'v-2'] },
        { id: 'v-1', kind: 'VAULT', x: 84, y: 27, conns: ['rl-1', 'db-1'] },
        { id: 'v-2', kind: 'VAULT', x: 84, y: 73, conns: ['rl-2', 'db-1'] },
      ]
    : [
        { id: 'gw-1', kind: 'GATEWAY', x: 16, y: 50, conns: ['rl-1', 'rl-2'] },
        { id: 'rl-1', kind: 'RELAY', x: 41, y: 25, conns: ['gw-1', 'db-1', 'v-1'] },
        { id: 'rl-2', kind: 'RELAY', x: 41, y: 75, conns: ['gw-1', 'db-2', 'v-1'] },
        { id: 'db-1', kind: 'DATABASE', x: 68, y: 25, conns: ['rl-1', 'v-1'] },
        { id: 'db-2', kind: 'DATABASE', x: 68, y: 75, conns: ['rl-2', 'v-1'] },
        { id: 'v-1', kind: 'VAULT', x: 86, y: 50, conns: ['rl-1', 'rl-2', 'db-1', 'db-2'] },
      ];

  const nodes = coords.map((c, idx) => ({
    id: c.id,
    name: matched.nodeTheme[idx] || `Node ${idx + 1}`,
    subnet: `10.${70 + idx}.${(parseInt(hash.slice(0, 2), 16) + idx * 17) % 240}.0/24`,
    kind: c.kind,
    x: c.x,
    y: c.y,
    connections: c.conns,
    classifiedIntel: `與現實事件「${headline.slice(0, 56)}」關聯的平行系統加密片段 #${idx + 1}。`,
  }));

  return {
    id: `live-${hash}`,
    realHeadline: headline,
    realSource: source,
    publishedAt,
    isLiveRss: true,
    isLlmGenerated: false,
    codename: `OP: ${matched.codenamePrefix}_${hash.slice(0, 4).toUpperCase()}`,
    targetOrg: matched.targetOrg,
    briefing: `【真實脈動連動】據 ${source} 最新報導：「${headline}」。平行組織 ${matched.targetOrg} 已同步出現防護窗口，黑客團夥須在執法追蹤鎖定前完成滲透撤離！`,
    modifier: matched.modifier,
    nodes,
  };
}
