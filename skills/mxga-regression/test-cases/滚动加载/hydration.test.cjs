const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

test('[Func-0033] 页面已启动时，每张帖子等待自身就绪，跳过被替换的旧卡片', () => {
    const post = id => ({ id, matches: () => true, closest: () => null });
    const first = post('首屏'), slow = post('延迟'), removed = post('旧卡片');
    const posts = new Set([first, slow, removed]);
    const body = {};
    const hydrated = new Set([first, slow]);
    const mounted = [], frames = [], timers = [];
    const root = { contains: node => posts.has(node), querySelectorAll: () => posts };
    const modules = {
        dom: { readPostIdentity: node => node, ownElement: node => node === slow ? body : null },
        directLinks: { rememberPostLinks() {}, refresh() {}, hasPendingWork: () => false },
        reactFiber: node => hydrated.has(node),
        readXContext: () => ({}),
        readPostData() {},
        observeXRequests() {},
        createPostActions: () => ({
            updatePage() {},
            refreshPost(node) { mounted.push(node.id); }
        }),
        createNativeTranslation: () => ({ refresh() {} })
    };
    runInNewContext(readFileSync(resolve(__dirname, '../../../../extension/content.js'), 'utf8'), {
        window: { __mxgaBootstrap: modules, addEventListener() {} },
        document: { documentElement: { hasAttribute: () => true }, body: {}, querySelector: () => root },
        MutationObserver: class { observe() {} },
        performance: { now: () => 0 },
        requestAnimationFrame: callback => frames.push(callback),
        setTimeout: callback => timers.push(callback)
    });

    frames.shift()();
    assert.deepEqual(mounted, ['首屏']);
    posts.delete(removed);
    hydrated.add(removed);
    hydrated.add(body);
    timers.splice(0).forEach(run => run());
    assert.equal(frames.length, 1);
    frames.shift()();
    assert.deepEqual(mounted, ['首屏', '延迟']);
    assert.equal(timers.length, 0);
});
