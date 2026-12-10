(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const primarySelector = 'main';
    const postEntrySelector = ':is([data-href*="/status/"], [data-navigation-stop][tabindex="-1"])';
    const postSelector = postEntrySelector + ' > article:not(:has(> article)), ' + postEntrySelector + ' > article > article';
    const quoteSelector = '[data-slot="embedded-tweet-frame"]';
    const permalinkSelector = 'a[data-base-ui-tooltip-trigger][href*="/status/"]';
    const avatarSelector = '[data-post-avatar]';
    const moreSelector = 'button[data-slot="xds-menu-trigger"]:has(use[href="#icon-more-dots-hor"])';
    const textSelector = 'div[dir="auto"].whitespace-pre-wrap.letterforms-chirp';
    const photoSelector = 'img[src^="https://pbs.twimg.com/media/"]';
    const articleTitleSelector = '[data-article-part="title"]';
    const articleBodySelector = '[data-article-part="body"]';
    const statusPath = /^\/([\w]+)\/status\/(\d+)\/?$/;

    function ownElements(post, selector) {
        return Array.from(post.querySelectorAll(selector))
            .filter(node => node.closest('article') === post && !node.closest(quoteSelector));
    }

    function ownElement(post, selector) {
        return ownElements(post, selector)[0];
    }

    /** 从卡片自己的永久链接确定作者和帖子，引用、文章正文中的链接不参与。 */
    function readPostIdentity(post) {
        if (post.closest(quoteSelector)) return;
        const wrapper = post.parentElement?.closest(postEntrySelector);
        const match = statusPath.exec(wrapper?.getAttribute('data-href') ?? '');
        if (match) return { handle: match[1].toLowerCase(), id: match[2] };

        for (const link of ownElements(post, permalinkSelector)) {
            if (link.origin !== location.origin || link.closest(articleBodySelector)) continue;
            const status = statusPath.exec(link.pathname);
            if (status) return { handle: status[1].toLowerCase(), id: status[2] };
        }
    }

    /** 找到包含当前作者和三点菜单的标题栏，避免把动作插进正文或引用。 */
    function readPostHeader(post, handle, more) {
        const author = ownElements(post, `a[href="/${handle}" i]`).find(link =>
            !link.closest(avatarSelector + ', ' + articleBodySelector));
        if (!author) return;
        let header = author.parentElement;
        while (more && header !== post && !header.contains(more)) header = header.parentElement;
        if (header !== post) return header;
    }

    modules.dom = {
        primarySelector, postSelector, quoteSelector, permalinkSelector, moreSelector, textSelector, photoSelector,
        articleTitleSelector, articleBodySelector, ownElements, ownElement, readPostIdentity, readPostHeader
    };
})();
