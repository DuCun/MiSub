import { describe, it, expect } from 'vitest';
import { urlToClashProxy } from '../../functions/utils/url-to-clash.js';
import { convertClashProxyToUrl } from '../../functions/utils/clash-to-url.js';

const UUID = 'b831381d-6324-4d53-ad4f-8cda48b30811';
const ENC = 'mlkem768x25519plus.native.0rtt.ptjHQxBQxTJ9MWr2cd5qWIflBSACHOevTauCQwa_71U';

function vless(query) {
    return `vless://${UUID}@example.com:443?${query}#node`;
}

describe('VLESS Encryption 字段', () => {
    it('URI 导入时保留 encryption', () => {
        const proxy = urlToClashProxy(
            vless(`type=xhttp&security=reality&pbk=k&sid=s&encryption=${ENC}`)
        );
        expect(proxy.encryption).toBe(ENC);
    });

    it('encryption=none 不写入节点', () => {
        const proxy = urlToClashProxy(vless('type=tcp&security=tls&encryption=none'));
        expect(proxy).not.toHaveProperty('encryption');
    });

    it('通过 Clash → URI → Clash 往返不丢 encryption', () => {
        const fromUri = urlToClashProxy(vless(`type=xhttp&security=reality&encryption=${ENC}`));
        const uri = convertClashProxyToUrl(fromUri);
        expect(uri).toContain(`encryption=${ENC}`);
        expect(urlToClashProxy(uri).encryption).toBe(ENC);
    });

    it('base64 中的 + 不被 URLSearchParams 的空格吞掉', () => {
        const withPlus = 'mlkem768x25519plus.native.0rtt.a+b/c=';
        const proxy = urlToClashProxy(vless(`type=tcp&security=tls&encryption=${withPlus}`));
        expect(proxy.encryption).toBe(withPlus);
    });
});

describe('flow 与底层传输的兼容性', () => {
    const vision = 'flow=xtls-rprx-vision';

    it('xhttp 无 encryption 时丢弃 flow', () => {
        const proxy = urlToClashProxy(vless(`type=xhttp&security=reality&${vision}`));
        expect(proxy).not.toHaveProperty('flow');
    });

    it('xhttp 有 encryption 时保留 flow', () => {
        const proxy = urlToClashProxy(
            vless(`type=xhttp&security=reality&encryption=${ENC}&${vision}`)
        );
        expect(proxy.flow).toBe('xtls-rprx-vision');
    });

    it('tcp + reality 保留 flow', () => {
        const proxy = urlToClashProxy(vless(`type=tcp&security=reality&pbk=k&${vision}`));
        expect(proxy.flow).toBe('xtls-rprx-vision');
    });

    it('grpc 等其它传输不受影响（保持原有行为）', () => {
        const proxy = urlToClashProxy(
            vless('type=grpc&security=reality&pbk=k&serviceName=update&mode=gun&' + vision)
        );
        expect(proxy.flow).toBe('xtls-rprx-vision');
    });
});
