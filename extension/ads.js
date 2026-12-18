(() => {
    'use strict';

    // 旧版网页从同源 GraphQL 加载帖子，在 X 读取首屏数据之前安装。
    const timeline = /\/(?:Home(?:Latest)?Timeline|SearchTimeline|TweetDetail|ConversationTimelineV2|UserTweets(?:AndReplies)?|ListLatestTweetsTimeline|ExploreSidebar|ExploreTimeline|CommunityTweetsTimeline)(?:Query)?$/;
    const measurement = /^\/\d+\/measurement\/dcm_local_id$/;

    /** 只处理读时间线的 GraphQL 和广告测量，保留其他请求的原始参数。 */
    function targetUrl(input) {
        let url;
        try {
            url = new URL(input, location.href);
        } catch {
            return;
        }
        if (url.origin === 'https://ads-api.x.com' && measurement.test(url.pathname)) return url;
        if (!timeline.test(url.pathname)) return;
        if (url.origin === 'https://x.com' && url.pathname.startsWith('/i/api/graphql/')) return url;
    }

    /** 只关闭接口已有的推广开关，原样保留帖子、搜索词、分页游标等其他参数。 */
    function disablePromotion(json) {
        return json.replace(/("includePromotedContent"\s*:\s*)true/, '$1false');
    }

    function timelineUrl(url) {
        const variables = url.searchParams.get('variables');
        if (!variables) return;
        const clean = disablePromotion(variables);
        if (variables === clean) return;
        url.searchParams.set('variables', clean);
        return url.href;
    }

    /** 推广归属于这次展示。同一帖子被正常引用或直接打开时仍可阅读。 */
    function promoted(entry) {
        const item = (entry.content ?? entry.item)?.itemContent;
        return entry.entryId?.startsWith('promoted-') || Boolean(item?.promotedMetadata);
    }

    /** 回复可能和广告在同一模块里，只有移除广告后变空的模块才一起去掉。 */
    function keepEntry(entry) {
        if (promoted(entry)) return false;
        const items = entry.content?.items;
        if (!Array.isArray(items) || !items.length) return true;
        entry.content.items = items.filter(item => !promoted(item));
        return entry.content.items.length > 0;
    }

    /** X 仍会混发广告。仅在时间线指令内移除推广条目，不遍历帖子正文和媒体。 */
    function filterTimeline(node) {
        if (!node || typeof node !== 'object') return;
        if (!Array.isArray(node.instructions)) {
            for (const value of Object.values(node)) filterTimeline(value);
            return;
        }
        node.instructions = node.instructions.filter(instruction => {
            if (instruction.entry && !keepEntry(instruction.entry)) return false;
            if (Array.isArray(instruction.entries)) instruction.entries = instruction.entries.filter(keepEntry);
            if (Array.isArray(instruction.moduleItems)) instruction.moduleItems = instruction.moduleItems.filter(keepEntry);
            return true;
        });
    }

    function cleanText(text) {
        if (!/"promotedMetadata"\s*:|"entryId"\s*:\s*"promoted-/.test(text)) return text;
        try {
            const payload = JSON.parse(text);
            filterTimeline(payload.data);
            return JSON.stringify(payload);
        } catch {
            return text;
        }
    }

    const requests = new WeakMap();
    const nativeOpen = XMLHttpRequest.prototype.open;
    const nativeSend = XMLHttpRequest.prototype.send;

    /** 在页面的普通事件监听器之前处理完整响应，保留浏览器原生加载过程。 */
    function filterResponse() {
        if (this.readyState !== 4 || this.status !== 200 || requests.get(this) !== 'timeline') return;
        if (this.responseType === 'json') {
            filterTimeline(this.response?.data);
            return;
        }
        if (this.responseType && this.responseType !== 'text') return;
        const text = this.responseText;
        const value = cleanText(text);
        if (value === text) return;
        const property = { configurable: true, value };
        Object.defineProperties(this, { response: property, responseText: property });
        requests.set(this, 'filtered');
    }

    XMLHttpRequest.prototype.open = function (method, url) {
        if (requests.get(this) === 'filtered') {
            delete this.response;
            delete this.responseText;
        }
        requests.delete(this);
        const target = targetUrl(url);
        if (target?.hostname === 'ads-api.x.com') {
            requests.set(this, 'measurement');
        } else if (target) {
            requests.set(this, 'timeline');
            arguments[1] = timelineUrl(target) ?? url;
            this.addEventListener('readystatechange', filterResponse, true);
        }
        return Reflect.apply(nativeOpen, this, arguments);
    };

    XMLHttpRequest.prototype.send = function (body) {
        const kind = requests.get(this);
        if (kind === 'measurement') {
            // 原生 send 之前取消，通知调用方结束等待。
            this.abort();
            this.dispatchEvent(new ProgressEvent('abort'));
            this.dispatchEvent(new ProgressEvent('loadend'));
            return;
        }
        if (kind === 'timeline' && typeof body === 'string') arguments[0] = disablePromotion(body);
        return Reflect.apply(nativeSend, this, arguments);
    };

    const nativeFetch = window.fetch;
    window.fetch = function (input, options) {
        const request = input instanceof Request ? input : null;
        const target = targetUrl(request?.url ?? input);
        if (!target) return Reflect.apply(nativeFetch, this, arguments);
        if (target.hostname === 'ads-api.x.com') return Promise.resolve(new Response(null, { status: 204 }));

        const url = timelineUrl(target);
        if (url) input = request ? new Request(url, request) : url;
        if (typeof options?.body === 'string') options = { ...options, body: disablePromotion(options.body) };
        return nativeFetch.call(this, input, options).then(async response => {
            if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return response;
            const text = await response.clone().text();
            const clean = cleanText(text);
            if (clean === text) return response;
            const filtered = new Response(clean, response);
            Object.defineProperty(filtered, 'url', { value: response.url });
            return filtered;
        });
    };
})();
