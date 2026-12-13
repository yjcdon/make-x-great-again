const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

test('[Func-0035] 纯视频回复在播放器挂载前可复制', async () => {
    const url = 'https://video.twimg.com/amplify_video/42/vid/clip.mp4';
    const post = { querySelector: () => null };
    let player;
    let clipboard;
    let copy;
    const data = { videos: [[{ content_type: 'video/mp4', url, bitrate: 800_000 }]] };
    const modules = {
        dom: {
            articleBodySelector: '[data-article-part="body"]',
            photoSelector: 'img',
            textSelector: '.post-text',
            ownElement: (_, selector) => selector.includes('video') ? player : undefined,
            ownElements: () => []
        },
        directLinks: {},
        readPostData: () => data
    };
    const button = {
        setAttribute() {},
        addEventListener(name, listener) {
            if (name === 'click') copy = listener;
        }
    };
    const source = readFileSync(resolve(__dirname, '../../../../extension/copy.js'), 'utf8');
    runInNewContext(source, {
        window: { __mxgaBootstrap: modules },
        document: { createElement: () => button },
        navigator: { clipboard: { writeText: async value => { clipboard = value; } } },
        setTimeout: () => 0,
        clearTimeout() {}
    });

    assert.equal(modules.hasOrdinaryPostContent(post, data), true);
    assert.equal(modules.hasOrdinaryPostContent(post, { videos: [] }), false);
    modules.createCardCopyButton(post, () => '42');
    const event = { preventDefault() {}, stopPropagation() {} };
    await copy(event);
    assert.equal(clipboard, '<video controls preload="none" src="' + url + '"></video>');
    player = {};
    assert.equal(modules.hasOrdinaryPostContent(post, data), true);
    await copy(event);
    assert.equal(clipboard, '<video controls preload="none" src="' + url + '"></video>');
});
