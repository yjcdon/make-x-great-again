const assert = require('node:assert/strict');
const { MissingSample } = require('../公共脚本/browser.cjs');
const body = ' [data-article-part="body"]';

function plainMarkdown(text) {
    return text.replace(/\\([\\`*_\[\]<>~#|+.)-])/g, '$1').trim();
}

module.exports = {
    async 'Func-0001'({ page, open, copy }) {
        const post = await open('列表文章');
        const titleSelector = post + ' [data-article-part="title"]';
        const title = await page.evaluate(selector => document.querySelector(selector).innerText.trim(), titleSelector);
        assert.equal((await copy()).split('\n')[0], '# ' + title);
    },
    async 'Func-0002'({ open, copy }) {
        await open('列表文章');
        assert.ok((await copy()).includes('[F5Bot](https://f5bot.com/)'), '文章 Markdown 中缺少 F5Bot 链接');
    },
    async 'Func-0003'({ page, open, copy }) {
        const post = await open('列表文章');
        const headings = await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('h1,h2,h3,h4,h5,h6')]
            .map(heading => ({ level: Number(heading.tagName[1]), text: heading.innerText.trim() })), post + body);
        assert.ok(headings.length >= 2, '样本需包含至少两个小标题');
        const firstLevel = Math.min(...headings.map(heading => heading.level));
        const lines = (await copy()).split('\n').map(plainMarkdown);
        let previous = 0;
        for (const { level, text } of headings) {
            const line = lines.indexOf('#'.repeat(Math.min(6, level - firstLevel + 2)) + ' ' + text, previous + 1);
            assert.ok(line > previous, '缺少顺序正确的文章小标题：' + text);
            previous = line;
        }
    },
    async 'Func-0004'({ page, open, copy }) {
        const post = await open('列表文章');
        const pair = await page.evaluate(selector => {
            const blocks = [...document.querySelector(selector).querySelectorAll('p')];
            const plain = element => element?.matches('p,div') && element.innerText.trim().length > 12
                && !element.querySelector('a,strong,b,em,i,code,img,video,br,[style*="font-weight"],[style*="font-style"]');
            const index = blocks.findIndex((block, i) => plain(block) && plain(blocks[i + 1])
                && block.nextElementSibling === blocks[i + 1]);
            return index < 0 ? [] : blocks.slice(index, index + 2).map(block => block.innerText.trim());
        }, post + body);
        assert.equal(pair.length, 2, '样本需包含两个相邻的纯文本段落');
        assert.ok(plainMarkdown((await copy())).includes(pair.join('\n\n')), '真实文章段落之间缺少 Markdown 空行');
    },
    async 'Func-0005'({ page, open, copy }) {
        const post = await open('列表文章');
        const items = await page.evaluate(selector => {
            const list = [...document.querySelector(selector).querySelectorAll('ul,ol')].find(element => element.children.length >= 2);
            return [...list?.children ?? []].map(item => item.innerText.trim().slice(0, 18));
        }, post + body);
        assert.ok(items.length >= 2, '样本需包含至少两个列表项');
        const lines = plainMarkdown((await copy())).split('\n');
        let previous = -1;
        for (const item of items) {
            const line = lines.findIndex((text, index) => index > previous && /^\s*(?:- |\d+\. )/.test(text)
                && text.replace(/\*\*/g, '').includes(item));
            assert.ok(line > previous, '缺少顺序正确的 Markdown 列表项：' + item);
            previous = line;
        }
    },
    async 'Func-0006'({ page, open, copy }) {
        const post = await open('图文文章');
        const images = await page.evaluate(selector => {
            const article = document.querySelector(selector);
            const content = article.querySelector('[data-article-part="body"]');
            const media = (image) => new URL(image.currentSrc || image.src).pathname;
            const cover = [...article.querySelectorAll('img[src*="twimg.com/media/"]')].find(image => !content.contains(image));
            const section = [...content.querySelectorAll('figure')].find(block => block.querySelector('img[src*="twimg.com/media/"]'));
            const illustration = section?.querySelector('img[src*="twimg.com/media/"]');
            return {
                cover: cover && media(cover),
                illustration: illustration && media(illustration),
                precedingText: section?.previousElementSibling?.innerText.trim().slice(-36)
            };
        }, post);
        assert.ok(images.cover && images.illustration && images.precedingText, '样本需包含封面和位于正文后的配图');
        const markdown = (await copy());
        const blocks = markdown.split('\n\n');
        assert.ok(blocks[1]?.startsWith('![') && blocks[1].includes(images.cover), '标题后应为封面');
        const index = blocks.findIndex(block => block.startsWith('![') && block.includes(images.illustration));
        assert.ok(index > 1, '正文图应出现在封面之后');
        assert.ok(plainMarkdown(blocks[index - 1]).replace(/\*\*/g, '').endsWith(images.precedingText),
            '正文图应紧随同一个原文段落');
    },
    async 'Func-0007'({ page, open, copy }) {
        const post = await open('视频文章');
        const expected = await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('video')].map(video => {
            const section = video.closest('figure') || video.parentElement;
            return {
                id: (video.currentSrc || video.src || video.poster).match(/_video(?:_thumb)?\/(\d+)\//)?.[1],
                before: section.previousElementSibling?.innerText.trim().split('\n').at(-1),
                after: section.nextElementSibling?.innerText.trim().split('\n')[0]
            };
        }), post + body);
        if (expected.length !== 3 || expected.some(e => !e.id || !e.before || !e.after))
            throw new MissingSample('需要三个视频及其相邻段落');
        const blocks = (await copy()).split(/\n\s*\n/).map(plainMarkdown);
        const videos = blocks.map((block, index) => ({
            id: block.match(/^<video [^>]*src="https:\/\/video\.twimg\.com\/amplify_video\/(\d+)\/[^"]+\.mp4(?:\?[^"]*)?"[^>]*><\/video>$/)?.[1],
            index
        })).filter(video => video.id);
        assert.deepEqual(videos.map(video => video.id), expected.map(item => item.id), '视频标识和顺序');
        for (const [i, { index }] of videos.entries()) {
            const paragraph = block => block?.replace(/^#{1,6} /, '').replaceAll('**', '').trim();
            assert.ok(paragraph(blocks[index - 1])?.endsWith(expected[i].before), '视频前的段落 ' + (i + 1));
            assert.ok(paragraph(blocks[index + 1])?.startsWith(expected[i].after), '视频后的段落 ' + (i + 1));
        }
    },
};
