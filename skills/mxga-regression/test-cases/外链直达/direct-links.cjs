const assert = require('node:assert/strict');
const { row } = require('../公共脚本/browser.cjs');

module.exports = {
    async 'Func-0018'({ page, open }) {
        const post = await open('正文外链');
        const href = await page.evaluate(s => [...document.querySelector(s).querySelectorAll('a[href]')]
            .find(a => a.innerText.includes('alphaxiv.org'))?.href, post);
        assert.equal(href, 'https://www.alphaxiv.org/', '正文外链');
    },
    async 'Func-0019'({ page, open }) {
        await open('作者简介');
        await page.hover('main ' + row + ' a[href="/tison1096"]:not([data-post-avatar] *) >> nth=0', { label: '查看作者悬浮卡' });
        const selector = 'a[href]:not(main *)';
        await page.waitForFunction(s => [...document.querySelectorAll(s)]
            .some(a => a.innerText.includes('github.com/tisonkun') && a.offsetWidth), selector, { timeout: 3500 });
        const href = await page.evaluate(s => [...document.querySelectorAll(s)]
            .find(a => a.innerText.includes('github.com/tisonkun') && a.offsetWidth)?.href, selector);
        assert.equal(href, 'https://github.com/tisonkun/', '悬浮卡外链');
    }
};
