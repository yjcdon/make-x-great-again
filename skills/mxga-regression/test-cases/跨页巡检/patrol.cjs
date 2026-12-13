const { inspect } = require('./inspect.cjs');

function allowTimeout(error) {
    if (!/timed out|timeout/i.test(error.message)) throw error;
}

/** 独立判断每张卡片，不用页面总数抵消错绑或重复。 */
function compare(scene, state) {
    const { cards, nested, loggedIn, error, ready, tab, version, tiles, links } = state;
    const main = scene.kind === 'detail' ? scene.path.split('/').at(-1) : null;
    const failures = [];
    const gaps = [];
    const metrics = { cards: cards.length, summaries: state.summaries, tiles, links, content: 0, author: 0 };
    for (const key of ['copies', 'block', 'follow', 'counts', 'translation', 'native', 'feedback', 'metadata']) {
        metrics[key] = cards.reduce((sum, card) => sum + card[key], 0);
    }
    const actual = state.path.replaceAll('+', '%20');
    if (actual !== (scene.redirect || scene.path)) gaps.push('落地地址不符');
    if (!ready || error || !loggedIn || !version) gaps.push('检查页面加载、登录及新版 X');
    if (scene.tab && scene.tab !== tab) gaps.push('未选中指定页签');
    const entryValid = !gaps.length;
    if (scene.article && !cards.some(c => c.id === main && c.article)) gaps.push('指定文章正文尚未就绪');
    if (scene.name === '媒体搜索' && !tiles) gaps.push('缺少媒体网格样本');
    if (nested) failures.push('内嵌引用出现插件控件');
    if (scene.kind === 'surface' && cards.length) gaps.push('发现帖子，需按卡片场景复核');
    for (const id of [main, scene.required].filter(Boolean)) {
        if (!cards.some(c => c.id === id)) gaps.push('指定帖子未挂载 ' + id);
    }
    cards.forEach((card, i) => {
        const tag = '#' + (i + 1);
        if (!card.id) return gaps.push(tag + ' 帖子身份待核');
        if (card.content) {
            metrics.content++;
            if (card.copies !== 1 || card.copyLabel !== '复制全文') failures.push(tag + ' 复制数量或名称异常');
            if (card.own && !card.article && !card.inline) failures.push(tag + ' 本人复制位置异常');
        }
        if (card.article && card.id === main && card.metadata !== 1) failures.push(tag + ' 文章信息行异常');
        if (card.own && (card.block || card.follow || card.counts)) failures.push(tag + ' 本人出现作者操作');
        // 详情中可能混排推荐帖，仅对明确属于讨论串的帖子要求作者操作。
        const expected = card.more && !card.own && (!main || card.id === main || card.id === scene.required);
        if (expected) metrics.author++;
        if ((expected || card.block) && (card.block !== 1 || !card.target)) failures.push(tag + ' 屏蔽缺失、重复或目标错误');
        if (expected && (!card.follow || !card.counts)) gaps.push(tag + ' 需核对原生关注状态或人数');
        if (card.native + card.translation > 1 || card.follow > 1 || card.feedback > 1) failures.push(tag + ' 入口重复');
        if ((card.lang === 'zh' || (scene.name.startsWith('误标') && card.id === main)) && card.translation)
            failures.push(tag + ' 中文多出翻译');
        if (scene.name === '外语短回复' && card.id === main && !card.native && !card.translation)
            failures.push(tag + ' 短回复缺少翻译');
    });
    if (scene.kind !== 'surface' && !metrics.content) gaps.push('没有可核对的正文或媒体');
    const status = !entryValid ? '未验证' : failures.length ? '失败' : gaps.length ? '未验证' : '通过';
    return { status, metrics, failures, gaps, version, landed: actual.split('?')[0] };
}

