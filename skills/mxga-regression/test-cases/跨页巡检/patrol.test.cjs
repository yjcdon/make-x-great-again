const { test } = require('node:test');
const assert = require('node:assert/strict');
const { compare } = require('./patrol.cjs');
const { plan } = require('../公共脚本/batch.cjs');
const { pages } = require('./pages.cjs');
const { summarize } = require('../report.cjs');

const scene = { name: '示例', path: '/home', kind: 'feed' };
const other = { id: '1', more: true, content: true, copies: 1, copyLabel: '复制全文', block: 1, target: true,
    follow: 1, counts: 1, native: 0, translation: 0, feedback: 0, metadata: 0 };
const ready = { path: '/home', loggedIn: true, ready: true, version: 'x', cards: [other] };

test('计划按入口去重，未知场景拒绝执行', () => {
    assert.equal(new Set(pages.map(p => p.name)).size, pages.length);
    assert.deepEqual(plan({ suite: 'pages', names: ['探索', '探索'] }), ['探索']);
    assert.throws(() => plan({ suite: 'pages', names: ['不存在'] }));
});

test('一张正常卡不能掩盖相邻卡的功能缺失、重复或错绑', () => {
    assert.equal(compare(scene, ready).status, '通过');
    for (const change of [{ copies: 0 }, { copies: 2 }, { block: 0 }, { target: false },
        { native: 1, translation: 1 }, { own: true }, { translation: 1, lang: 'zh' }]) {
        const result = compare(scene, { ...ready, cards: [other, { ...other, id: '2', ...change }] });
        assert.equal(result.status, '失败');
        assert.match(result.failures[0], /^#2 /);
    }
    assert.equal(compare(scene, { ...ready, nested: 1 }).status, '失败');
});

test('登录、落地页、页签、样本和空列表缺失时均保留缺口', () => {
    for (const change of [{ loggedIn: false }, { path: '/explore' }, { cards: [] }, { ready: false },
        { cards: [{ ...other, counts: 0 }] }]) {
        assert.equal(compare(scene, { ...ready, ...change }).status, '未验证');
    }
    assert.equal(compare({ ...scene, tab: '关注' }, ready).status, '未验证');
    assert.equal(compare({ ...scene, required: '9' }, ready).status, '未验证');
    assert.equal(compare({ ...scene, kind: 'surface' }, { ...ready, cards: [] }).status, '通过');
    assert.equal(compare({ ...scene, kind: 'surface' }, ready).status, '未验证');
});

test('中断及滚动后失败要单独列出', () => {
    const batch = [{ planned: ['甲', '乙'] }, { name: '甲', status: '失败', scroll: { added: 1, failures: ['复制缺失'] } }];
    const report = summarize(batch.map(item => JSON.stringify(item)).join('\n'));
    assert.equal(report.未执行, 1);
    assert.equal(report.失败, 1);
    assert.match(report.issues[0], /滚动后 复制缺失/);
    assert.match(report.issues[1], /乙  未执行/);
});

test('索引能到达全部用例，登记的脚本场景可按编号选跑', () => {
    const { readFileSync, existsSync, readdirSync } = require('node:fs');
    const { resolve, dirname } = require('node:path');
    const root = resolve(__dirname, '..');
    const index = readFileSync(resolve(root, 'README.md'), 'utf8');
    const ids = new Set();
    for (const file of readdirSync(root, { recursive: true }).filter(file => file.endsWith('.md'))) {
        const path = resolve(root, file);
        const doc = readFileSync(path, 'utf8');
        for (const [, id] of doc.matchAll(/^#+ ((?:Func|Flow)-\d{4,}) /gm)) {
            assert.ok(!ids.has(id), '重复定义 ' + id);
            ids.add(id);
            assert.ok(doc.includes('id="' + id + '"') && index.includes('(' + file + '#' + id + ')'), id);
        }
        for (const [, link] of doc.matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
            const [relative, anchor] = link.split('#');
            const target = relative ? resolve(dirname(path), relative) : path;
            assert.ok(existsSync(target), file + ' ' + link);
            if (anchor) assert.ok(readFileSync(target, 'utf8').includes('id="' + anchor + '"'), link);
        }
    }
    const scheduled = [...index.matchAll(/\[(Func-\d+) .*? · 脚本/g)].map(match => match[1]);
    assert.deepEqual(plan({ suite: 'functions', names: [] }).sort(), scheduled.sort());
    for (const id of plan({ suite: 'flows', names: [] })) assert.ok(ids.has(id));
});

test('全量计划只包含一份入口、功能和流程，每条功能均有脚本或 AI 复核路径', () => {
    const { review } = require('../公共脚本/review.cjs');
    const all = plan({ suite: 'all', names: [] });
    const groups = ['pages', 'functions', 'flows'].flatMap(suite => plan({ suite, names: [] }));
    assert.deepEqual(all, groups);
    assert.equal(new Set(all).size, all.length);
    const index = require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../README.md'), 'utf8');
    const functions = [...index.matchAll(/^- \[(Func-\d+) [^\n]+/gm)];
    const ai = functions.filter(([line]) => line.includes('AI 复核')).map(([, id]) => id);
    assert.deepEqual(Object.keys(review).sort(), ai.sort());
    for (const [, id] of functions) assert.ok(all.includes(id) || review[id], id);
});

test('报告识别矛盾和重复结果，受控项目不会计为网页通过', () => {
    const encode = rows => rows.map(r => JSON.stringify(r)).join('\n');
    const header = { planned: ['a'] };
    const row = { func: 'a', status: '通过' };
    assert.throws(() => summarize(encode([header, row, row])));
    assert.throws(() => summarize(encode([header, { ...row, failures: ['错误'] }])));
    const result = summarize(encode([header, { ...row, status: '受控通过' }]));
    assert.equal(result.受控通过, 1);
    assert.equal(result.通过, 0);
});

test('展开后的帖子即使仍有复制按钮也不能认作折叠', () => {
    const { runInNewContext } = require('node:vm');
    const { isFolded } = require('../全文复制/more.cjs');
    const check = labels => runInNewContext('(' + isFolded + ')("main article")', {
        document: { querySelectorAll: () => labels.map(innerText => ({ innerText, offsetWidth: 12 })) }
    });
    assert.equal(check(['显示更多']), true);
    assert.equal(check(['', '复制全文', '显示原文']), false);
});

test('人数使用同一显示精度，能识别数量偏差和两项颠倒', () => {
    const { matchesCount } = require('../作者快捷操作/revisit.cjs');
    assert.ok(matchesCount('452.3万', 4523169));
    assert.ok(!matchesCount('1,151', 1152));
    assert.ok(!matchesCount('452.3万', 1151));
});

test('复制按钮存在但写入的链接或文章标题错误时，实际功能断言会失败', async () => {
    const { cases } = require('../公共脚本/functions.cjs');
    const context = { open: async () => 'article', page: { evaluate: async () => '原始标题' } };
    for (const [id, good, broken] of [
        ['Func-0025', '访问 https://www.alphaxiv.org/', '访问 https://t.co/abc'],
        ['Func-0001', '# 原始标题\n\n段落', '# 邻帖标题\n\n段落']
    ]) {
        await cases[id]({ ...context, copy: async () => good });
        await assert.rejects(cases[id]({ ...context, copy: async () => broken }), { code: 'ERR_ASSERTION' });
    }
});

test('报告保留同批 AI 任务及授权边界，部分检查不会替代真实验收', () => {
    const { markdown } = require('../report.cjs');
    const { remaining } = require('../公共脚本/review.cjs');
    const header = { planned: ['Func-0014', 'Func-0024'], ...remaining(['Func-0014', 'Func-0024']) };
    const rows = [{ func: 'Func-0014', status: '受控通过' }, { func: 'Func-0024', status: '通过' }];
    const batch = [header, ...rows].map(row => JSON.stringify(row)).join('\n');
    const text = markdown('test.jsonl', batch, summarize(batch));
    assert.match(text, /待 AI 复核[^]*Func-0024/);
    assert.match(text, /授权边界[^]*Func-0014/);
    assert.ok(text.includes('| 功能脚本 | 2 | 1 | 1 | 0 | 0 | 0 |'));
});

test('文章和媒体网格必须有对应原生内容，普通卡片不能代替文章', () => {
    const article = pages.find(s => s.name === '列表文章');
    const post = { ...other, id: article.path.split('/').at(-1) };
    const verify = card => compare(article, { ...ready, path: article.path, cards: [card] }).status;
    assert.equal(verify(post), '未验证');
    assert.equal(verify({ ...post, article: true }), '失败');
    assert.equal(verify({ ...post, article: true, metadata: 1 }), '通过');
    const media = pages.find(s => s.name === '媒体搜索');
    assert.equal(compare(media, { ...ready, path: media.path, cards: [], tiles: 0 }).status, '未验证');
});


test('详情页“发现更多”中的他人推荐帖只有复制按钮时应报错', () => {
    const detail = { name: '发现更多', kind: 'detail', path: '/author/status/1' };
    const post = { ...other, id: '2' };
    const check = card => compare(detail, { ...ready, path: detail.path, cards: [other, card] });
    assert.equal(check(post).status, '通过');
    assert.equal(check({ ...post, block: 0, follow: 0, counts: 0 }).status, '失败');
    assert.equal(check({ ...post, target: false }).status, '失败');
});
