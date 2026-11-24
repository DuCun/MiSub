/**
 * 导入预览的内容形态识别。
 *
 * 编辑框里的内容可能是「一行一个链接」，也可能是 Clash/mihomo YAML、JSON 配置
 * 或 base64 订阅体。后三种按行拆开会得到一堆 `- {`、`name: "..."` 这样的碎片，
 * 预览就会显示成「未知 / 节点 1」——所以先在这里认形态，把节点取出来。
 */
import yaml from 'js-yaml';

const isPlainObject = (value) =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

/** 补齐 base64 的填充并转成标准字符集（url-safe 也能解） */
export function normalizeBase64(value) {
    const standard = String(value || '')
        .replace(/-/g, '+')
        .replace(/_/g, '/');
    return standard + '='.repeat((4 - (standard.length % 4)) % 4);
}

function decodeBase64Text(value) {
    const binary = atob(normalizeBase64(value));
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
}

function proxiesFromYamlText(text) {
    const parsed = yaml.load(text);
    const list = isPlainObject(parsed) ? (parsed.proxies ?? parsed.Proxy) : undefined;
    return Array.isArray(list) ? list.filter(isPlainObject) : null;
}

function proxiesFromJson(text) {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
        const list = parsed.filter(isPlainObject);
        return list.length ? list : null;
    }
    const list = isPlainObject(parsed) ? parsed.proxies : undefined;
    return Array.isArray(list) ? list.filter(isPlainObject) : null;
}

/**
 * @param {string} text 编辑框内容
 * @returns {{ format: 'yaml'|'json'|'base64'|'lines'|'empty', entries: (string|object)[] }}
 *          yaml/json 时 entries 是 Clash 节点对象，其余是分享链接字符串
 */
export function detectImportContent(text) {
    const raw = String(text || '');
    const trimmed = raw.trim();
    if (!trimmed) return { format: 'empty', entries: [] };

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
            const entries = proxiesFromJson(trimmed);
            if (entries) return { format: 'json', entries };
        } catch {
            // 不是合法 JSON，继续往下判断
        }
    }

    if (/\bproxies["']?\s*:/.test(raw)) {
        try {
            const entries = proxiesFromYamlText(raw);
            if (entries) return { format: 'yaml', entries };
        } catch {
            // YAML 里有语法错误（用户还在输入），退回逐行
        }
    }

    const compact = raw.replace(/\s/g, '');
    if (compact.length > 20 && /^[A-Za-z0-9+/_-]+={0,2}$/.test(compact)) {
        try {
            const decoded = decodeBase64Text(compact);
            if (/^\w+:\/\//m.test(decoded)) {
                return { format: 'base64', entries: splitLinkLines(decoded) };
            }
        } catch {
            // 解不出来就按普通文本处理
        }
    }

    return { format: 'lines', entries: splitLinkLines(raw) };
}

export function splitLinkLines(text) {
    return String(text || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
}
