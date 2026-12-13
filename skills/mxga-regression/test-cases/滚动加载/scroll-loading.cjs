const { allowTimeout } = require('../跨页巡检/patrol.cjs');
const assert = require('node:assert/strict');
const { MissingSample } = require('../公共脚本/browser.cjs');
const { inspect } = require('../跨页巡检/inspect.cjs');

module.exports = {
    async 'Func-0035'({ page, open }) {
        await open('普通讨论串');
        const start = await page.evaluate(inspect);
        const initial = start.cards.map(card => card.id);
        const fresh = state => state.cards.filter(c => c.id && !initial.includes(c.id) && c.more && !c.own && c.content);
        const viewport = await page.evaluate(() => [innerWidth / 2, innerHeight / 2]);
        await page.mouse.move(...viewport, { label: '定位讨论串主栏' });
        for (let i = 0; i < 8; i++) {
            await page.mouse.wheel(0, viewport[1] * 3, { label: '滚动加载更多回复' });
            if (new Set(fresh(await page.evaluate(inspect)).map(c => c.id)).size >= 2) break;
        }
        await page.waitForFunction(ids => [...document.querySelectorAll('main [data-href*="/status/"]')]
            .filter(a => !ids.includes(a.dataset.href.split('/').at(-1)) && a.querySelector('.mxga-block:not([hidden])')).length >= 2,
        initial, { timeout: 4000 }).catch(allowTimeout);
        const cards = fresh(await page.evaluate(inspect));
        if (new Set(cards.map(c => c.id)).size < 2) throw new MissingSample('不足两条新回复');
        for (const card of cards) {
            assert.equal(card.copies, 1, '新回复复制按钮数量');
            assert.ok(card.block === 1 && card.target, '新回复屏蔽目标');
        }
        return { newReplies: cards.length };
    }
};
