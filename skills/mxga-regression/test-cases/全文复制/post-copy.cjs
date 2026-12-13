const { isFolded } = require('../全文复制/more.cjs');
const assert = require('node:assert/strict');
const { body, MissingSample } = require('../公共脚本/browser.cjs');
const { language } = require('../Grok翻译/reply-translation.cjs');

/** 独立从当前卡片所在的 X 数据源读取指定 ID 的全文，保留本次翻译及原始换行。 */
function readFullText({ id, lang }) {
    const root = document.querySelector('main');
    let fiber = root[Object.keys(root).find(k => k.startsWith('__reactFiber$'))];
    while (fiber?.return) fiber = fiber.return;
    const stack = [fiber?.stateNode?.current];
    while (stack.length) {
        const node = stack.pop();
        if (!node) continue;
        stack.push(node.child, node.sibling);
        const props = node.memoizedProps;
        const context = (props?.router || props?.value)?.options?.context;
        const store = context?.relayEnvironment?.getStore().getSource();
        if (!store) continue;
        const read = field => field?.__ref ? store.get(field.__ref) : field;
        const tweet = store.get(btoa('Tweet:' + id));
        if (tweet?.rest_id !== id) continue;
        if (lang === 'en') return read(read(read(tweet.note_tweet)?.note_tweet_results)?.result)?.text;
        return read(read(tweet.grok_translated_post_with_availability)?.data)?.translation;
    }
}

async function folded({ page, open, copy }, lang) {
    const post = await open('搜索折叠长帖');
    const preview = await language(page, post, lang);
    if (!await page.evaluate(isFolded, post)) throw new MissingSample('样本已展开');
    const full = await page.evaluate(readFullText, { id: '2125779541952246039', lang });
    if (!full || full.length <= preview.text.length) throw new MissingSample('缺少对应语言的独立全文');
    const expected = full.trim().replace('https://t.co/QMhmafXMj5', 'https://karpathy.ai/usaciv/');
    assert.ok(expected.includes('https://karpathy.ai/usaciv/'), '样本应包含已知目标网址');
    assert.equal((await copy()).split('\n\n<video ')[0], expected, '全文、末段、换行与链接');
    assert.ok(await page.evaluate(isFolded, post), '复制后应保持折叠');
    return { preview: preview.text.length, full: expected.length };
}

module.exports = {
    async 'Func-0025'({ open, copy }) {
        await open('正文外链');
        const text = await copy();
        assert.ok(text.includes('https://www.alphaxiv.org/') && !text.includes('https://t.co/'), '完整正文外链');
    },
    async 'Func-0026'({ page, open, copy }) {
        const post = await open('预览卡');
        const url = 'https://1password.com/blog/update-on-nov-2026-security-incident';
        for (const lang of ['en', 'zh']) {
            const { text } = await language(page, post, lang);
            assert.ok(!text.includes(url), '样本正文应省略预览卡网址');
            assert.equal(await copy(), text + '\n\n' + url, lang + ' 正文及预览卡目标');
        }
    },
    'Func-0027': context => folded(context, 'en'),
    'Func-0028': context => folded(context, 'zh'),
    async 'Func-0029'({ page, open, copy }) {
        const post = await open('三图帖');
        const paths = await page.evaluate(s => [...document.querySelector(s).querySelectorAll('img[src*="twimg.com/media/"]')]
            .map(img => new URL(img.currentSrc || img.src).pathname), post);
        assert.equal(paths.length, 3, '三张原图');
        const photos = [...(await copy()).matchAll(/!\[([^\]]+)]\((https:\/\/pbs\.twimg\.com\/media\/[^)]+)\)/g)];
        assert.deepEqual(photos.map(image => new URL(image[2]).pathname), paths, '图片顺序');
        assert.deepEqual(photos.map(image => image[1]), ['picture', 'picture', 'picture'], '图片描述');
    },
    async 'Func-0030'({ page, open, copy }) {
        const post = await open('引用帖');
        const [main, quote] = await page.evaluate(({ post, body }) => {
            const card = document.querySelector(post);
            return [card.querySelector(body)?.innerText.trim(),
                card.querySelector('[data-slot=embedded-tweet-frame] ' + body)?.innerText.trim()];
        }, { post, body });
        assert.ok(main && quote && main !== quote, '主帖和引用须可区分');
        assert.equal((await copy()).trim(), main, '仅复制主帖');
    }
};
