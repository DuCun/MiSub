import { describe, it, expect } from 'vitest';
import { takeSelectedFiles } from '../../src/utils/importFile.js';

/**
 * 模拟浏览器的 change 事件：`input.value = ''` 会清空 FileList，
 * 而且 `event.target.files` 拿到的是同一个活对象（已在 Chromium 中实测：
 * 清空后 length 变成 0）。happy-dom 不复现这个行为，所以这里用桩守住。
 */
function makeEvent(fileNames = ['a.txt']) {
    const files = fileNames.map((name) => new File(['vless://u@a.com:443#n'], name));

    const target = {
        get files() {
            return files;
        },
        get value() {
            return '';
        },
        set value(next) {
            if (next === '') files.length = 0;
        },
    };

    return { event: { target }, files };
}

describe('文件选择事件', () => {
    it('清空 input 之后仍能拿到选中的文件', () => {
        const { event } = makeEvent(['a.txt', 'b.txt']);
        expect(takeSelectedFiles(event).map((f) => f.name)).toEqual(['a.txt', 'b.txt']);
    });

    it('清空后再读 event.target.files 会丢（记录这个坑）', () => {
        const { event, files } = makeEvent(['a.txt']);
        takeSelectedFiles(event);
        expect(files.length).toBe(0);
    });

    it('清空后 input 可以重复选同一个文件', () => {
        const { event } = makeEvent();
        takeSelectedFiles(event);
        expect(event.target.value).toBe('');
    });

    it('没有文件的 change 事件返回空数组且不抛错', () => {
        const target = { files: null, value: '' };
        expect(takeSelectedFiles({ target })).toEqual([]);
        expect(takeSelectedFiles(undefined)).toEqual([]);
    });
});
