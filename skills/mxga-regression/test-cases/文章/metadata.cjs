const assert = require('node:assert/strict');
const { activate, MissingSample } = require('../公共脚本/browser.cjs');

async function compare(page, post) {
    const value = await page.evaluate(s => {
        const card = document.querySelector(s);
        const native = [...card.querySelectorAll('a[data-base-ui-tooltip-trigger]')]
            .filter(a => !a.closest('[data-article-part=body]') &&
                [location.pathname, location.pathname + '/analytics'].includes(a.pathname))
            .map(a => a.innerText.trim().replace(/\s+/g, ' ')).filter(Boolean);
        return { native, titleLine: card.querySelector('[data-article-part=title] + .mxga-article-metadata')?.innerText,
            count: card.querySelectorAll('.mxga-article-metadata').length };
    }, post);
    if (value.native.length !== 2) throw new MissingSample('缺少原生发布时间或浏览量');
    assert.equal(value.count, 1, '文章信息行数量');
    assert.equal(value.titleLine, value.native.join(' · '), '时间和浏览量匹配本次原生信息');
    return value.native;
}

module.exports = {
    async 'Func-0009'({ page, open }) {
        const post = await open('列表文章');
        const initial = await compare(page, post);
        const original = await page.url();
        await activate(page, 'a[aria-label="主页"][href="/home"]');
        await page.waitForFunction(() => location.pathname === '/home' && !document.querySelector('main [data-article-part=title]'));
        await page.evaluate(() => history.back());
        await page.waitForFunction(({ url, post }) => location.href === url && document.querySelector(post + ' .mxga-article-metadata'),
            { url: original, post });
        return { initial, returned: await compare(page, post) };
    }
};
