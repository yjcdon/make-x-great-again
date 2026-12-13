const assert = require('node:assert/strict');
const { MissingSample, row } = require('../公共脚本/browser.cjs');

/** 在当前测试标签捕获第一个文档请求，阻止目标站加载。只改变打开窗口的方式。 */
async function firstRequest(page, { scope, label, url }) {
    const params = { scope, label };
    await page.waitForFunction(({ scope, label }) => [...document.querySelectorAll(scope)]
        .some(a => a.offsetWidth && a.innerText.includes(label)), params, { timeout: 3500 });
    await page.cdp('Network.enable');
    try {
        await page.cdp('Network.setBlockedURLs', { urls: ['http://*', 'https://*'] });
        await page.events();
        await page.evaluate(({ scope, label }) => {
            const anchor = [...document.querySelectorAll(scope)].find(a => a.offsetWidth && a.innerText.includes(label));
            anchor.target = '_self';
            anchor.click();
        }, params);
        const deadline = Date.now() + 4000;
        while (Date.now() < deadline) {
            const event = (await page.events()).find(e => e.method === 'Network.requestWillBeSent'
                && e.params.type === 'Document' && e.params.request.url.startsWith('http'));
            if (event) {
                assert.equal(event.params.request.url, url, '首次文档请求应为完整网址');
                return url;
            }
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new MissingSample('未捕获首次导航请求');
    } finally {
        await page.cdp('Network.setBlockedURLs', { urls: [] });
        await page.cdp('Network.disable');
    }
}

module.exports = {
    async 'Func-0020'({ page, open }) {
        const github = { label: 'github.com/tisonkun', url: 'https://github.com/tisonkun/' };
        const post = await open('正文外链');
        const body = await firstRequest(page, { scope: post + ' a[href]', label: 'alphaxiv.org', url: 'https://www.alphaxiv.org/' });
        await open('引用帖');
        const aside = await firstRequest(page, { ...github, scope: 'aside a[href]' });
        await open('作者简介');
        const profile = await firstRequest(page, { ...github, scope: 'main a[href]:not(article *)' });
        await open('作者简介');
        await page.hover('main ' + row + ' a[href="/tison1096"]:not([data-post-avatar] *) >> nth=0', { label: '查看悬浮资料外链' });
        const hover = await firstRequest(page, { ...github, scope: 'a[href]:not(main *,aside *)' });
        return { body, aside, profile, hover };
    }
};
