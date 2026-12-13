const { isFolded } = require('../全文复制/more.cjs');
const assert = require('node:assert/strict');
const { activate, open, permalink } = require('../公共脚本/browser.cjs');
const { language } = require('../Grok翻译/reply-translation.cjs');
const { inspect } = require('./inspect.cjs');
const { search } = require('./pages.cjs');

/** X 先更新地址，再替换同一帖子的列表或详情卡片。只核对目标容器中的操作。 */
async function checkTarget(page, id) {
    const post = 'main ' + permalink(id);
    const ready = await page.evaluate(async selector => {
        const deadline = performance.now() + 5000;
        const container = location.pathname === '/search' ? '[role=article][data-href]' : '[tabindex="-1"]';
        while (performance.now() < deadline) {
            const card = document.querySelector(selector);
            if (card?.parentElement.matches(container) && card.querySelector('.mxga-card-copy')?.offsetWidth
                && card.querySelector('.mxga-block')?.offsetWidth) return true;
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
        return false;
    }, post);
    assert.ok(ready, '目标页的同帖复制和屏蔽应可见');
    const state = await page.evaluate(inspect);
    const cards = state.cards.filter(card => card.id === id);
    assert.equal(cards.length, 1, '同一帖子应出现一次');
    const [card] = cards;
    assert.ok(card.copies === 1 && card.block === 1 && card.target, '同帖复制与屏蔽归属');
    return { copies: card.copies, block: card.block, target: card.target };
}

async function searchReturn(page, steps) {
    const id = '2125779541952246039';
    const post = await open(page, '搜索折叠长帖');
    const path = '/karpathy/status/' + id;
    const anchor = post + ' a[data-base-ui-tooltip-trigger][href="' + path + '"]';
    assert.ok(await page.evaluate(isFolded, post), '应从折叠长帖进入');
    steps.push({ path: search, ...await checkTarget(page, id) });
    await activate(page, anchor);
    await page.waitForFunction(path => location.pathname === path, path);
    steps.push({ path, ...await checkTarget(page, id) });
    await page.evaluate(() => history.back());
    await page.waitForFunction(url => location.pathname + location.search.replaceAll('+', '%20') === url, search);
    steps.push({ path: search, ...await checkTarget(page, id) });
    assert.ok(await page.evaluate(isFolded, post), '返回后仍为折叠卡片');
}

async function composeReturn(page, steps) {
    const post = await open(page, '外语短回复');
    const id = '2130775887951933824';
    const path = '/pavelsvitek/status/' + id;
    const original = await language(page, post, 'en');
    const translated = await language(page, post, 'zh');
    assert.ok(translated.text && translated.text !== original.text, '译文与原文应可区分');
    const same = s => document.querySelector(s + ' .mxga-translated-text:not([hidden])')?.textContent.trim();
    steps.push({ path, ...await checkTarget(page, id), translated: translated.text.length });
    await page.click('a[href="/compose/post"][aria-label]', { label: '打开空白发帖弹窗' });
    await page.waitForSelector('[role=dialog]');
    try {
        assert.equal(await page.evaluate(same, post), translated.text, '弹窗背景应保持译文');
        steps.push({ path: '/compose/post', ...await checkTarget(page, id), sameText: true });
    } finally {
        await page.keyboard.press('Escape');
    }
    await page.waitForSelector('[role=dialog]', { state: 'hidden' });
    assert.equal(await page.evaluate(same, post), translated.text, '关闭弹窗应保持译文');
    assert.deepEqual(await language(page, post, 'en'), original, '应恢复同一条原文');
    steps.push({ path, ...await checkTarget(page, id), restored: true });
}

module.exports = { 'Flow-0002': searchReturn, 'Flow-0003': composeReturn };
