const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { pages } = require('../跨页巡检/pages.cjs');
const { observe } = require('../跨页巡检/patrol.cjs');

const body = 'div[dir="auto"].whitespace-pre-wrap.letterforms-chirp';
const row = 'article:not(:has(> article)):not([data-slot="embedded-tweet-frame"] *)';
const permalink = id => row + ':has(a[data-base-ui-tooltip-trigger][href$="/status/' + id + '"])';
class MissingSample extends Error {}

/** 通过原生永久链接定位样本。本人、上游及引用各自独立，插件控件不参与选样。 */
async function open(page, name) {
    const scene = pages.find(item => item.name === name);
    await page.goto('https://x.com' + scene.path, { waitUntil: 'load' });
    const state = await observe(page, scene);
    if (!state.loggedIn || !state.version || state.path.replaceAll('+', '%20') !== scene.path) {
        throw new MissingSample('页面、账号或 X 版本不符');
    }
    const id = scene.required && scene.kind === 'feed' ? scene.required : scene.path.split('/').at(-1);
    await page.snapshot();
    if (scene.kind === 'feed' && !scene.required) return state;
    if (!state.cards.some(c => c.id === id)) throw new MissingSample('未找到目标帖');
    const selector = 'main ' + permalink(id);
    // 首次出现就允许点击，避免额外等待掩盖按钮提前挂载的问题。
    await page.waitForFunction(({ selector, article }) => {
        const post = document.querySelector(selector);
        return !!post?.querySelector('.mxga-card-copy')
            && (!article || !!post.querySelector('[data-article-part=body] p')?.innerText.trim());
    }, { selector, article: scene.article }, { timeout: 7000 });
    return selector;
}

/** 默认在当前页截取写入参数，真实剪贴板模式只在明确选用时读取系统回执。 */
async function copyText(page, post, mode) {
    const selector = post + ' button.mxga-card-copy';
    await page.waitForFunction(s => document.querySelector(s)?.ariaLabel === '复制全文', selector, { timeout: 3500 });
    assert.equal(await page.evaluate(s => document.querySelectorAll(s).length, selector), 1, '复制按钮唯一');
    if (mode === 'system') {
        await activate(page, selector);
        await page.waitForFunction(s => document.querySelector(s)?.ariaLabel === '已复制', selector, { timeout: 1500 });
        return execFileSync('pbpaste', ['-Prefer', 'txt'], { encoding: 'utf8', timeout: 5000 });
    }
    const receipt = await page.evaluate(async s => {
        const target = navigator.clipboard;
        const original = Object.getOwnPropertyDescriptor(target, 'writeText');
        let value;
        Object.defineProperty(target, 'writeText', { configurable: true, value: async text => { value = text; } });
        try {
            const button = document.querySelector(s);
            button.click();
            await new Promise(resolve => requestAnimationFrame(() => resolve()));
            return { value, label: button.ariaLabel, connected: button.isConnected };
        } finally {
            if (original) Object.defineProperty(target, 'writeText', original);
            else delete target.writeText;
        }
    }, selector);
    assert.ok(receipt.connected, '点击时原按钮脱离页面，复核重渲染和首次点击');
    assert.equal(receipt.label, '已复制', '复制后应显示成功反馈');
    assert.ok(receipt.value, '应写入非空文本');
    return receipt.value;
}

/** 使用浏览器的真实按键触发唯一的原生或插件控件，兼容视口外的长帖。 */
async function activate(page, selector, label) {
    const focused = await page.evaluate(({ selector, label }) => {
        const buttons = [...document.querySelectorAll(selector)].filter(el => el.offsetWidth && (!label || el.innerText.trim() === label));
        if (buttons.length !== 1) return false;
        buttons[0].focus();
        return document.activeElement === buttons[0];
    }, { selector, label });
    assert.ok(focused, '未能聚焦唯一目标控件');
    await page.keyboard.press('Enter');
}

module.exports = { activate, open, copyText, body, row, permalink, MissingSample };
