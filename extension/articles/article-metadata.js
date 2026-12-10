(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const { articleTitleSelector, articleBodySelector, permalinkSelector, ownElement, ownElements, readPostIdentity } = modules.dom;

    /** 从原帖信息栏读取 X 当前展示的时间和浏览量，沿用原生语言和数字格式。 */
    function readArticleMetadata(post, id) {
        const suffix = '/status/' + id;
        const links = ownElements(post, permalinkSelector).filter(link =>
            link.origin === location.origin && !link.closest(articleBodySelector));
        const time = links.find(link => link.pathname.endsWith(suffix));
        // X 可将浏览量指向分析页，也可在同一信息栏里使用原帖链接。
        const views = links.find(link => link.pathname.endsWith(suffix + '/analytics'))
            ?? links.find(link => time && link !== time && link.pathname.endsWith(suffix) && link.parentElement.contains(time));
        return [time, views].map(link => link?.innerText.trim().replace(/\s+/g, ' ')).filter(Boolean).join(' · ');
    }

    /** 在文章标题下更新信息行，重访或重新渲染时沿用同一个位置。 */
    modules.refreshArticleMetadata = post => {
        const title = ownElement(post, articleTitleSelector);
        const id = title && readPostIdentity(post)?.id;
        if (!id) return;
        const text = readArticleMetadata(post, id);
        let metadata = title.parentElement.querySelector(':scope > .mxga-article-metadata');
        if (!text) {
            metadata?.remove();
            return;
        }
        if (!metadata) {
            metadata = document.createElement('div');
            metadata.className = 'mxga-article-metadata';
        }
        if (metadata.textContent !== text) metadata.textContent = text;
        if (title.nextElementSibling !== metadata) title.after(metadata);
    };
})();
