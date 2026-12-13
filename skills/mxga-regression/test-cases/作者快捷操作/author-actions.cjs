const assert = require('node:assert/strict');
const { activate, permalink, MissingSample } = require('../公共脚本/browser.cjs');

async function layout({ page, open }, name, handle) {
    await open(name);
    const path = await page.evaluate(author => [...document.querySelectorAll('main [data-href]')].find(wrapper =>
        wrapper.dataset.href.startsWith('/' + author + '/status/') && wrapper.querySelector('div.whitespace-pre-wrap'))?.dataset.href, handle);
    if (!path) throw new MissingSample('主页缺少本人正文样本');
    return page.evaluate(selector => {
        const post = document.querySelector(selector);
        const copies = post.querySelectorAll('.mxga-card-copy');
        const grok = post.querySelector('button:has(use[href="#icon-logo-grok"],svg[data-icon="icon-logo-grok"])');
        const copy = copies[0];
        const block = post.querySelector('.mxga-block');
        const center = node => node.getBoundingClientRect().top + node.getBoundingClientRect().height / 2;
        return {
            copies: copies.length, visible: !!copy?.offsetWidth, grok: !!grok,
            beside: !!copy?.nextElementSibling?.contains(grok),
            rowHidden: !post.querySelector('.mxga-action-row')?.offsetWidth,
            aligned: !!(block?.offsetWidth && copy?.closest('.mxga-action-row') && Math.abs(center(copy) - center(block)) < 2)
        };
    }, 'main ' + permalink(path.split('/').at(-1)));
}

async function relation({ page, open }, expected) {
    const samples = expected === 'follow' ? ['三图帖', '正文外链', '引用帖'] : ['正文外链', '三图帖', '引用帖'];
    for (const name of samples) {
        const post = await open(name);
        const author = new URL(await page.url()).pathname.split('/')[1].toLowerCase();
        const trigger = post + ' button:has(use[href="#icon-more-dots-hor"])';
        await activate(page, trigger);
        try {
            await page.waitForSelector('[role=menu][data-open] [role=menuitem]');
            const actions = await page.evaluate(() => [...document.querySelectorAll('[role=menu][data-open] [role=menuitem]')]
                .map(e => e.innerText.replace(/\p{Cf}/gu, '').trim().toLowerCase()));
            const labels = expected === 'follow' ? ['关注', 'follow'] : ['取消关注', 'unfollow'];
            if (!labels.some(label => actions.includes(label + ' @' + author))) continue;
            const shortcut = await page.evaluate(s => {
                const button = document.querySelector(s + ' .mxga-follow:not([hidden])');
                return [button?.dataset.action, button?.innerText];
            }, post);
            assert.deepEqual(shortcut, [expected, expected === 'follow' ? '关注' : '取关'], '快捷操作与原生菜单一致');
            return { sample: name };
        } finally {
            await page.keyboard.press('Escape');
        }
    }
    throw new MissingSample('未找到目标关注关系');
}

module.exports = {
    async 'Func-0010'(context) {
        const l = await layout(context, '他人帖子', 'karpathy');
        assert.ok(l.copies === 1 && l.visible && l.aligned, '复制与屏蔽应同排');
    },
    async 'Func-0011'(context) {
        const l = await layout(context, '本人帖子', 'yjcdon');
        if (!l.grok) throw new MissingSample('缺少原生 Grok');
        assert.ok(l.copies === 1 && l.visible && l.beside && l.rowHidden, '本人复制紧邻 Grok');
    },
    'Func-0012': context => relation(context, 'follow'),
    'Func-0013': context => relation(context, 'unfollow')
};
