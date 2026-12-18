(() => {
    'use strict';

    const modules = window.__mxgaBootstrap = {};
    const apiOrigin = 'https://api.x.com';
    const friendshipPath = /^\/1\.1\/friendships\/(?:create|destroy)\.json$/;
    let router;
    let sessionHeaders;

    modules.reactFiber = element => {
        const key = Object.keys(element).find(name => /^__react(?:Fiber|Container)\$/.test(name));
        return element[key];
    };

    /** X 弹窗会遮罩地址栏，帖子仍属于原来的背景页面。 */
    modules.readXPageLocation = () => {
        let { pathname, search } = location;
        const background = history.state?.__tempLocation;
        if (typeof background?.pathname === 'string' && typeof background.searchStr === 'string') {
            const params = background.searchStr.slice(1).split('&');
            const pageParams = params.filter(param => !/^(?:%40|@)modal=/.test(param));
            if (pageParams.length !== params.length) {
                pathname = background.pathname;
                search = pageParams.length ? '?' + pageParams.join('&') : '';
            }
        }
        // X 创建弹窗时会将搜索词里的空格重新编码为 +。
        return { pathname, search: search.replaceAll('+', '%20') };
    };

    /** 查找新版网页的路由上下文，读取当前账号和已加载的 Relay 数据。 */
    modules.readXContext = root => {
        if (!router) {
            let fiber = modules.reactFiber(root) ?? modules.reactFiber(document);
            while (fiber?.return) fiber = fiber.return;
            const pending = [fiber?.stateNode?.current];
            while (pending.length) {
                const node = pending.pop();
                if (!node) continue;
                const props = node.memoizedProps;
                router = [props?.router, props?.value].find(candidate => typeof candidate?.navigate === 'function'
                    && typeof candidate.options?.context?.relayEnvironment?.getStore === 'function');
                if (router) break;
                pending.push(node.sibling, node.child);
            }
        }
        return router?.options?.context;
    };

    function source() {
        return router?.options.context.relayEnvironment.getStore().getSource();
    }

    function linked(field) {
        return field?.__ref ? source()?.get(field.__ref) : field;
    }

    function linkedList(field) {
        return field?.__refs?.map(id => source()?.get(id)).filter(Boolean) ?? (Array.isArray(field) ? field : []);
    }

    /** 只读取当前卡片对应的帖子，避免遍历整个时间线数据。 */
    function readTweet(id) {
        const tweet = source()?.get(btoa('Tweet:' + id));
        return tweet?.__typename === 'Tweet' && tweet.rest_id === id ? tweet : undefined;
    }

    function readParentId(tweet) {
        return linked(tweet?.reply_to_results)?.rest_id;
    }

    /** 沿 X 已加载的回复关系查找父帖，跳过正文和媒体数据。 */
    modules.readPostParentId = id => readParentId(readTweet(id));

    function readAuthor(tweet) {
        const user = linked(linked(linked(tweet?.core)?.user_results)?.result);
        if (user?.__typename !== 'User') return;
        return {
            handle: linked(user.core)?.screen_name,
            following: user.is_following ?? linked(user.relationship_perspectives)?.following,
            requested: user.follow_request_sent,
            counts: linked(user.relationship_counts)
        };
    }

    function readTranslation(tweet) {
        const availability = linked(tweet?.grok_translated_post_with_availability);
        return availability?.is_available === true ? linked(availability.data) : undefined;
    }

    /** 把 Relay 的引用还原为复制和翻译需要的帖子字段。 */
    modules.readPostData = id => {
        const tweet = readTweet(id);
        if (!tweet) return;
        const legacy = linked(tweet.legacy);
        const details = linked(tweet.details);
        const translation = readTranslation(tweet);
        const note = linked(linked(linked(tweet.note_tweet)?.note_tweet_results)?.result);
        const card = linked(tweet.card);
        const cardData = linked(card?.legacy);
        const cardUrl = linked(linkedList(cardData?.binding_values).find(binding => binding.key === 'card_url')?.value);
        const displayRange = details?.display_text_range;
        const text = details?.full_text;
        const original = typeof text === 'string' && Array.isArray(displayRange)
            ? Array.from(text).slice(...displayRange).join('') : text;
        return {
            author: readAuthor(tweet),
            parentId: readParentId(tweet),
            staleEdit: tweet.is_stale_edit === true,
            original: note?.text ?? original,
            urls: [
                ...linkedList(linked(note?.entity_set)?.urls),
                ...linkedList(tweet.url_entities),
                ...linkedList(linked(legacy?.entities)?.urls)
            ],
            language: legacy?.lang,
            translatable: tweet.is_translatable,
            translation: translation?.translation,
            translationUrls: linkedList(linked(translation?.entities)?.urls),
            translatedLanguage: translation?.destination_language,
            videos: linkedList(tweet.media_entities2).filter(item => item.type === 'video')
                .map(item => linkedList(linked(item.video_info)?.variants)),
            card: { short: cardData?.url ?? card?.rest_id, destination: cardUrl?.string_value }
        };
    };

    /** 首次请求即处理时间线。关注操作完成后重新读取 Relay 中的关注状态。 */
    modules.observeXRequests = onRelationship => {
        const nativeFetch = window.fetch;
        window.fetch = function (input, options) {
            const result = Reflect.apply(nativeFetch, this, arguments);
            const request = input instanceof Request ? input : undefined;
            const url = request?.url ?? input;
            if (typeof url !== 'string' && !(url instanceof URL)) return result;
            let target;
            try {
                target = new URL(url, location.href);
            } catch {
                return result;
            }
            if (target.origin !== apiOrigin) return result;

            if (target.pathname.startsWith('/graphql/')) {
                const headers = new Headers(options?.headers ?? request?.headers);
                const authorization = headers.get('authorization');
                const csrf = headers.get('x-csrf-token');
                if (authorization && csrf) {
                    sessionHeaders = {
                        authorization,
                        'x-csrf-token': csrf,
                        'x-twitter-auth-type': headers.get('x-twitter-auth-type') ?? 'OAuth2Session',
                        'x-twitter-active-user': headers.get('x-twitter-active-user') ?? 'yes'
                    };
                }
                if (modules.isTimelineRequest(target.pathname)) return result.then(modules.filterTimelineResponse);
            }
            if (friendshipPath.test(target.pathname) && (options?.method ?? request?.method)?.toUpperCase() === 'POST') {
                void result.then(() => onRelationship(), () => onRelationship());
            }
            return result;
        };
    };

    /** 用户点击后向 X 请求帖子的 Grok 译文，合并 X 返回的文本分段。 */
    modules.translatePost = async (id, language) => {
        if (!sessionHeaders) throw new Error('X session unavailable');
        const response = await fetch(apiOrigin + '/2/grok/translation.json', {
            method: 'POST',
            credentials: 'include',
            redirect: 'error',
            signal: AbortSignal.timeout(25_000),
            headers: { ...sessionHeaders, 'content-type': 'application/json', 'x-twitter-client-language': language },
            body: JSON.stringify({ content_type: 'POST', id, dst_lang: language })
        });
        if (!response.ok) throw new Error('X translation request failed');
        let text = '';
        const urls = [];
        for (const line of (await response.text()).split('\n')) {
            if (!line.trim()) continue;
            const { result, error } = JSON.parse(line);
            if (error) throw new Error('X translation failed');
            if (result?.content_type !== 'POST') continue;
            if (typeof result.text === 'string') text += result.text;
            if (Array.isArray(result.entities?.urls)) urls.push(...result.entities.urls);
        }
        if (!text.trim()) throw new Error('X returned an empty translation');
        return modules.directLinks.expandCopyLinks(text, urls);
    };
})();
