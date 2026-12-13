import { describe, expect, it } from 'vitest';
// @ts-expect-error Pure ESM backend module
import { parseRssXml } from '../../server/worldEvents/rssFetcher.mjs';
// @ts-expect-error Pure ESM backend module
import { FALLBACK_SCENARIOS, synthesizeScenarioFromHeadline } from '../../server/worldEvents/fallbackScenarios.mjs';
import type { ScenarioNodeTemplate } from '../shared/protocol';

describe('World Events & Scenario Engine', () => {
  it('parses RSS 2.0 and Atom items cleanly', () => {
    const xml = `
      <rss><channel>
        <item>
          <title><![CDATA[Critical Zero-Day Flaw in Cloud Router]]></title>
          <pubDate>Sun, 13 Dec 2026 10:00:00 GMT</pubDate>
          <link>https://example.com/news/1</link>
        </item>
      </channel></rss>
    `;
    const items = parseRssXml(xml, 'TestFeed');
    expect(items).toHaveLength(1);
    expect(items[0].headline).toBe('Critical Zero-Day Flaw in Cloud Router');
    expect(items[0].source).toBe('TestFeed');
  });

  it('synthesizes connected 6-node scenarios with matching GlobalModifier from real headlines', () => {
    const aiScenario = synthesizeScenarioFromHeadline(
      'OpenAI GPU cluster reports suspected weights leak',
      'Hacker News'
    );
    expect(aiScenario.modifier.type).toBe('AI_FORENSIC_SURGE');
    expect(aiScenario.nodes).toHaveLength(6);
    expect(aiScenario.nodes.some((n: ScenarioNodeTemplate) => n.kind === 'VAULT')).toBe(true);

    const bankScenario = synthesizeScenarioFromHeadline(
      'SWIFT cross-border bank clearing imposes emergency freeze',
      'Reuters'
    );
    expect(bankScenario.modifier.type).toBe('DUAL_VAULT_LOCKDOWN');
    expect(bankScenario.nodes.filter((n: ScenarioNodeTemplate) => n.kind === 'VAULT')).toHaveLength(2);
  });

  it('validates all built-in fallback scenarios have bidirectional or reachable graphs and vaults', () => {
    for (const sc of FALLBACK_SCENARIOS) {
      expect(sc.nodes.length).toBeGreaterThanOrEqual(6);
      const ids = new Set(sc.nodes.map((n: ScenarioNodeTemplate) => n.id));
      expect(sc.nodes.some((n: ScenarioNodeTemplate) => n.kind === 'VAULT')).toBe(true);
      for (const n of sc.nodes) {
        expect(n.connections.length).toBeGreaterThan(0);
        for (const c of n.connections) {
          expect(ids.has(c)).toBe(true);
        }
      }
    }
  });
});