/** 先等 X 内容，再给插件一个有界的挂载窗口。超时后仍读取现场。 */
async function observe(page, scene) {
    await page.waitForFunction(({ kind, name }) => {
        const main = document.querySelector('main');
        if (name === '媒体搜索') return !!main?.querySelector('[data-href*="/status/"]');
        return kind === 'surface' ? main?.innerText.trim().length > 10 : main?.querySelector('article');
    }, scene, { timeout: 6500 }).catch(allowTimeout);
    if (scene.kind !== 'surface') {
        await page.waitForFunction(({ kind, path, required, article }) => {
            const posts = [...document.querySelectorAll('main article')].filter(a =>
                !a.closest('[data-slot="embedded-tweet-frame"]') && !a.querySelector(':scope > article'));
            const full = posts.filter(a => !a.parentElement.matches('[role=link]'));
            const target = kind === 'detail' ? path.split('/').at(-1) : required;
            const selected = target ? full.filter(a => a.querySelector('a[href$="/status/' + target + '"]')) : full;
            if (article && !selected.some(a => a.querySelector('[data-article-part=body] p')?.innerText.trim()
                && a.querySelector('[data-article-part=title] + .mxga-article-metadata')
                && a.querySelector('.mxga-card-copy'))) return false;
            return selected.length && selected.every(a => a.querySelector('.mxga-counts:not([hidden]),.mxga-card-copy-inline')
                || !a.querySelector('button[aria-label=更多]'))
                && full.every(a => a.querySelector('.mxga-action-row'));
        }, scene, { timeout: 4800 }).catch(allowTimeout);
    }
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
    return page.evaluate(inspect);
}

/** 对可滚动的列表再取一批卡片。单独记录新增数量，避免将同一批卡片当作新样本。 */
async function samplePage(page, scene) {
    const initial = await observe(page, scene);
    const first = compare(scene, initial);
    if (scene.kind !== 'feed' || scene.required || !initial.cards.length || !initial.loggedIn) return first;
    const point = await page.evaluate(() => {
        const main = document.querySelector('main').getBoundingClientRect();
        if (document.documentElement.scrollHeight <= innerHeight) return null;
        return [main.x + main.width / 2, innerHeight / 2];
    });
    if (!point) return first;
    await page.mouse.move(...point, { label: '定位列表主栏' });
    await page.mouse.wheel(0, point[1] * 4, { label: '检查滚动后卡片' });
    const ids = initial.cards.map(c => c.id);
    await page.waitForFunction(ids => [...document.querySelectorAll('main [role=article][data-href]')]
        .some(a => !ids.includes(a.dataset.href.split('/').at(-1))), ids, { timeout: 1300 }).catch(allowTimeout);
    const next = await observe(page, scene);
    const later = compare(scene, next);
    const added = new Set(next.cards.map(c => c.id).filter(id => id && !ids.includes(id))).size;
    const states = [first.status, later.status];
    const status = states.includes('失败') ? '失败' : states.includes('未验证') ? '未验证' : '通过';
    return { ...first, initialStatus: first.status, status, scroll: { added, ...later } };
}

async function visit(page, scene) {
    await page.goto('https://x.com' + scene.path, { waitUntil: 'domcontentloaded', timeout: 20000 });
    if (!scene.tab) return samplePage(page, scene);
    await page.waitForSelector('main [role=tab]');
    await page.snapshot();
    const original = await page.evaluate(inspect);
    if (!original.tab) return compare(scene, original);
    if (original.tab === scene.tab) return samplePage(page, scene);
    try {
        await page.click('loc=role:tab[name="' + scene.tab + '"]', { label: '切换首页时间线' });
        await page.waitForFunction(({ tab, first }) =>
            document.querySelector('main [role=tab][aria-selected=true]')?.innerText === tab &&
            !document.querySelector('main [data-href*="/status/' + first + '"]'), { tab: scene.tab, first: original.cards[0]?.id });
        return await samplePage(page, scene);
    } finally {
        await page.click('loc=role:tab[name="' + original.tab + '"]', { label: '恢复首页时间线' });
        await page.waitForFunction(tab => document.querySelector('main [role=tab][aria-selected=true]')?.innerText === tab, original.tab);
    }
}
module.exports = { compare, visit, observe, allowTimeout };
