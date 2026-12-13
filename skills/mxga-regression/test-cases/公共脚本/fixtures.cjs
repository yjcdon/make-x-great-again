const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { MissingSample } = require('./browser.cjs');

/** 在空白页运行当前工作区的实际模块。使用独立 DOM 和内存剪贴板，不触碰 X 账号。 */
async function fixture({ page, source }, scenario) {
    if (source !== 'UNPACKED') throw new MissingSample('受控测试需要工作区源码，不能代表商店构建');
    await page.goto('about:blank');
    await page.evaluate(() => {
        const policy = document.createElement('meta');
        policy.httpEquiv = 'Content-Security-Policy';
        policy.content = "img-src 'none'; media-src 'none'";
        document.head.append(policy);
    });
    const scripts = ['x-dom', 'direct-links', 'copy', 'articles/article-markdown', 'post-actions/native-menu']
        .map(file => readFileSync(resolve(__dirname, '../../../../extension', file + '.js'), 'utf8'));
    return page.evaluate(`(async () => {
        const modules = window.__mxgaBootstrap = { readPostData: () => ({ videos: [] }) };
        let value;
        const navigator = { clipboard: { writeText: async text => { value = text; } } };
        ${scripts.join('\n')}
        const post = document.body.appendChild(document.createElement('article'));
        async function copy(button) {
            post.append(button);
            button.click();
            await Promise.resolve();
            return value;
        }
        return (${scenario.toString()})({ post, modules, copy });
    })()`);
}

async function article(context) {
    const result = await fixture(context, async ({ post, modules, copy }) => {
        post.innerHTML = '<h1 data-article-part="title">示例</h1><section data-article-part="body">' +
            '<blockquote>引用</blockquote><pre><code class="language-js">line1\n  line2</code></pre>' +
            '<ol><li>甲<ul><li>乙</li></ul></li><li>丙</li></ol>' +
            '<p>查看<a href="https://example.org/docs">文档</a></p>' +
            '<figure><img loading="lazy" src="https://pbs.twimg.com/media/fixture" alt="图像"></figure>' +
            '<p>下一段</p></section>';
        const markdown = await copy(modules.createArticleCopyButton(post));
        const body = post.querySelector('section');
        const ready = [modules.articleMediaReady(body)];
        const figure = body.appendChild(document.createElement('figure'));
        figure.innerHTML = '<img src="https://pbs.twimg.com/amplify_video_thumb/42/img/cover">';
        ready.push(modules.articleMediaReady(body));
        figure.insertAdjacentHTML('beforeend', '<video preload="none" src="https://video.twimg.com/amplify_video/42/vid/clip.mp4"></video>');
        ready.push(modules.articleMediaReady(body));
        return { markdown, ready };
    });
    const expected = ['# 示例', '> 引用', '```js\nline1\n  line2\n```', '1. 甲\n   - 乙\n2. 丙',
        '查看[文档](https://example.org/docs)', '![picture](https://pbs.twimg.com/media/fixture)', '下一段'];
    assert.equal(result.markdown, expected.join('\n\n'), '引用、代码、嵌套列表、链接与配图位置');
    assert.deepEqual(result.ready, [true, false, true], '普通图片可复制，视频缩略图须等到 MP4 就绪');
    return { blocks: expected.length, mediaReady: result.ready };
}

async function shortLink(context) {
    const result = await fixture(context, async ({ post, modules, copy }) => {
        post.innerHTML = '<div dir="auto" class="whitespace-pre-wrap letterforms-chirp">' +
            '<a href="https://t.co/onlyShort">https://t.co/onlyShort</a></div>';
        const link = post.querySelector('a');
        document.addEventListener('click', modules.directLinks.openLink, true);
        let target;
        link.addEventListener('click', event => { event.preventDefault(); target = link.href; });
        link.click();
        return { target, copied: await copy(modules.createCardCopyButton(post, () => '1')) };
    });
    assert.equal(result.target, 'https://t.co/onlyShort', '仅有短链时点击目标');
    assert.equal(result.copied, result.target, '短链复制与点击目标一致');
    return result;
}

async function altText(context) {
    const markdown = await fixture(context, ({ post, modules, copy }) => {
        post.innerHTML = '<img loading="lazy" src="https://pbs.twimg.com/media/fixture" alt="落日 [海边]">';
        return copy(modules.createCardCopyButton(post, () => '2'));
    });
    assert.equal(markdown, '![落日 \\[海边\\]](https://pbs.twimg.com/media/fixture)', '保留作者描述并转义括号');
    return { escaped: true };
}

async function duplicate(context) {
    const text = await fixture(context, ({ post, modules, copy }) => {
        post.innerHTML = '<div dir="auto" class="whitespace-pre-wrap letterforms-chirp">地址 https://example.org/doc</div>' +
            '<a target="_blank" href="https://example.org/doc"><img loading="lazy" src="https://pbs.twimg.com/card_img/fixture"></a>';
        return copy(modules.createCardCopyButton(post, () => '3'));
    });
    assert.equal(text, '地址 https://example.org/doc', '预览卡与正文同址只保留一次');
    return { occurrences: 1 };
}

/** 只有受控菜单会变更本地状态。真实页面仅查看原生菜单。 */
async function relation(context) {
    const changes = await fixture(context, async ({ post, modules }) => {
        let following = false;
        const log = [];
        const more = post.appendChild(document.createElement('button'));
        more.setAttribute('aria-controls', 'native');
        more.onclick = () => {
            more.setAttribute('aria-expanded', 'true');
            const menu = document.createElement('div');
            menu.id = 'native';
            menu.role = 'menu';
            menu.dataset.slot = 'xds-menu-content';
            menu.dataset.open = '';
            const action = following ? '取消关注' : '关注';
            for (const author of ['other', 'sample']) {
                const item = menu.appendChild(document.createElement('button'));
                item.role = 'menuitem';
                item.textContent = action + ' @' + author;
                item.onclick = () => {
                    following = !following;
                    log.push([item.textContent, following]);
                    more.setAttribute('aria-expanded', 'false');
                    menu.remove();
                };
            }
            post.append(menu);
        };
        for (const action of ['follow', 'unfollow']) {
            await modules.invokeNativeMenu({ more, handle: 'sample' }, () => true, action);
        }
        return log;
    });
    assert.deepEqual(changes, [['关注 @sample', true], ['取消关注 @sample', false]], '同一作者的关注与恢复');
    return { changes };
}

module.exports = { 'Func-0008': article, 'Func-0014': relation, 'Func-0021': shortLink,
    'Func-0023': altText, 'Func-0032': duplicate };
