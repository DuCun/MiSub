import { describe, it, expect } from 'vitest';
import { needsServerParsing } from '../../src/composables/useBulkImportLogic.js';
import { parseNodeList } from '../../functions/modules/utils/node-parser.js';

const VLESS = 'vless://u@a.com:443?type=ws#n1';
const TROJAN = 'trojan://p@b.com:443#n2';
const PLAIN = `${VLESS}\n${TROJAN}`;
const BASE64 = btoa(PLAIN);
const BASE64_WRAPPED = BASE64.replace(/(.{76})/g, '$1\n');

const CLASH_PROXY = { name: 'n1', type: 'vless', server: 'a.com', port: 443, uuid: 'u' };
const INLINE_PROVIDERS = { demo: { type: 'inline', payload: [CLASH_PROXY] } };

const CASES = {
    'Clash YAML': `proxies:\n  - ${JSON.stringify(CLASH_PROXY)}`,
    '带引号字段的 Clash YAML': `"proxies":\n  - ${JSON.stringify(CLASH_PROXY)}`,
    'Clash JSON': JSON.stringify({ proxies: [CLASH_PROXY] }),
    'Mihomo inline JSON': JSON.stringify({ 'proxy-providers': INLINE_PROVIDERS }),
    'Mihomo inline YAML': `proxy-providers:\n  demo:\n    type: inline\n    payload:\n      - ${JSON.stringify(CLASH_PROXY)}`,
    '带引号字段的 Mihomo inline YAML': `'proxy-providers':\n  demo:\n    type: inline\n    payload:\n      - ${JSON.stringify(CLASH_PROXY)}`,
    'JSON 节点数组': JSON.stringify([CLASH_PROXY]),
    'sing-box outbounds': JSON.stringify({
        outbounds: [{ type: 'vless', tag: 'n1', server: 'a.com', server_port: 443, uuid: 'u' }],
    }),
    '单行流式 YAML': `{proxies: [${JSON.stringify(CLASH_PROXY)}]}`,
};

describe('文件导入的格式识别', () => {
    it('纯文本节点列表不走后端', () => {
        expect(needsServerParsing(PLAIN)).toBe(false);
    });

    it('base64 订阅体必须交给后端解码', () => {
        expect(needsServerParsing(BASE64)).toBe(true);
        expect(needsServerParsing(BASE64_WRAPPED)).toBe(true);
    });

    it('后端能解出 base64 里的节点', () => {
        expect(parseNodeList(BASE64).map((n) => n.url)).toEqual([VLESS, TROJAN]);
        expect(parseNodeList(BASE64_WRAPPED)).toHaveLength(2);
    });

    it('同时解析顶层节点和内嵌节点，跳过远程节点提供者', () => {
        const text = JSON.stringify({
            proxies: [{ ...CLASH_PROXY, name: 'top-level' }],
            'proxy-providers': {
                ...INLINE_PROVIDERS,
                remote: { type: 'http', url: 'https://example.invalid/sub.yaml' },
            },
        });
        expect(needsServerParsing(text)).toBe(true);
        expect(parseNodeList(text).map((node) => new URL(node.url).hash)).toEqual([
            '#top-level',
            '#n1',
        ]);
    });

    for (const [label, text] of Object.entries(CASES)) {
        it(`${label} 会被路由到后端并解析出节点`, () => {
            expect(needsServerParsing(text)).toBe(true);
            expect(parseNodeList(text).length).toBe(1);
        });
    }
});
