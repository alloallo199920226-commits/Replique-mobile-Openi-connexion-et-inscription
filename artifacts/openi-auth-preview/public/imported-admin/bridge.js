/* Open-Ear bridge: scoped to this document only. Maps /api/admin/* to /api/archive-admin/*
   and tags JSON mutations. Body, credentials and signal are passed through untouched. */
(function () {
  var nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      var isReq = typeof Request !== 'undefined' && input instanceof Request;
      var raw = isReq ? input.url : String(input);
      var u = new URL(raw, location.href);
      var cm = u.origin === location.origin && /^\/api\/cameroon-admin(\/|$)/.test(u.pathname);
      if (cm) {
        u.pathname = u.pathname.replace(/^\/api\/cameroon-admin/, '/api/admin');
        if (/^\/api\/admin\/(transaction-history|deposits\/|withdrawals\/)/.test(u.pathname)) u.searchParams.set('country', '+237');
        raw = u.pathname + u.search; 
      }
      if (u.origin === location.origin && /^\/api\/admin(\/|$)/.test(u.pathname)) {
        u.pathname = u.pathname.replace(/^\/api\/admin/, '/api/archive-admin');
        var target = u.pathname + u.search + u.hash;
        var method = String((init && init.method) || (isReq ? input.method : 'GET')).toUpperCase();
        if (method !== 'GET' && method !== 'HEAD') {
          var src = (init && init.headers) || (isReq ? input.headers : undefined);
          var h = new Headers(src || {});
          h.set('X-Openi-Request', '1');
          init = Object.assign({}, init, { headers: h });
        }
        input = isReq ? new Request(target, input) : target;
      }
    } catch (e) {}
    return nativeFetch(input, init);
  };
})();
