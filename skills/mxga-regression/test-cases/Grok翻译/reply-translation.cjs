const { allowTimeout } = require('../跨页巡检/patrol.cjs');
const assert = require('node:assert/strict');
const { activate, body, MissingSample, permalink } = require('../公共脚本/browser.cjs');

/** 同一张卡可能使用 X 自带开关或扩展补充的开关。以当前显示内容和反向操作确认切换。 */
async function language(page, post, lang) {
    const original = ['显示原文', 'Show original'];
    const translate = ['显示翻译', '翻译帖子', 'Translate post', 'Show translation'];
    const requested = lang === 'en' ? original : translate;
    const done = lang === 'en' ? translate : original;
    const labels = await page.evaluate(s => [...document.querySelector(s).querySelectorAll('button')]
        .map(b => b.innerText.trim()), post);
    const label = requested.find(l => labels.includes(l));
    if (label) await activate(page, post + ' button', label);
    else if (!done.some(l => labels.includes(l))) throw new MissingSample('缺少语言切换入口');
    await page.waitForFunction(({ post, done }) => [...document.querySelector(post).querySelectorAll('button')]
        .some(b => done.includes(b.innerText.trim())), { post, done }, { timeout: 12000 });
    return page.evaluate(({ post, body }) => {
        const card = document.querySelector(post);
        const text = card.querySelector('.mxga-translated-text:not([hidden])') || card.querySelector(body);
        return { text: text.innerText.trim(), lang: text.lang };
    }, { post, body });
}

async function roundTrip({ page, open, copy }) {
    await open('普通讨论串');
    await page.waitForFunction(() => document.querySelector('main [data-href$="/status/2123198831647187242"]'), undefined,
        { timeout: 3500 }).catch(allowTimeout);
    const candidates = await page.evaluate(body => [...document.querySelectorAll('main [role=article][data-href]')]
        .flatMap(card => {
            const text = card.querySelector(body);
            if (!text || text.innerText.length < 10 || text.querySelector('a,button') ||
                card.querySelector('video,img[src*="twimg.com/media/"],img[src*="twimg.com/card_img/"],[data-slot=embedded-tweet-frame]')) return [];
            return [{ id: card.dataset.href.split('/').at(-1), control: [...card.querySelectorAll('button')]
                .some(b => ['显示翻译', '显示原文', '翻译帖子'].includes(b.innerText.trim())) }];
        }), body);
    const sample = candidates.find(c => c.id === '2123198831647187242') || candidates.find(c => c.control);
    if (!sample) throw new MissingSample('本轮没有合适的纯文本回复');
    const post = 'main ' + permalink(sample.id);
    const source = await language(page, post, 'en');
    const translated = await language(page, post, 'zh');
    assert.ok(source.text && translated.text && source.text !== translated.text, '译文应与原文不同');
    // X 自动翻译常省略 lang，已通过反向开关确认切换，再核对中文内容。
    if (translated.lang) assert.match(translated.lang, /^zh/i, '译文语言');
    else assert.match(translated.text, /\p{Script=Han}/u, '译文应包含中文');
    assert.equal((await copy(post)).trim(), translated.text, '复制与本次译文一致');
    assert.deepEqual(await language(page, post, 'en'), source, '切回同一原文');
    return { reply: sample.id };
}

module.exports = { language, 'Func-0037': roundTrip };
