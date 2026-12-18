const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

const source = ['x-data.js', 'ads.js'].map(file =>
    readFileSync(resolve(__dirname, '../../../../extension', file), 'utf8')).join('\n');
const normal = { entry_id: 'tweet-1', content: { itemContent: { text: 'Ad 广告', quoted: { promotedMetadata: {} } } } };
const ad = { entry_id: 'promoted-tweet-1', content: { itemContent: { promotedMetadata: {} } } };
const cursor = { entry_id: 'cursor-bottom-2' };
const payload = entries => ({ data: { home: { home_timeline_urt: { instructions: [{ entries }] } } } });

/** 用独立解析器和内存响应模拟首屏和后续翻页，不改测试进程的全局对象。 */
function setup() {
    const json = { parse: JSON.parse, stringify: JSON.stringify };
    const load = new EventTarget();
    const timers = [];
    const response = Response.json(payload([normal, ad, cursor]));
    const window = { fetch: async () => response, addEventListener: load.addEventListener.bind(load) };
    runInNewContext(source, { window, JSON: json, location: { href: 'https://x.com/home' },
        Request, Response, URL, Headers, setTimeout: fn => timers.push(fn) });
    window.__mxgaBootstrap.observeXRequests(() => {});
    return { json, load, timers, fetch: window.fetch, response };
}

test('[Func-0041] 首屏过滤同组推广、整组广告和单条推广，保留普通回复和游标', () => {
    const { json } = setup();
    const reply = { entry_id: 'reply', item: normal.content };
    const paid = { entry_id: 'thread-promoted-tweet-2', item: ad.content };
    const group = items => ({ entry_id: 'conversationthread-1', content: { items } });
    const instructions = [{ entries: [group([paid, reply]), group([paid]), cursor] },
        { moduleItems: [reply, paid] }, { entry: ad }, { entry: normal }];
    const data = { threaded_conversation_with_injections_v2: { instructions } };
    const result = json.parse(JSON.stringify({ data }));
    assert.deepEqual(result.data.threaded_conversation_with_injections_v2.instructions,
        [{ entries: [group([reply]), cursor] }, { moduleItems: [reply] }, { entry: normal }]);
    assert.equal(json.parse, JSON.parse);
});

test('[Func-0041] 页面 load 之后才解码首屏时仍过滤推广', () => {
    const { json, load } = setup();
    load.dispatchEvent(new Event('load'));
    assert.deepEqual(json.parse(JSON.stringify(payload([normal, ad, cursor]))), payload([normal, cursor]));
    assert.equal(json.parse, JSON.parse);
});

test('[Func-0041] 其他 JSON 保留原有行为，无时间线时等待结束恢复解析器', () => {
    const { json, load, timers } = setup();
    assert.equal(json.parse('{"n":2}', (k, v) => k === 'n' ? v + 1 : v).n, 3);
    assert.throws(() => json.parse('{'), SyntaxError);
    load.dispatchEvent(new Event('load'));
    timers.shift()();
    assert.equal(json.parse, JSON.parse);
});

test('[Func-0041] 首页、关注、搜索和讨论串在响应交给页面之前移除推广，保留普通引用', async () => {
    for (const op of ['HomeTimeline', 'HomeLatestTimelineQuery', 'SearchByRawQuery', 'TweetDetail']) {
        const { fetch } = setup();
        const result = await fetch(new Request('https://api.x.com/graphql/hash/' + op));
        assert.deepEqual(await result.json(), payload([normal, cursor]));
    }
});

test('[Func-0041] 其他接口和同名外站请求原样交给页面', async () => {
    const { fetch, response } = setup();
    assert.equal(await fetch('https://api.x.com/graphql/hash/Viewer'), response);
    assert.equal(await fetch('https://example.com/graphql/hash/TweetDetail'), response);
    assert.equal(response.bodyUsed, false);
});
