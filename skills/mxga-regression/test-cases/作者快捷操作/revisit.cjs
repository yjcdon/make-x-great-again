const assert = require('node:assert/strict');
const { activate, MissingSample, permalink } = require('../公共脚本/browser.cjs');
const { inspect } = require('../跨页巡检/inspect.cjs');

function matchesCount(label, count) {
    const match = label.replaceAll(',', '').match(/^(\d+)(?:\.(\d+))?([万亿]?)$/);
    if (!match) return false;
    const unit = { 万: 10000, 亿: 100000000, '': 1 }[match[3]];
    const precision = 10 ** (match[2]?.length || 0);
    return Math.round(count * precision / unit) === Number(match[1] + (match[2] || ''));
}

async function counts({ page, open }) {
    await open('他人帖子');
    const data = await page.evaluate(() => {
        const label = suffix => document.querySelector('main a[href="/karpathy/' + suffix + '"] span')?.innerText;
        return { following: label('following'), followers: label('verified_followers') || label('followers'),
            text: document.querySelector('main [data-href^="/karpathy/status/"] .mxga-counts:not([hidden])')?.innerText };
    });
    if (!data.following || !data.followers) throw new MissingSample('缺少原生主页人数');
    const match = data.text?.replaceAll(',', '').match(/^(\d+) 正在关注 \/ (\d+) 关注者$/);
    assert.ok(match && matchesCount(data.following, +match[1]) && matchesCount(data.followers, +match[2]), '同一作者关注数和关注者数');
    return data;
}

async function thread({ page, open }) {
    await open('上游与当前回复');
    const ids = ['2129963524575383967', '2129988427634667736'];
    const path = '/tison1096/status/' + ids[0];
    const verify = async () => {
        await page.waitForFunction(ids => ids.every(id => document.querySelector('main article:has(a[href$="/status/' +
            id + '"]) .mxga-counts:not([hidden])')), ids, { timeout: 5000 });
        const state = await page.evaluate(inspect);
        assert.equal(state.nested, 0, '引用内部没有扩展按钮');
        for (const id of ids) {
            const cards = state.cards.filter(c => c.id === id);
            const [card] = cards;
            assert.ok(cards.length === 1 && card.target && card.copies === 1 && card.block === 1 && card.follow === 1,
                '上游和回复的作者及按钮归属');
        }
    };
    await verify();
    await activate(page, 'main ' + permalink(ids[0]) + ' a[data-base-ui-tooltip-trigger][href="' + path + '"]');
    await page.waitForFunction(path => location.pathname === path && document.querySelector('main [tabindex="-1"] .mxga-card-copy'), path);
    await page.evaluate(() => history.back());
    await page.waitForFunction(id => location.pathname.endsWith('/status/' + id), ids[1]);
    await verify();
    return { ids, returned: true };
}

module.exports = { matchesCount, revisit: { 'Func-0015': counts, 'Func-0016': thread } };
