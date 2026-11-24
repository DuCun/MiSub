import { describe, it, expect } from 'vitest';
import { urlToClashProxy } from '../../functions/utils/url-to-clash.js';
import { convertClashProxyToUrl } from '../../functions/utils/clash-to-url.js';

const UUID = 'b831381d-6324-4d53-ad4f-8cda48b30811';
const ECH = 'AEX+DQBB0QAgACA=';

function roundTrip(proxy) {
    return urlToClashProxy(
        convertClashProxyToUrl({
            name: 'n',
            type: 'vless',
            server: 'example.com',
            port: 443,
            uuid: UUID,
            ...proxy,
        })
    );
}

const base = { name: 'n', type: 'vless', server: 'example.com', port: 443, uuid: UUID };

describe('VLESS URI 往返的 alpn / udp / ech', () => {
    it('保留 alpn 数组', () => {
        expect(roundTrip({ alpn: ['h2'] }).alpn).toEqual(['h2']);
        expect(roundTrip({ alpn: ['h3'] }).alpn).toEqual(['h3']);
        expect(roundTrip({ alpn: ['h2', 'http/1.1'] }).alpn).toEqual(['h2', 'http/1.1']);
    });

    it('保留 udp 的 true 与 false', () => {
        expect(roundTrip({ udp: true }).udp).toBe(true);
        expect(roundTrip({ udp: false }).udp).toBe(false);
    });

    it('udp 缺省时不凭空写入', () => {
        expect(roundTrip({})).not.toHaveProperty('udp');
    });

    it('保留 ech-opts.config', () => {
        const back = roundTrip({ 'ech-opts': { enable: true, config: ECH } });
        expect(back['ech-opts']).toEqual({ enable: true, config: ECH });
    });

    it('把 url-safe / 无填充的 ech 补齐成 mihomo 能解的 base64', () => {
        const back = urlToClashProxy(
            `vless://${UUID}@example.com:443?encryption=none&ech=AEX-DQBB0QAgACA`
        );
        expect(back['ech-opts']).toEqual({ enable: true, config: 'AEX+DQBB0QAgACA=' });
    });

    it('ech 关闭时不写入 ech 参数', () => {
        const url = convertClashProxyToUrl({
            ...base,
            'ech-opts': { enable: false, 'query-server-name': 'rty.com' },
        });
        expect(url).not.toContain('ech=');
    });

    it('导出的 alpn/udp 能被 Xray 系客户端忽略而不报错', () => {
        const url = convertClashProxyToUrl({ ...base, alpn: ['h2'], udp: true });
        expect(url).toContain('alpn=h2');
        expect(url).toContain('udp=1');
    });
});
