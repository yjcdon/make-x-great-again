(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const { readCopyText, expandCopyLinks, resolveLinkUrl } = modules.directLinks;
    const { textSelector, photoSelector, articleBodySelector, ownElement, ownElements } = modules.dom;
    const moreTextSelector = 'button[lang].hover\\:underline';
    const previewSelector = 'a[target="_blank"]:has(img[src^="https://pbs.twimg.com/card_img/"])';
    const copyIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
    const copiedIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    /** 点击时读取当前内容，并把纯文本写入剪贴板。 */
    function createCopyButton(readText) {
        const label = '复制全文';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mxga-icon mxga-card-copy';
        button.lang = 'zh-CN';
        button.setAttribute('aria-live', 'polite');
        let resetLabel;

        function showStatus(text) {
            button.title = text;
            button.setAttribute('aria-label', text);
            button.innerHTML = text === '已复制' ? copiedIcon : copyIcon;
        }

        showStatus(label);
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            event.stopPropagation();

            const text = readText();
            if (!text) return;
            try {
                await navigator.clipboard.writeText(text);
            } catch {
                return;
            }
            clearTimeout(resetLabel);
            showStatus('已复制');
            resetLabel = setTimeout(() => showStatus(label), 1000);
        });
        return button;
    }

    modules.createCopyButton = createCopyButton;

    function escapeText(text) {
        return text.replace(/[\\\x60*_[\]<>~#|]/g, '\\$&')
            .replace(/^([ \t]*(?:\d{1,9})?)([+.)-])(?=\s)/gm, '$1\\$2');
    }

    function markdownLink(label, url) {
        return '[' + label + '](' + url.replace(/[\\()]/g, '\\$&') + ')';
    }

    /** 帖子和文章都用 X 已渲染的图片地址生成 Markdown。 */
    function readPhotoMarkdown(image) {
        const url = image.currentSrc || image.src;
        if (!url.startsWith('https://pbs.twimg.com/media/')) return '';
        const alt = image.alt.trim();
        const label = /^(?:image|图像|圖像)?$/i.test(alt) ? 'picture' : alt;
        return '!' + markdownLink(escapeText(label), url);
    }

    function isMp4Variant(variant) {
        return variant.content_type === 'video/mp4' && variant.url?.startsWith('https://video.twimg.com/');
    }

    /** 视频播放器尚未挂载时，可以复制 X 已加载的 MP4 地址。 */
    modules.hasOrdinaryPostContent = (post, data) => !ownElement(post, articleBodySelector)
        && Boolean(ownElement(post, textSelector + ', ' + photoSelector + ', video, ' + previewSelector)
            || data?.videos?.some(variants => variants.some(isMp4Variant)));

    function comparable(text) {
        return text.trim().replace(/\s+/g, ' ').replace(/(?:…|\.\.\.)$/, '');
    }

    /** 仅在当前正文与已加载原文或译文匹配时补齐折叠内容。 */
    function readPostText(post, data) {
        const shownTranslation = post.querySelector('.mxga-translated-text:not([hidden])');
        if (shownTranslation) return shownTranslation.textContent;
        const body = ownElement(post, textSelector);
        if (!body) return '';

        const visible = readCopyText(body);
        if (!ownElement(post, moreTextSelector)) return visible;
        const prefix = comparable(visible);
        if (!prefix) return visible;
        for (const [text, urls] of [[data?.translation, data?.translationUrls], [data?.original, data?.urls]]) {
            if (typeof text !== 'string') continue;
            const full = expandCopyLinks(text, urls);
            if (comparable(full).startsWith(prefix) && comparable(full) !== prefix) return full.trim();
        }
        return visible;
    }

    /** 复用 X 已提供的 MP4，优先选约 2.2 Mbps 以内清晰度最高的版本。 */
    function readVideoEmbed(variants) {
        const mp4 = variants?.filter(isMp4Variant)
            .sort((a, b) => b.bitrate - a.bitrate);
        const variant = mp4?.find(item => item.bitrate <= 2_200_000) ?? mp4?.at(-1);
        if (!variant) return '';
        const url = variant.url.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
        return '<video controls preload="none" src="' + url + '"></video>';
    }

    /** 文章使用 X 原生播放器上的 MP4 地址。 */
    function readArticleVideo(block) {
        const video = block.matches('video') ? block : block.querySelector('video');
        const url = [video?.currentSrc, video?.src, video?.querySelector('source[type="video/mp4"]')?.src]
            .find(value => typeof value === 'string' && value.split('?')[0].endsWith('.mp4'));
        return readVideoEmbed(url ? [{ content_type: 'video/mp4', url }] : []);
    }

    modules.markdown = { escapeText, markdownLink, readPhotoMarkdown, readArticleVideo };

    modules.createCardCopyButton = (post, readId) => createCopyButton(() => {
        const id = readId();
        if (!id) return;
        const data = modules.readPostData(id);
        const text = readPostText(post, data);
        const preview = ownElement(post, previewSelector);
        const destination = preview && resolveLinkUrl(preview);
        const previewUrl = destination && destination.origin !== location.origin && !text.includes(destination.href)
            ? destination.href : '';
        const photos = new Set(ownElements(post, photoSelector).map(readPhotoMarkdown));
        const videos = data?.videos.map(readVideoEmbed) ?? [];
        if (!videos.some(Boolean) && ownElement(post, 'video')) videos.push(readArticleVideo(post));
        return [text, previewUrl, ...photos, ...videos].filter(Boolean).join('\n\n');
    });
})();
