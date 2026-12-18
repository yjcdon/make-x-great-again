const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

const source = readFileSync(resolve(__dirname, '../extension/ads.js'), 'utf8');
const measurement = 'https://ads-api.x.com/12/measurement/dcm_local_id';
const home = '/i/api/graphql/hash/HomeTimeline';
const detail = 'https://x.com/i/api/graphql/hash/TweetDetail';
const variables = { includePromotedContent: true, cursor: 'A+B= /中文' };
const normal = { entryId: 'tweet-1', content: { itemContent: { text: 'Ad 广告', quoted: { promotedMetadata: {} } } } };
const ad = { entryId: 'promoted-tweet-1', content: { itemContent: { promotedMetadata: {} } } };
const cursor = { entryId: 'cursor-bottom-2' };
const payload = entries => ({ data: { home: { home_timeline_urt: { instructions: [{ entries }] } } } });

/** 请求只进入内存，页面监听器和断言使用真实扩展脚本处理后的结果。 */
function setup(data = payload([normal, ad, cursor])) {
    const sent = [];
    class Xhr extends EventTarget {
        responseType = '';
        get responseText() { return JSON.stringify(data); }
        get response() { return this.responseType === 'json' ? data : this.responseText; }
        open(method, url) { this.url = url; }
        abort() { this.readyState = 0; }
        send(body) {
            sent.push({ url: this.url, body });
            this.status = 200;
            this.readyState = 4;
            this.dispatchEvent(new Event('readystatechange'));
        }
    }
    const window = { fetch: async (input, options) => {
        const request = new Request(input, options);
        sent.push({ url: request.url, body: await request.text() });
        return Response.json(data);
    } };
    runInNewContext(source, { XMLHttpRequest: Xhr, window, location: { href: 'https://x.com/home' },
        Request, Response, URL, ProgressEvent: Event });
    return { sent, xhr: new Xhr(), fetch: window.fetch };
}

test('[Func-0041] 首页 POST 在发送前关闭推广，保留普通帖、引用和游标，复用请求时清理状态', () => {
    const { sent, xhr } = setup();
    xhr.open('POST', home);
    xhr.send(JSON.stringify({ variables }));
    assert.deepEqual(JSON.parse(sent[0].body), { variables: { ...variables, includePromotedContent: false } });
    assert.deepEqual(JSON.parse(xhr.responseText), payload([normal, cursor]));
    assert.equal(xhr.response, xhr.responseText);
    xhr.open('GET', '/i/api/graphql/hash/Viewer');
    xhr.send();
    assert.deepEqual(JSON.parse(xhr.response), payload([normal, ad, cursor]));
});

test('[Func-0041] 同组回复、追加模块、整组广告和替换指令按展示位置过滤', () => {
    const reply = { entryId: 'reply', item: normal.content };
    const paid = { entryId: 'reply-2', item: ad.content };
    const group = items => ({ entryId: 'conversationthread-1', content: { items } });
    const instructions = [{ entries: [group([paid, reply]), group([paid]), cursor] },
        { moduleItems: [reply, paid] }, { entry: ad }, { entry: normal }];
    const { xhr, sent } = setup({ data: { threaded_conversation_with_injections_v2: { instructions } } });
    xhr.open('GET', detail + '?variables=' + encodeURIComponent(JSON.stringify(variables)) + '&features=ok');
    xhr.responseType = 'json';
    xhr.send();
    const query = new URL(sent[0].url).searchParams;
    assert.deepEqual(JSON.parse(query.get('variables')), { ...variables, includePromotedContent: false });
    assert.equal(query.get('features'), 'ok');
    assert.deepEqual(xhr.response.data.threaded_conversation_with_injections_v2.instructions,
        [{ entries: [group([reply]), cursor] }, { moduleItems: [reply] }, { entry: normal }]);
});

test('[Func-0041] fetch 搜索结果过滤，保留同名外站请求', async () => {
    const { fetch, sent } = setup();
    const url = 'https://x.com/i/api/graphql/hash/SearchTimeline';
    const options = { method: 'POST', body: JSON.stringify({ variables }) };
    const result = await fetch(url, options);
    assert.deepEqual(await result.json(), payload([normal, cursor]));
    assert.equal(JSON.parse(sent[0].body).variables.includePromotedContent, false);
    const other = await fetch(url.replace('x.com', 'example.com'), options);
    assert.deepEqual(await other.json(), payload([normal, ad, cursor]));
    assert.equal(sent[1].body, options.body);
});

test('[Func-0041] 广告测量不进入原生网络，保留其他接口', async () => {
    const { xhr, sent, fetch } = setup();
    xhr.open('POST', measurement);
    xhr.send();
    assert.equal((await fetch(measurement)).status, 204);
    assert.equal(sent.length, 0);
    xhr.open('GET', 'https://ads-api.x.com/12/accounts');
    xhr.send();
    assert.equal(sent.length, 1);
});
