(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const { moreSelector } = modules.dom;
    const menuSelector = '[role="menu"][data-slot="xds-menu-content"]';
    const confirmationSelector = '[role="dialog"][data-slot="xds-modal-surface"]:has(.bg-btn-destructive)';
    const menuLabels = {
        follow: /^(?:关注|關注|跟隨|Follow)\s+@([\w]+)$/i,
        unfollow: /^(?:取消关注|取消關注|取消跟隨|Unfollow)\s+@([\w]+)$/i,
        block: /^(?:屏蔽|封鎖|Block)\s+@([\w]+)$/i,
        feedback: /^(?:这个帖子没有帮助|对此帖子不感兴趣|對此貼文不感興趣|對此帖子不感興趣|Not interested in this post|This post isn['’]t helpful|Show less often)$/i
    };
    let openingMenu = false;
    let activeTrigger;
    const feedbackItems = new WeakMap();

    function visibleMenus() {
        return Array.from(document.querySelectorAll(menuSelector)).filter(menu => menu.getClientRects().length);
    }

    function ownedMenu(trigger) {
        if (trigger.getAttribute('aria-expanded') !== 'true') return;
        const menus = visibleMenus();
        const controls = trigger.getAttribute('aria-controls');
        return menus.find(menu => (controls && controls === menu.id)
            || (trigger.id && trigger.id === menu.getAttribute('aria-labelledby')));
    }

    function waitForDom(check) {
        const ready = check();
        if (ready) return Promise.resolve(ready);
        return new Promise(resolve => {
            const observer = new MutationObserver(() => {
                const value = check();
                if (value) finish(value);
            });
            const timeout = setTimeout(() => finish(null), 1200);
            function finish(value) {
                clearTimeout(timeout);
                observer.disconnect();
                resolve(value);
            }
            observer.observe(document.body, {
                childList: true, subtree: true, attributes: true,
                attributeFilter: ['aria-expanded', 'aria-controls', 'data-open', 'hidden']
            });
        });
    }

    function matchingItem(menu, action, handle) {
        const items = Array.from(menu.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"]):not([data-disabled])'))
            .filter(item => {
                const match = menuLabels[action].exec(item.textContent.replace(/\p{Cf}/gu, '').trim());
                return action === 'feedback' ? Boolean(match) : match?.[1].toLowerCase() === handle;
            });
        return items.length === 1 ? items[0] : null;
    }

    /** 为已打开过原生菜单的帖子记住 X 当时提供的反馈操作。 */
    modules.observeNativeFeedback = schedulePost => {
        document.addEventListener('click', async event => {
            const trigger = event.target.closest?.(moreSelector);
            const post = trigger?.closest('article');
            if (!event.isTrusted || !post || trigger === activeTrigger || trigger.getAttribute('aria-expanded') === 'true') return;
            const identity = modules.dom.readPostIdentity(post);
            if (!identity) return;
            const menu = await waitForDom(() => ownedMenu(trigger));
            if (!menu || modules.dom.readPostIdentity(post)?.id !== identity.id) return;

            const label = matchingItem(menu, 'feedback')?.textContent.trim();
            feedbackItems.set(trigger, { id: identity.id, label });
            schedulePost(post);
        }, true);
    };

    modules.readFeedbackLabel = ({ more, id }) => {
        const item = feedbackItems.get(more);
        return item?.id === id ? item.label : undefined;
    };

    /** 从当前卡片打开并校验原生菜单，再调用唯一匹配的操作。 */
    modules.invokeNativeMenu = async (post, canAct, action) => {
        const { more, handle } = post;
        if (!canAct() || openingMenu || visibleMenus().length
            || document.querySelector(confirmationSelector + '[data-open]')) return;
        openingMenu = true;
        activeTrigger = more;
        let menu;
        try {
            more.click();
            menu = await waitForDom(() => ownedMenu(more));
            if (!menu || !canAct()) return;
            menu.classList.add('mxga-shortcut-menu');
            const item = matchingItem(menu, action, handle);
            if (!item) return false;
            item.click();
            await waitForDom(() => ownedMenu(more) !== menu);
            return true;
        } finally {
            if (menu && ownedMenu(more) === menu) {
                menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            }
            menu?.classList.remove('mxga-shortcut-menu');
            activeTrigger = undefined;
            openingMenu = false;
        }
    };
})();
