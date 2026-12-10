(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;

    const { ownElement, moreSelector, readPostIdentity, readPostHeader } = modules.dom;

    modules.createPostActions = (schedulePost) => {
        const grokSelector = 'button:has(use[href="#icon-logo-grok"], svg[data-icon="icon-logo-grok"])';
        const discussionPath = /^\/(?:[\w]+|i\/web)\/status\/(\d+)\/?$/;
        const quotesPath = /^\/(?:[\w]+|i\/web)\/status\/\d+\/quotes\/?$/;
        const notificationsPath = /^\/notifications(?:\/(?:verified|priority|mentions))?\/?$/;
        const searchPath = /^\/search\/?$/;
        const historyPath = /^\/i\/(?:history(?:\/likes)?|bookmarks)\/?$/;
        const profileFeedPath = /^\/[\w]+(?:\/(?:with_replies|reposts|media|articles))?\/?$/;
        const listPath = /^\/i\/lists\/\d+\/?$/;
        const communityPath = /^\/(?:[\w]+\/communities(?:\/explore)?|i\/communities\/\d+)\/?$/;
        const feedbackIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 13.6c1.64-.013 3.278.76 4.284 2.02.114.14.218.282.317.43l-1.202.9c-.088-.102-.177-.197-.272-.289-.844-.823-1.98-1.264-3.125-1.26-1.146-.002-2.282.441-3.129 1.263-.095.092-.185.186-.273.287l-1.2-.902c.1-.149.205-.29.319-.429C8.728 14.364 10.36 13.59 12 13.6zM9.25 8c.828 0 1.5.796 1.5 1.9 0 1.105-.672 1.85-1.5 1.85s-1.5-.745-1.5-1.85c0-1.104.672-1.9 1.5-1.9zm5.5 0c.828 0 1.5.796 1.5 1.9 0 1.105-.672 1.85-1.5 1.85s-1.5-.745-1.5-1.85c0-1.104.672-1.9 1.5-1.9z"/><path fill-rule="evenodd" d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2zm0 2c-4.418 0-8 3.582-8 8s3.582 8 8 8 8-3.582 8-8-3.582-8-8-8z"/></svg>';
        const countFormat = new Intl.NumberFormat('en');
        const blockIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="m5.6 5.6 12.8 12.8" stroke="currentColor" stroke-width="2"/></svg>';
        const cards = new WeakMap();
        let context;
        const { invokeNativeMenu, readFeedbackLabel, readXPageLocation } = modules;

        function readViewerHandle(root) {
            return modules.readXContext(root)?.viewerScreenName?.toLowerCase();
        }

        function readPost(article, identity = readPostIdentity(article)) {
            if (!identity) return null;
            const more = ownElement(article, moreSelector);
            const header = readPostHeader(article, identity.handle, more);
            return header ? { ...identity, more, header } : null;
        }

        function selectedHomeTab() {
            return document.querySelector('[role="tab"][aria-selected="true"]');
        }

        function ownsPost(article, post) {
            if (!article.isConnected) return false;
            const current = readPost(article);
            return current?.id === post.id && current.handle === post.handle && current.more === post.more;
        }

        function isReply(article, id) {
            const { main, discussionId, replies } = context;
            if (!discussionId || !id || id === discussionId || article === main) return false;
            if (main?.isConnected) {
                return Boolean(main.compareDocumentPosition(article) & Node.DOCUMENT_POSITION_FOLLOWING);
            }
            if (replies.has(id)) return true;

            // 滚动使主帖卸载后，用 X 已加载的回复关系判断卡片归属。
            const visited = new Set([id]);
            for (let parent = modules.readPostData(id)?.parentId; parent && !visited.has(parent);
                parent = modules.readPostData(parent)?.parentId) {
                if (parent === discussionId || replies.has(parent)) return true;
                visited.add(parent);
            }
            return false;
        }

        /** 渲染和点击共用同一套页面、作者和主帖判断。 */
        function availablePost(page, article, post, reply) {
            if (!post?.more || !page?.viewer || post.handle === page.viewer) return false;
            return page.timeline || article === page.main || (reply ?? isReply(article, post.id));
        }

        async function activate(article, post, action, button, event) {
            event.preventDefault();
            event.stopPropagation();
            if (!event.isTrusted || button.getAttribute('aria-disabled') === 'true') return;

            const page = context;
            if (!availablePost(page, article, post) || (action === 'feedback' && !readFeedbackLabel(post))) return;
            const tab = page.home ? selectedHomeTab() : null;
            const canAct = () => location.pathname === page.path && (!page.home || selectedHomeTab() === tab)
                && (page.searchQuery === undefined || readXPageLocation().search === page.searchQuery)
                && button.isConnected && readViewerHandle(page.root) === page.viewer && ownsPost(article, post)
                && availablePost(context, article, post);
            button.setAttribute('aria-disabled', 'true');
            try {
                const result = await invokeNativeMenu(post, canAct, action);
                if (result === false && action === 'block') {
                    const entry = cards.get(article);
                    if (entry?.block === button) {
                        entry.blockUnavailable = true;
                        schedulePost(article);
                    }
                }
            } finally {
                button.removeAttribute('aria-disabled');
            }
        }

        function addButton(article, post, kind, label) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'mxga-' + kind;
            if (kind !== 'follow') {
                button.classList.add('mxga-icon');
                button.setAttribute('aria-label', label);
                button.innerHTML = kind === 'block' ? blockIcon : feedbackIcon;
            }
            button.addEventListener('click', (event) => {
                void activate(article, post, kind === 'follow' ? button.dataset.action : kind, button, event);
            });
            return button;
        }

        function createActionRow(article, post, feedbackLabel, showCopy, articleView) {
            const row = document.createElement('div');
            row.className = 'mxga-action-row';
            const authorActions = document.createElement('div');
            authorActions.className = 'mxga-author-actions';
            authorActions.hidden = true;
            const icons = document.createElement('div');
            icons.className = 'mxga-icons';
            const follow = addButton(article, post, 'follow');
            const block = addButton(article, post, 'block', '屏蔽 @' + post.handle);
            const feedback = feedbackLabel ? addButton(article, post, 'feedback', feedbackLabel) : null;
            let copy = null;
            if (articleView) {
                copy = modules.createArticleCopyButton(article);
            } else if (showCopy) {
                copy = modules.createCardCopyButton(article, () => {
                    if (article.isConnected && readPostIdentity(article)?.id === post.id) return post.id;
                });
            }
            const counts = document.createElement('span');
            counts.className = 'mxga-counts';
            counts.lang = 'zh-CN';
            authorActions.append(follow, counts);
            icons.append(block);
            if (feedback) icons.append(feedback);
            row.append(authorActions, icons);
            post.header.after(row);
            return { ...post, row, authorActions, icons, follow, block, feedback, copy, counts, articleView };
        }

        /** 在原生标题栏或快捷操作行放置同一个复制按钮。 */
        function placeCopy(entry, inline) {
            const { copy, icons, more, header, feedback } = entry;
            if (!copy) return;
            copy.classList.toggle('mxga-card-copy-inline', inline);
            if (!inline) {
                if (copy.parentElement === icons) return;
                if (feedback) icons.prepend(copy);
                else icons.append(copy);
            } else {
                let anchor = header.querySelector(grokSelector) ?? more ?? header.lastElementChild;
                if (!anchor) return;
                while (more && !anchor.parentElement.contains(more)) anchor = anchor.parentElement;
                if (anchor.previousElementSibling !== copy) anchor.before(copy);
            }
        }

        function updateAuthorActions(entry, state) {
            const showFollow = typeof state?.following === 'boolean' && !state.requested;
            entry.follow.hidden = !showFollow;
            if (showFollow) {
                const label = state.following ? '取关' : '关注';
                if (entry.follow.textContent !== label) entry.follow.textContent = label;
                entry.follow.dataset.action = state.following ? 'unfollow' : 'follow';
            }

            const counts = state?.requested ? '' : [
                [state?.counts?.following, '正在关注'],
                [state?.counts?.followers, '关注者']
            ].filter(([count]) => Number.isSafeInteger(count) && count >= 0)
                .map(([count, label]) => countFormat.format(count) + ' ' + label)
                .join(' / ');
            if (entry.counts.textContent !== counts) entry.counts.textContent = counts;
            entry.counts.hidden = !counts;
            entry.authorActions.hidden = !showFollow && !counts;
        }

        /** 初始化页面范围和身份。调用方只在页面、主栏或身份入口变化时调用。 */
        function updatePage(root) {
            const { pathname: path, search } = readXPageLocation();
            if (context?.root === root && context.path === path && context.search === search) {
                const viewer = readViewerHandle(root);
                if (context.viewer === viewer) return false;
                context.viewer = viewer;
                return true;
            }
            const home = path === '/home' || path === '/';
            const searchQuery = searchPath.test(path) ? search : undefined;
            const timeline = home || searchQuery !== undefined || notificationsPath.test(path) || historyPath.test(path)
                || listPath.test(path) || communityPath.test(path) || quotesPath.test(path) || profileFeedPath.test(path);
            const discussionId = discussionPath.exec(path)?.[1];
            context = {
                root, path, search, viewer: readViewerHandle(root), home, timeline, searchQuery, discussionId,
                main: undefined, replies: new Set(), replyCards: new WeakSet(), waiting: new Set()
            };
            return true;
        }

        function removePost(article) {
            if (context?.main === article) {
                context.main = undefined;
                }
            context?.waiting.delete(article);
            context?.replyCards.delete(article);
            removeActionRow(article);
        }

        function removeActionRow(article) {
            const entry = cards.get(article);
            if (!entry) return;
            entry.copy?.remove();
            entry.row.remove();
            cards.delete(article);
        }

        function retryWaitingReplies() {
            for (const article of context.waiting) schedulePost(article);
            context.waiting.clear();
        }

        /** 更新单张卡片，主帖和作者关系可在卡片挂载后补齐。 */
        function refreshPost(article, data) {
            const { discussionId } = context;
            const identity = readPostIdentity(article);
            if (discussionId && (!context.main?.isConnected || context.main === article)) {
                if (identity?.id === discussionId) {
                    if (context.main !== article) {
                        context.main = article;
                        retryWaitingReplies();
                    }
                } else if (context.main === article) {
                    context.main = undefined;
                }
            }

            const reply = isReply(article, identity?.id);
            if (reply) {
                context.replyCards.add(article);
                if (identity) context.replies.add(identity.id);
            } else {
                context.replyCards.delete(article);
            }
            if (discussionId && !reply && !context.main?.isConnected) context.waiting.add(article);
            else context.waiting.delete(article);

            const post = identity ? readPost(article, identity) : null;
            const showAuthor = availablePost(context, article, post, reply);
            const ownPost = Boolean(post && post.handle === context.viewer);
            const feedbackLabel = showAuthor && !data?.staleEdit ? readFeedbackLabel(post) : undefined;
            const main = article === context.main;
            const articleView = main ? ownElement(article, modules.dom.articleBodySelector) : undefined;
            const showCopy = Boolean(post && (articleView || modules.hasOrdinaryPostContent(article)));
            const show = showAuthor || showCopy;
            let entry = cards.get(article);
            if (entry && (!show || entry.id !== post.id || entry.handle !== post.handle
                || entry.more !== post.more || entry.header !== post.header
                || Boolean(entry.copy) !== showCopy || entry.articleView !== articleView
                || entry.feedback?.getAttribute('aria-label') !== feedbackLabel || !entry.row.isConnected)) {
                removeActionRow(article);
                entry = null;
            }
            if (show) {
                if (!entry) {
                    entry = createActionRow(article, post, feedbackLabel, showCopy, articleView);
                    cards.set(article, entry);
                }
                const author = showAuthor ? data?.author : undefined;
                updateAuthorActions(entry, author?.handle?.toLowerCase() === post.handle ? author : undefined);
                placeCopy(entry, !articleView && ownPost);
                entry.block.hidden = !showAuthor || Boolean(entry.blockUnavailable);
                if (entry.feedback) entry.feedback.hidden = !showAuthor;
                entry.icons.hidden = entry.block.hidden && (!entry.feedback || entry.feedback.hidden)
                    && !entry.icons.contains(entry.copy);
                entry.row.hidden = entry.authorActions.hidden && entry.icons.hidden;
            }
            return main;
        }

        return {
            updatePage, refreshPost, removePost,
            canTranslate: (article, parentId) => context?.root.contains(article) && (!context.discussionId
                || context.replyCards.has(article) || (article === context.main && Boolean(parentId))),
            isCurrentPage: () => {
                const { pathname, search } = readXPageLocation();
                return context?.path === pathname && context.search === search;
            }
        };
    };
})();
