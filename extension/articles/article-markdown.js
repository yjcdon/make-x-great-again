(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const { resolveLinkUrl } = modules.directLinks;
    const { articleTitleSelector, articleBodySelector, photoSelector, ownElement, ownElements } = modules.dom;
    const { escapeText, markdownLink, readPhotoMarkdown, readArticleVideo } = modules.markdown;
    const headingSelector = 'h1, h2, h3, h4, h5, h6';
    const blockSelector = headingSelector + ', p, ul, ol, pre, blockquote, hr, figure, video, [data-slot="embedded-tweet-frame"]';
    const nonContentSelector = 'style, script, template, noscript, [hidden], [aria-hidden="true"]';
    const nonInlineSelector = 'button, img, svg, ul, ol, ' + nonContentSelector;
    const videoFigure = 'figure:has(img[src^="https://pbs.twimg.com/amplify_video_thumb/"], img[src^="https://pbs.twimg.com/ext_tw_video_thumb/"])';

    /** 播放器挂载前，X 可能只给出视频缩略图。等每段视频可导出再允许复制。 */
    modules.articleMediaReady = body => Array.from(body.querySelectorAll(videoFigure)).every(readArticleVideo);

    function wrapInline(text, format) {
        const content = text.trim();
        return content ? text.replace(content, () => format(content)) : text;
    }

    function codeFence(text, minimum) {
        const length = (text.match(/\x60+/g) ?? []).reduce((max, run) => Math.max(max, run.length + 1), minimum);
        return '`'.repeat(length);
    }

    function readInlineMarkers(node) {
        const markers = [];
        const { fontWeight, fontStyle, textDecorationLine } = node.style;
        if (node.matches('strong, b') || fontWeight === 'bold' || Number(fontWeight) >= 600) markers.push('**');
        if (node.matches('em, i') || fontStyle === 'italic') markers.push('*');
        if (node.matches('s, del, strike') || textDecorationLine.includes('line-through')) markers.push('~~');
        return markers;
    }

    /** 将正文行内节点转成 Markdown，同一种格式在嵌套标签中只应用一次。 */
    function readInline(node, inheritedMarkers = []) {
        if (node.nodeType === Node.TEXT_NODE) return escapeText(node.data);
        if (node.nodeType !== Node.ELEMENT_NODE || node.matches(nonInlineSelector)) return '';
        if (node.localName === 'br') return '  \n';
        if (node.localName === 'code') {
            const value = node.textContent;
            const fence = codeFence(value, 1);
            return value ? fence + ' ' + value + ' ' + fence : '';
        }

        const markers = readInlineMarkers(node).filter(marker => !inheritedMarkers.includes(marker));
        const activeMarkers = markers.length ? [...inheritedMarkers, ...markers] : inheritedMarkers;
        let text = Array.from(node.childNodes, child => readInline(child, activeMarkers)).join('');
        if (node.matches('a[href]')) {
            const url = resolveLinkUrl(node)?.href;
            if (url) text = wrapInline(text, label => markdownLink(label, url)) || markdownLink(escapeText(url), url);
        }
        return markers.reduce((value, marker) => wrapInline(value, inner => marker + inner + marker), text);
    }

    function readList(list) {
        const ordered = list.localName === 'ol';
        let next = list.start ?? 1;
        return Array.from(list.querySelectorAll(':scope > li'), item => {
            const number = item.hasAttribute('value') ? item.value : next;
            next = number + 1;
            const marker = ordered ? number + '. ' : '- ';
            const continuation = ' '.repeat(marker.length);
            const value = readInline(item).trim().replace(/\n/g, '\n' + continuation);
            const nested = Array.from(item.querySelectorAll(':scope > ul, :scope > ol'), readList).join('\n');
            return marker + value + (nested ? '\n' + continuation + nested.replace(/\n/g, '\n' + continuation) : '');
        }).join('\n');
    }

    function readCodeBlock(pre) {
        const code = pre.querySelector('code') ?? pre;
        const text = code.textContent.replace(/\n$/, '');
        const language = code.className.match(/(?:^|\s)language-([\w+-]+)/)?.[1];
        const fence = codeFence(text, 3);
        return fence + (language && language !== 'plaintext' ? language : '') + '\n' + text + '\n' + fence;
    }

    function readBlock(block, headingOffset) {
        const tag = block.localName;
        if (block.matches(nonContentSelector)) return '';
        if (tag === 'pre') return readCodeBlock(block);
        if (block.matches('[data-slot="embedded-tweet-frame"]')) {
            const path = block.getAttribute('data-href');
            return path && /^\/[\w]+\/status\/\d+$/.test(path) ? markdownLink('引用的 X 帖子', location.origin + path) : '';
        }
        if (tag === 'figure' || tag === 'video' || block.querySelector(':scope > video')) {
            const video = readArticleVideo(block);
            if (video) return video;
            const photos = Array.from(block.querySelectorAll(photoSelector), readPhotoMarkdown);
            const caption = block.querySelector('figcaption');
            return [...photos, caption && readInline(caption).trim()].filter(Boolean).join('\n\n');
        }
        if (tag === 'ul' || tag === 'ol') return readList(block);
        if (tag === 'hr') return '---';
        if (/^h[1-6]$/.test(tag)) return '#'.repeat(Math.min(6, Number(tag[1]) + headingOffset)) + ' ' + readInline(block).trim();
        if (tag === 'blockquote') return readInline(block).trim().split('\n').map(line => '> ' + line).join('\n');
        if (tag !== 'p' && (block.querySelector(blockSelector) || block.querySelector(photoSelector))) {
            return Array.from(block.children, child => readBlock(child, headingOffset)).filter(Boolean).join('\n\n');
        }
        if (tag === 'img') return readPhotoMarkdown(block);
        return readInline(block).trim();
    }

    /** 将 X 文章的正文结构和链接转换成剪贴板中的 Markdown。 */
    function readArticleMarkdown(article) {
        const title = ownElement(article, articleTitleSelector)?.textContent.trim();
        const body = ownElement(article, articleBodySelector);
        if (!title || !body) return;
        const headings = Array.from(body.querySelectorAll(headingSelector), node => Number(node.localName[1]));
        const text = readBlock(body, 2 - Math.min(6, ...headings));
        const firstPhoto = ownElements(article, photoSelector).find(photo => !body.contains(photo));
        const cover = firstPhoto ? readPhotoMarkdown(firstPhoto) : '';
        return (cover || text) && ['# ' + escapeText(title), cover, text].filter(Boolean).join('\n\n');
    }

    modules.createArticleCopyButton = article => modules.createCopyButton(() => readArticleMarkdown(article));
})();
