const assert = require('node:assert/strict');
const { MissingSample } = require('../公共脚本/browser.cjs');

/** 用 X 的视频封面标识核对复制出的 MP4。实际编辑器播放由 AI 复核。 */
async function videos({ page, open, copy }) {
    const evidence = [];
    for (const [name, count] of [['视频帖', 1], ['视频文章', 3]]) {
        const post = await open(name);
        const text = await copy();
        await page.waitForFunction(({ post, count }) => document.querySelectorAll(post + ' video').length === count,
            { post, count }, { timeout: 5000 });
        const expected = await page.evaluate(s => [...document.querySelector(s).querySelectorAll('video')]
            .map(video => [video.src, video.currentSrc, video.poster].map(value =>
                value.match(/(?:ext_tw|amplify)_video(?:_thumb)?\/(\d+)\//)?.[1]).find(Boolean)), post);
        const urls = [...text.matchAll(/<video [^>]*src="(https:\/\/video\.twimg\.com\/[^"]+\.mp4(?:\?[^"]*)?)"/g)]
            .map(m => m[1]);
        assert.equal(urls.length, count, name + ' 视频数量');
        if (expected.length !== count || expected.some(id => !id)) throw new MissingSample(name + ' 原生视频标识不足');
        for (const [i, url] of urls.entries()) {
            assert.ok(new URL(url).pathname.split('/').includes(expected[i]), '视频归属和顺序');
        }
        evidence.push({ name, count, mediaIds: expected });
    }
    return evidence;
}

module.exports = { 'Func-0024': videos };
