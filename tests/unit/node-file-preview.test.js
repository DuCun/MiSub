import { describe, it, expect } from 'vitest';
import { detectImportContent, normalizeBase64 } from '../../src/utils/nodeFilePreview.js';

const CLASH_YAML = `proxies:
  - {
    name: "🇺🇸 s",
    type: "vless",
    server: "1.1.1.1",
    port: 443,
    uuid: "u"
  }
  - {
    name: "🇯🇵 t",
    type: "trojan",
    server: "2.2.2.2",
    port: 443,
    password: "p"
  }
`;

describe('导入预览的内容形态识别', () => {
    it('Clash/mihomo YAML 取出真实节点，而不是按行拆成碎片', () => {
        const { format, entries } = detectImportContent(CLASH_YAML);
        expect(format).toBe('yaml');
        expect(entries).toHaveLength(2);
        expect(entries.map((e) => [e.name, e.type])).toEqual([
            ['🇺🇸 s', 'vless'],
            ['🇯🇵 t', 'trojan'],
        ]);
    });

    it('Clash JSON 配置同样取出 proxies', () => {
        const text = JSON.stringify({
            proxies: [{ name: 'a', type: 'vless', server: 'a.com', port: 443, uuid: 'u' }],
        });
        const { format, entries } = detectImportContent(text);
        expect(format).toBe('json');
        expect(entries[0]).toMatchObject({ name: 'a', type: 'vless' });
    });

    it('裸 JSON 节点数组', () => {
        const text = JSON.stringify([
            { name: 'a', type: 'ss', server: 'a.com', port: 8388, cipher: 'aes-256-gcm' },
        ]);
        expect(detectImportContent(text)).toMatchObject({ format: 'json' });
    });

    it('base64 订阅体先解码再按行拆', () => {
        const plain = 'vless://u@a.com:443#n1\ntrojan://p@b.com:443#n2';
        const { format, entries } = detectImportContent(btoa(plain));
        expect(format).toBe('base64');
        expect(entries).toEqual(['vless://u@a.com:443#n1', 'trojan://p@b.com:443#n2']);
    });

    it('base64 带 76 列换行也能解', () => {
        const plain = 'vless://u@a.com:443#n1\ntrojan://p@b.com:443#n2';
        const wrapped = btoa(plain).replace(/(.{76})/g, '$1\n');
        expect(detectImportContent(wrapped).format).toBe('base64');
    });

    it('普通逐行链接保持原样', () => {
        const text = 'vless://u@a.com:443#n1\n\n  trojan://p@b.com:443#n2  ';
        const { format, entries } = detectImportContent(text);
        expect(format).toBe('lines');
        expect(entries).toEqual(['vless://u@a.com:443#n1', 'trojan://p@b.com:443#n2']);
    });

    it('YAML 写坏时退回逐行，不抛错', () => {
        const broken = 'proxies:\n  - {name: "x", type: vless\n';
        expect(() => detectImportContent(broken)).not.toThrow();
    });

    it('空内容返回 empty', () => {
        expect(detectImportContent('   ')).toEqual({ format: 'empty', entries: [] });
        expect(detectImportContent(undefined)).toEqual({ format: 'empty', entries: [] });
    });

    it('normalizeBase64 补齐填充并转标准字符集', () => {
        expect(normalizeBase64('AEX-DQBB0QAgACA')).toBe('AEX+DQBB0QAgACA=');
        expect(normalizeBase64('AEX+DQBB0QAgACA=')).toBe('AEX+DQBB0QAgACA=');
    });
});
