const assert = require('node:assert/strict');
const { body, MissingSample, permalink } = require('../公共脚本/browser.cjs');
const { allowTimeout } = require('../跨页巡检/patrol.cjs');

async function ownPost({ page, open, copy }) {
    await open('本人帖子');
    const id = '2125791290445246827';
    const selector = 'main ' + permalink(id);
    const sample = await page.evaluate(() => {
        const main = document.querySelector('main').getBoundingClientRect();
        return [main.x + main.width / 2, innerHeight / 2];
    });
    await page.mouse.move(...sample, { label: '定位本人帖子列表' });
    for (let i = 0; i < 35; i++) {
        if (await page.evaluate(s => !!document.querySelector(s), selector)) break;
        await page.mouse.wheel(0, sample[1] * 3, { label: '寻找本人折叠图文' });
    }
    await page.waitForFunction(s => document.querySelector(s + ' .mxga-card-copy-inline'), selector,
        { timeout: 2500 }).catch(allowTimeout);
    if (!await page.evaluate(isFolded, selector)) throw new MissingSample('主页没有挂载指定折叠图文');
    const text = await copy(selector);
    assert.ok(await page.evaluate(isFolded, selector), '本人帖复制后应保持折叠');
    const detail = await open('本人图文');
    const expected = await page.evaluate(({ detail, body }) => {
        const post = document.querySelector(detail);
        return { full: post.querySelector(body).innerText.trim(),
            images: [...post.querySelectorAll('img[src*="twimg.com/media/"]')].map(img => new URL(img.src).pathname) };
    }, { detail, body });
    const parts = text.split('\n\n![');
    assert.equal(parts.length, 2, '仅包含一张 Markdown 图片');
    assert.equal(parts[0], expected.full, '正文逐字匹配详情');
    const image = parts[1].match(/^[^\]]+\]\((https:\/\/pbs\.twimg\.com\/media\/[^)]+)\)$/);
    assert.ok(image, 'Markdown 图片地址');
    assert.deepEqual(expected.images, [new URL(image[1]).pathname], '详情图片一致');
    return { length: parts[0].length, images: 1 };
}

/** 只认可正文的展开按钮，排除带语言属性的插件按钮。 */
function isFolded(post) {
    return [...document.querySelectorAll(post + ' div.whitespace-pre-wrap button[lang]')]
        .some(b => b.offsetWidth && /^(显示更多|Show more)$/i.test(b.innerText.trim()));
}

function layout(selector) {
    const card = document.querySelector(selector);
    const btn = card.querySelector('button.mxga-card-copy');
    const block = card.querySelector('button.mxga-block');
    const center = el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x + width / 2, y + height / 2];
    };
    return { copy: center(btn), block: center(block), label: btn.ariaLabel,
        visible: !!(btn.offsetWidth && block.offsetWidth), icon: btn.querySelector('svg')?.innerHTML };
}

async function feedback({ page, open, copy }) {
    const checks = [];
    for (const name of ['正文外链', '搜索折叠长帖', '列表文章']) {
        const post = await open(name);
        const before = await page.evaluate(layout, post);
        assert.ok(before.visible && before.icon && before.label === '复制全文', name + ' 复制按钮初态');
        assert.ok(Math.abs(before.copy[1] - before.block[1]) < 2, name + ' 与屏蔽按钮对齐');
        await copy();
        const during = await page.evaluate(layout, post);
        assert.ok(during.label === '已复制' && during.icon && during.icon !== before.icon, name + ' 成功图标切换');
        await page.waitForFunction(s => document.querySelector(s + ' button.mxga-card-copy')?.ariaLabel === '复制全文',
            post, { timeout: 2500 });
        const after = await page.evaluate(layout, post);
        assert.equal(after.icon, before.icon, name + ' 恢复初始图标');
        for (const state of [during, after]) {
            const relative = s => s.block.map((v, i) => v - s.copy[i]);
            assert.ok(relative(state).every((v, i) => Math.abs(v - relative(before)[i]) < 2), name + ' 相邻按钮相对位置稳定');
        }
        checks.push(name);
    }
    return { checks };
}

module.exports = { isFolded, more: { 'Func-0031': ownPost, 'Func-0033': feedback } };
