/*
 * unrealcanvas-bridge.js: the panel side of the app's extension bridge. Copy it unchanged into the
 * extension and load it first, in <head>:
 *
 *   <script src="unrealcanvas-bridge.js"></script>
 *
 * Then, from your own script:
 *
 *   const grants = await unrealcanvas.ready;   // what this panel may call: [{ service, methods, events, ... }]
 *   const selection = await unrealcanvas.call('unrealcanvas.selection', 'get');
 *   const stop = await unrealcanvas.subscribe('unrealcanvas.selection', 'changed', (payload) => { ... });
 *   await unrealcanvas.call('unrealcanvas.canvas', 'setParams', { cardId, params: { prompt: 'a red fox' } });   // one undo step
 *   unrealcanvas.onCommand(({ command, data, context }) => { ... });   // a command of yours was chosen
 *   unrealcanvas.onTool('find', async (args, { context }) => { ... return answer; });   // a tool of yours that runs here
 *
 * A media tool's page (extension.json `mediaTools`) draws the picture with its controls, and renders its step:
 *
 *   unrealcanvas.media.onOpen(({ tool, image, params, version }) => { ... });   // image: a Blob; params: null for your defaults
 *   unrealcanvas.media.setParams({ exposure: 0.5 });                    // the user changed a control
 *   unrealcanvas.media.onRender(async ({ image, params, signal }) => pngBlob);   // the step at full size, same size
 *   const png = await unrealcanvas.media.preview({ exposure: 0.5 });    // a step its Python renders, on the picture
 *                                                                 // it was opened with: a Blob
 *
 * A viewer's or an overlay's page (extension.json `viewers`, `overlays`) reads what it shows through unrealcanvas.view:
 *
 *   const shown = await unrealcanvas.call('unrealcanvas.view', 'subject');   // { name, extension, cardId, ... }
 *   const { data } = await unrealcanvas.call('unrealcanvas.view', 'file');     // the file's bytes, an ArrayBuffer
 *   await unrealcanvas.subscribe('unrealcanvas.view', 'changed', (subject) => { ... });   // another result, version or file
 *   await unrealcanvas.subscribe('unrealcanvas.view', 'picture', (box) => { ... });       // an overlay: where the picture is
 *
 * The app's CSS custom properties are set on the page's root, so var(--color-text-primary), var(--color-bg-surface)
 * and the rest match it.
 *
 * Files and bytes cross as they are: a File from an <input type="file">, a Blob or an ArrayBuffer can go in
 * a call's args (unrealcanvas.call('unrealcanvas.library', 'import', { files: [{ name: file.name, data: file }] })), and
 * files come back as ArrayBuffers. A failed call rejects with { code, message }. A tool handler's return value (or what its promise resolves
 * to) is the tool's result, and what it throws fails the call with its message. Escape and shortcut keys the page does not handle go to
 * the app. Errors the page throws, rejections nobody handles, and console.error and console.warn are
 * reported to the app, where the agent building the extension can read them. When the app asks, it
 * draws the panel as a picture for that agent (see capture below).
 *
 * Older extensions load this file as merlin-bridge.js and call window.merlin and services named merlin.<service>
 * (merlin.selection and the rest). Those still work: window.merlin is the same object as window.unrealcanvas, and
 * each old service name is the same service as its unrealcanvas.<service> name.
 */
(function () {
  'use strict';
  // Loaded already, maybe as an older copy that set only window.merlin: one bridge per page, under both names, so a
  // second copy never adds a second listener.
  var loaded = window.unrealcanvas || window.merlin;
  if (loaded) {
    window.unrealcanvas = loaded;
    window.merlin = loaded;
    return;
  }

  var MAX_LOG_LENGTH = 500;
  var MAX_EARLY_LOGS = 20;
  var MAX_WAITING_COMMANDS = 20;
  var MAX_WAITING_TOOL_CALLS = 20;
  var MAX_TOOL_ERROR_LENGTH = 1000;
  var MAX_CAPTURE_EDGE = 1568;
  var MAX_PNG_LENGTH = 5000000;
  var MAX_WAITING_RENDERS = 4;

  var port = null;
  var nextId = 1;
  var pending = new Map();
  var eventHandlers = new Map();
  var commandHandlers = [];
  var waitingCommands = [];
  var toolHandlers = new Map();
  var waitingToolCalls = [];
  var runningToolCalls = new Map();
  var earlyLogs = [];
  var mediaOpenHandlers = [];
  var lastMediaOpen = null;
  var mediaRenderHandler = null;
  var waitingRenders = [];
  var runningRenders = new Map();
  var previews = new Map();
  var resolveReady;
  var ready = new Promise(function (resolve) { resolveReady = resolve; });

  function post(message, transfer) {
    if (port) port.postMessage(message, transfer || []);
  }

  function text(value) {
    if (value instanceof Error) return value.stack || value.name + ': ' + value.message;
    if (typeof value === 'string') return value;
    try { return JSON.stringify(value); } catch (e) { return String(value); }
  }

  /** Tells the app about a problem in the page; kept until the port arrives. */
  function report(level, message) {
    var entry = { t: 'ext-log', level: level, message: String(message).slice(0, MAX_LOG_LENGTH) };
    if (port) post(entry);
    else if (earlyLogs.length < MAX_EARLY_LOGS) earlyLogs.push(entry);
  }

  function request(message) {
    return ready.then(function () {
      return new Promise(function (resolve, reject) {
        var id = nextId++;
        pending.set(id, { resolve: resolve, reject: reject });
        message.id = id;
        post(message);
      });
    });
  }

  function call(service, method, args) {
    return request({ t: 'ext-call', service: service, method: method, args: args || {} });
  }

  function subscribe(service, event, onEvent) {
    return request({ t: 'ext-subscribe', service: service, event: event }).then(function (value) {
      eventHandlers.set(value.subId, onEvent);
      return function unsubscribe() {
        if (!eventHandlers.delete(value.subId)) return;
        post({ t: 'ext-unsubscribe', subId: value.subId });
      };
    });
  }

  function deliverCommand(message) {
    var chosen = { command: message.command, data: message.data, context: message.context };
    commandHandlers.forEach(function (handler) {
      try { handler(chosen); } catch (error) { report('error', 'onCommand handler: ' + text(error)); }
    });
  }

  /** `handler` gets every command of this extension chosen for this panel, and any that came before it. */
  function onCommand(handler) {
    commandHandlers.push(handler);
    var waiting = waitingCommands;
    waitingCommands = [];
    waiting.forEach(deliverCommand);
  }

  function toolResult(id, ok, valueOrError) {
    var message = ok ? { t: 'ext-tool-result', id: id, ok: true, value: valueOrError === undefined ? null : valueOrError }
      : { t: 'ext-tool-result', id: id, ok: false, error: String(valueOrError).slice(0, MAX_TOOL_ERROR_LENGTH) };
    try {
      post(message);
    } catch (error) {
      // An answer the port cannot carry (a function, an element): the call fails rather than never answering.
      post({ t: 'ext-tool-result', id: id, ok: false, error: 'the answer could not be sent: ' + text(error).slice(0, 200) });
    }
  }

  /** Runs one tool call with its handler, or keeps it until the page names one. */
  function answerTool(message) {
    var handler = toolHandlers.get(message.tool);
    if (!handler) {
      if (waitingToolCalls.push(message) > MAX_WAITING_TOOL_CALLS) {
        toolResult(waitingToolCalls.shift().id, false, 'the panel had more calls waiting than it keeps, before it named a handler');
      }
      return;
    }
    var aborter = new AbortController();
    runningToolCalls.set(message.id, aborter);
    var call = { tool: message.tool, args: message.args || {}, context: message.context, signal: aborter.signal };
    var settle = function (ok, value) {
      // A call the app gave up on gets no answer: the agent was already told it failed.
      if (runningToolCalls.get(message.id) !== aborter) return;
      runningToolCalls.delete(message.id);
      toolResult(message.id, ok, value);
    };
    Promise.resolve().then(function () { return handler(call.args, call); }).then(function (value) {
      settle(true, value);
    }, function (error) {
      settle(false, error && error.message ? error.message : text(error));
    });
  }

  /** The app gave up on a call (it timed out): a waiting one never runs, a running one's signal aborts. */
  function cancelTool(id) {
    waitingToolCalls = waitingToolCalls.filter(function (m) { return m.id !== id; });
    var aborter = runningToolCalls.get(id);
    if (!aborter) return;
    runningToolCalls.delete(id);
    aborter.abort();
  }

  /**
   * `handler(args, call)` answers calls to the tool `id` (its id in extension.json) from agents and commands, and
   * any that came before it: `call` is `{ tool, args, context, signal }`, `context` set for a command's call,
   * `signal` aborted when the app gives up on the call. Its return value, or what its promise resolves to, must be
   * JSON. Returns a function that removes it. Calls come while the panel is closed too, to the page running
   * hidden, where requestAnimationFrame does not run: answer without waiting for a frame.
   */
  function onTool(id, handler) {
    toolHandlers.set(id, handler);
    var waiting = waitingToolCalls.filter(function (m) { return m.tool === id; });
    waitingToolCalls = waitingToolCalls.filter(function (m) { return m.tool !== id; });
    waiting.forEach(answerTool);
    return function removeTool() {
      if (toolHandlers.get(id) === handler) toolHandlers.delete(id);
    };
  }

  // A media tool's page. The app hands it the picture before the tool's step while its edit mode is open, and
  // asks it to render the step at full size when the step is applied (or rendered again, as after a crop).

  function mediaOpenOf(message) {
    return { tool: message.tool, image: new Blob([message.image], { type: message.type }), params: message.params || null, version: message.version };
  }

  function deliverMediaOpen(handler, open) {
    try { handler(open); } catch (error) { report('error', 'unrealcanvas.media.onOpen handler: ' + text(error)); }
  }

  /** `handler({ tool, image, params, version })` gets the picture before the step (a Blob), the params to start
   *  from (null for your defaults) and the tool version that made them: translate an older version's params before
   *  showing them, since what you set is recorded as your current version. Again when the user resets the step. The
   *  newest open that came before it is delivered too. */
  function onMediaOpen(handler) {
    mediaOpenHandlers.push(handler);
    if (lastMediaOpen) deliverMediaOpen(handler, lastMediaOpen);
  }

  /** Tells the app the step's params after the user changed a control: a JSON object, at most 64 KB. */
  function setMediaParams(params) {
    if (!lastMediaOpen) return;
    post({ t: 'ext-media-params', tool: lastMediaOpen.tool, params: params });
  }

  function renderResult(id, ok, imageOrError) {
    if (!ok) {
      post({ t: 'ext-media-render-result', id: id, ok: false, error: String(imageOrError).slice(0, MAX_TOOL_ERROR_LENGTH) });
      return;
    }
    post({ t: 'ext-media-render-result', id: id, ok: true, image: imageOrError }, [imageOrError]);
  }

  /** The PNG a render handler returned, as an ArrayBuffer to transfer. */
  function pngBuffer(value) {
    if (value instanceof Blob) return value.arrayBuffer();
    if (value instanceof ArrayBuffer) return Promise.resolve(value);
    if (ArrayBuffer.isView(value)) return Promise.resolve(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
    return Promise.reject(new Error('a render handler must return the PNG as a Blob or an ArrayBuffer'));
  }

  function renderMedia(message) {
    if (!mediaRenderHandler) {
      if (waitingRenders.push(message) > MAX_WAITING_RENDERS) {
        renderResult(waitingRenders.shift().id, false, 'the page had more renders waiting than it keeps, before it named a handler');
      }
      return;
    }
    var aborter = new AbortController();
    runningRenders.set(message.id, aborter);
    var job = {
      tool: message.tool,
      image: new Blob([message.image], { type: message.type }),
      params: message.params || {},
      version: message.version,
      signal: aborter.signal,
    };
    var settle = function (ok, value) {
      if (runningRenders.get(message.id) !== aborter) return;
      runningRenders.delete(message.id);
      renderResult(message.id, ok, value);
    };
    var handler = mediaRenderHandler;
    Promise.resolve().then(function () { return handler(job); }).then(pngBuffer).then(function (buffer) {
      settle(true, buffer);
    }, function (error) {
      settle(false, error && error.message ? error.message : text(error));
    });
  }

  function cancelRender(id) {
    waitingRenders = waitingRenders.filter(function (m) { return m.id !== id; });
    var aborter = runningRenders.get(id);
    if (!aborter) return;
    runningRenders.delete(id);
    aborter.abort();
  }

  /** `handler({ tool, image, params, version, signal })` renders the step at full size: `image` is the picture
   *  before it (a Blob), `version` the tool version that made the params. Return a PNG (a Blob or an ArrayBuffer)
   *  the same size as `image`. Renders that came before it are run too. */
  function onMediaRender(handler) {
    mediaRenderHandler = handler;
    var waiting = waitingRenders;
    waitingRenders = [];
    waiting.forEach(renderMedia);
  }

  /** The step rendered with `params` by the tool's own renderer (its Python), on the picture the page was opened
   *  with: resolves with the PNG as a Blob. Rejects with { code, message }: `Cancelled` when it was dropped
   *  before it ran, its message saying why (a newer preview replaced it, since only the newest waiting one runs;
   *  an apply started; the tool closed), `Unavailable` before the page was opened. */
  function previewMedia(params) {
    if (!lastMediaOpen) return Promise.reject({ code: 'Unavailable', message: 'the tool has not been opened on a picture yet' });
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      previews.set(id, { resolve: resolve, reject: reject });
      post({ t: 'ext-media-preview', id: id, params: params });
    });
  }

  function settlePreview(m) {
    var waiter = previews.get(m.id);
    previews.delete(m.id);
    if (!waiter) return;
    if (m.ok) waiter.resolve(new Blob([m.image], { type: 'image/png' }));
    else waiter.reject({ code: m.cancelled ? 'Cancelled' : 'HandlerFault', message: String(m.error) });
  }

  // The app cannot draw a frame from another origin, so for its agent the page draws itself: a copy
  // of the document with its live state (form values, canvases, video frames) and the package's own
  // stylesheets, images and fonts inlined, rendered through an SVG foreignObject. Best effort: shadow
  // DOM, frames inside the panel and a canvas that drew an image without crossOrigin are left out, and
  // each is noted.

  var inlined = new Map();

  /** A file of the package as a data: URL, or null. The package's files are served to any origin. */
  function dataUrlOf(url) {
    if (/^data:/.test(url)) return Promise.resolve(url);
    if (!inlined.has(url)) {
      inlined.set(url, fetch(url).then(function (res) { return res.ok ? res.blob() : null; }).then(function (blob) {
        if (!blob) return null;
        return new Promise(function (resolve) {
          var reader = new FileReader();
          reader.onload = function () { resolve(reader.result); };
          reader.onerror = function () { resolve(null); };
          reader.readAsDataURL(blob);
        });
      }).catch(function () { return null; }));
    }
    return inlined.get(url);
  }

  var CSS_URL = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;

  /** `css` with each file its url(...)s name, resolved against `base`, inlined; one it cannot read is noted. */
  function inlineCss(css, base, notes) {
    var urls = [];
    css.replace(CSS_URL, function (match, quote, url) { urls.push(url); return match; });
    if (/@import/i.test(css)) note(notes, 'a stylesheet brought in with @import may be drawn without its styles');
    var absolute = function (url) { try { return new URL(url, base).href; } catch (e) { return url; } };
    return Promise.all(urls.map(function (url) {
      // url(#id) names something in the page (an SVG gradient, filter or clip), which the copy keeps.
      return url.charAt(0) === '#' ? null : dataUrlOf(absolute(url));
    })).then(function (datas) {
      var i = 0;
      return css.replace(CSS_URL, function (match, quote, url) {
        var data = datas[i++];
        if (!data && url.charAt(0) !== '#') note(notes, 'a file named in CSS (' + fileName(absolute(url)) + ') could not be read');
        return data ? 'url("' + data + '")' : match;
      });
    });
  }

  function note(notes, text) {
    if (notes.indexOf(text) < 0) notes.push(text);
  }

  /** A file's URL as the package names it (`panel/icon.png`), for a note; others cut to their end. */
  function fileName(url) {
    var root = /^.*?\/ext\/[^/]+\/[^/]+\//.exec(location.href);
    var base = root ? root[0] : location.href.replace(/[^/]*$/, '');
    var name = url.indexOf(base) === 0 ? url.slice(base.length) : url;
    return name.length > 60 ? '...' + name.slice(-57) : name;
  }

  /** The rules a sheet holds now, rules added from script included; null when they cannot be read. */
  function rulesOf(sheet) {
    try { return Array.prototype.map.call(sheet.cssRules, function (rule) { return rule.cssText; }).join('\n'); } catch (e) { return null; }
  }

  /** A loaded <img> drawn to a data: URL: for sources the page cannot fetch, such as a blob: URL it made. */
  function drawnImage(el) {
    if (!el.complete || !el.naturalWidth) return null;
    try {
      var canvas = document.createElement('canvas');
      canvas.width = el.naturalWidth;
      canvas.height = el.naturalHeight;
      canvas.getContext('2d').drawImage(el, 0, 0);
      return canvas.toDataURL('image/png');
    } catch (e) {
      return null;
    }
  }

  /** An <img> of `dataUrl` laid out as `el` is: rules written for a <canvas> or <video> do not match it. */
  function imageLike(dataUrl, el) {
    var img = document.createElement('img');
    img.src = dataUrl;
    if (el.id) img.id = el.id;
    var style = getComputedStyle(el);
    for (var i = 0; i < style.length; i++) img.style.setProperty(style[i], style.getPropertyValue(style[i]));
    return img;
  }

  /** A copy of the document as it is now, and the work left to inline what it loads. */
  function snapshot(notes) {
    var copy = document.documentElement.cloneNode(true);
    var live = document.documentElement.querySelectorAll('*');
    var copies = copy.querySelectorAll('*');
    var work = [];
    var drop = [];
    for (var i = 0; i < live.length; i++) {
      var el = live[i];
      var to = copies[i];
      var tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'NOSCRIPT') { drop.push(to); continue; }
      if (el.shadowRoot) note(notes, 'a <' + tag.toLowerCase() + '> draws its content in a shadow root, which is left out');
      if (el.scrollTop || el.scrollLeft) note(notes, 'a scrolled <' + tag.toLowerCase() + '> is drawn from its start');
      if (tag === 'INPUT') {
        if (el.type === 'checkbox' || el.type === 'radio') to.toggleAttribute('checked', el.checked);
        else if (el.type !== 'file' && el.type !== 'password') to.setAttribute('value', el.value);
      } else if (tag === 'TEXTAREA') {
        to.textContent = el.value;
      } else if (tag === 'OPTION') {
        to.toggleAttribute('selected', el.selected);
      } else if (tag === 'VIDEO' && el.readyState < 2) {
        // No frame decoded yet: the page shows the poster, if it has one.
        if (el.poster) {
          work.push(dataUrlOf(el.poster).then(function (el, to, data) {
            if (data) to.replaceWith(imageLike(data, el));
            else note(notes, 'a <video> poster (' + fileName(el.poster) + ') could not be read');
          }.bind(null, el, to)));
        } else {
          note(notes, 'a <video> had no frame to draw yet');
        }
      } else if (tag === 'CANVAS' || tag === 'VIDEO') {
        try {
          var source = el;
          if (tag === 'VIDEO') {
            source = document.createElement('canvas');
            source.width = el.videoWidth;
            source.height = el.videoHeight;
            source.getContext('2d').drawImage(el, 0, 0);
          }
          to.replaceWith(imageLike(source.toDataURL('image/png'), el));
        } catch (e) {
          note(notes, tag === 'VIDEO'
            ? 'a <video> could not be read: give it crossorigin="anonymous"'
            : 'a <canvas> could not be read: draw images on it with crossOrigin = "anonymous"');
        }
      } else if (tag === 'IMG' && (el.currentSrc || el.src)) {
        to.removeAttribute('srcset');
        // In a <picture>, a <source> would win over the inlined src and name a file the picture cannot load.
        if (to.parentElement && to.parentElement.tagName === 'PICTURE') {
          Array.prototype.forEach.call(to.parentElement.querySelectorAll('source'), function (source) { drop.push(source); });
        }
        work.push(dataUrlOf(el.currentSrc || el.src).then(function (el, to, data) {
          data = data || drawnImage(el);
          if (data) to.setAttribute('src', data);
          else note(notes, 'an <img> (' + fileName(el.currentSrc || el.src) + ') could not be read');
        }.bind(null, el, to)));
      } else if (tag === 'LINK' && /(^|\s)stylesheet(\s|$)/i.test(el.rel)) {
        // What the page applies: not a switched-off or alternate sheet, and a sheet's media still applies.
        if (el.disabled || /alternate/i.test(el.rel) || !el.href) { drop.push(to); continue; }
        work.push(fetch(el.href).then(function (res) { return res.ok ? res.text() : null; }).catch(function () { return null; })
          .then(function (href, css) {
            if (css === null) note(notes, 'a stylesheet (' + fileName(href) + ') could not be read');
            return inlineCss(css || '', href, notes);
          }.bind(null, el.href))
          .then(function (to, media, css) {
            var style = document.createElement('style');
            if (media) style.setAttribute('media', media);
            style.textContent = css;
            to.replaceWith(style);
          }.bind(null, to, el.media)));
      } else if (tag === 'STYLE') {
        var rules = el.sheet ? rulesOf(el.sheet) : null;
        work.push(inlineCss(rules === null ? el.textContent : rules, location.href, notes).then(function (to, css) { to.textContent = css; }.bind(null, to)));
      } else if (tag === 'IFRAME') {
        note(notes, 'a frame inside the panel is left out');
      }
      if (el.hasAttribute('style') && /url\(/.test(el.getAttribute('style'))) {
        work.push(inlineCss(el.getAttribute('style'), location.href, notes).then(function (to, css) { to.setAttribute('style', css); }.bind(null, to)));
      }
      if ((window.scrollX || window.scrollY) && /^(fixed|sticky)$/.test(getComputedStyle(el).position)) {
        note(notes, 'the page is scrolled: its fixed and sticky parts are drawn where they sit unscrolled');
      }
    }
    drop.forEach(function (to) { to.remove(); });
    // Sheets a page constructed and adopted live in no element.
    (document.adoptedStyleSheets || []).forEach(function (sheet) {
      var css = rulesOf(sheet);
      if (css === null) return;
      var style = document.createElement('style');
      (copy.querySelector('head') || copy).appendChild(style);
      work.push(inlineCss(css, location.href, notes).then(function (css) { style.textContent = css; }));
    });
    return { copy: copy, work: work };
  }

  /** The background a browser paints the whole window with: the root's, else the body's. */
  function windowBackground() {
    var root = getComputedStyle(document.documentElement);
    var paints = function (style) { return style.backgroundImage !== 'none' || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor); };
    if (paints(root) || !document.body) return root;
    var body = getComputedStyle(document.body);
    return paints(body) ? body : null;
  }

  /** The panel drawn to a PNG (a JPEG when large) data: URL, at most `maxEdge` pixels on its long side. */
  function capture(maxEdge) {
    var notes = [];
    // The page's layout size: the window without its scrollbars, as the page itself is laid out.
    var w = document.documentElement.clientWidth;
    var h = document.documentElement.clientHeight;
    if (!w || !h) return Promise.reject(new Error('the panel is not showing'));
    // After the page has loaded (a panel opened just now), and in an animation frame after the page's
    // own, so a WebGL canvas still holds what it drew. A hidden window runs no animation frames.
    var loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise(function (resolve) {
      window.addEventListener('load', resolve, { once: true });
    });
    return loaded.then(function () {
      return new Promise(function (resolve, reject) {
        var take = function () {
          try { resolve(snapshot(notes)); } catch (e) { reject(e); }
        };
        if (!document.hidden) return requestAnimationFrame(take);
        note(notes, 'the window was hidden, so a WebGL canvas may be blank');
        setTimeout(take, 0);
      });
    }).then(function (snap) {
      return Promise.all(snap.work).then(function () { return snap.copy; });
    }).then(function (copy) {
      var x = window.scrollX;
      var y = window.scrollY;
      // A scrolled page is drawn whole and cut to the part showing; otherwise at the window's size.
      var height = y ? Math.max(h, document.documentElement.scrollHeight) : h;
      var background = windowBackground();
      if (background) {
        copy.style.backgroundColor = background.backgroundColor;
        // A url() here would name a file the picture cannot load; the copy's own stylesheets carry it inlined.
        if (!/url\(/.test(background.backgroundImage)) copy.style.backgroundImage = background.backgroundImage;
      }
      copy.style.minHeight = height + 'px';
      // Scrolled sideways, the copy is drawn wider than the window: keep it laid out at the window's width.
      if (x) {
        copy.style.boxSizing = 'border-box';
        copy.style.width = w + 'px';
      }
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (w + x) + '" height="' + height + '">' +
        '<foreignObject width="100%" height="100%">' + new XMLSerializer().serializeToString(copy) + '</foreignObject></svg>';
      var img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      return img.decode().then(function () {
        var scale = Math.min(window.devicePixelRatio || 1, (maxEdge || MAX_CAPTURE_EDGE) / Math.max(w, h));
        var out = document.createElement('canvas');
        out.width = Math.max(1, Math.round(w * scale));
        out.height = Math.max(1, Math.round(h * scale));
        out.getContext('2d').drawImage(img, x, y, w, h, 0, 0, out.width, out.height);
        var image = out.toDataURL('image/png');
        if (image.length > MAX_PNG_LENGTH) image = out.toDataURL('image/jpeg', 0.85);
        return { image: image, width: out.width, height: out.height, notes: notes };
      });
    });
  }

  /** The app's CSS custom properties (`--color-text-primary`, `--color-bg-surface` and the rest) on this page's root,
   *  so `var(--color-text-primary)` matches the app: as the first rules of the page, so the page's own `:root` rules win. Its color scheme is left
   *  alone: a page whose scheme differed from the app's would be painted on an opaque backdrop, which an overlay
   *  must not be. */
  function applyTheme(vars) {
    if (!vars || typeof vars !== 'object') return;
    var decls = Object.keys(vars).filter(function (name) {
      return /^--[\w-]+$/.test(name) && typeof vars[name] === 'string' && !/[;{}<]/.test(vars[name]);
    }).map(function (name) { return name + ':' + vars[name]; });
    // The element keeps its first id: panels written against it may select it, and nobody sees it.
    var style = document.getElementById('merlin-theme') || document.createElement('style');
    style.id = 'merlin-theme';
    style.textContent = ':root{' + decls.join(';') + '}';
    var head = document.head || document.documentElement;
    if (!style.parentNode) head.insertBefore(style, head.firstChild);
  }

  window.addEventListener('message', function (event) {
    if (port || event.source !== window.parent || !event.ports || !event.ports[0]) return;
    port = event.ports[0];
    port.onmessage = function (portEvent) {
      var m = portEvent.data || {};
      if (m.t === 'ext-grants') {
        resolveReady(m.grants);
      } else if (m.t === 'ext-theme') {
        applyTheme(m.vars);
      } else if (m.t === 'ext-call-result') {
        var waiter = pending.get(m.id);
        pending.delete(m.id);
        if (waiter) {
          if (m.ok) waiter.resolve(m.value);
          else waiter.reject(m.error);
        }
      } else if (m.t === 'ext-event') {
        var handler = eventHandlers.get(m.subId);
        if (handler) handler(m.payload);
      } else if (m.t === 'ext-message') {
        if (commandHandlers.length) deliverCommand(m);
        else if (waitingCommands.push(m) > MAX_WAITING_COMMANDS) waitingCommands.shift();
      } else if (m.t === 'ext-tool') {
        answerTool(m);
      } else if (m.t === 'ext-tool-cancel') {
        cancelTool(m.id);
      } else if (m.t === 'ext-media-open') {
        lastMediaOpen = mediaOpenOf(m);
        mediaOpenHandlers.forEach(function (handler) { deliverMediaOpen(handler, lastMediaOpen); });
      } else if (m.t === 'ext-media-render') {
        renderMedia(m);
      } else if (m.t === 'ext-media-cancel') {
        cancelRender(m.id);
      } else if (m.t === 'ext-media-preview-result') {
        settlePreview(m);
      } else if (m.t === 'ext-capture') {
        capture(m.maxEdge).then(function (shot) {
          post({ t: 'ext-capture-result', id: m.id, ok: true, image: shot.image, width: shot.width, height: shot.height, notes: shot.notes });
        }, function (error) {
          var reason = error && error.message ? String(error.message) : text(error);
          post({ t: 'ext-capture-result', id: m.id, ok: false, error: reason.slice(0, MAX_LOG_LENGTH) });
        });
      }
    };
    port.start();
    earlyLogs.forEach(post);
    earlyLogs = [];
  });

  // Keys typed in the panel never reach the app: hand it Escape and shortcuts the page left alone.
  // Decided after the event's dispatch, since the page's own window listeners run after this one.
  window.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' && !event.ctrlKey && !event.metaKey) return;
    setTimeout(function () {
      if (event.defaultPrevented) return;
      post({ t: 'ext-key', key: event.key, code: event.code, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey });
    }, 0);
  });

  window.addEventListener('error', function (event) {
    var where = event.filename ? ' (' + event.filename.split('/').pop() + ':' + event.lineno + ')' : '';
    report('error', (event.error ? text(event.error) : event.message) + where);
  });
  window.addEventListener('unhandledrejection', function (event) {
    report('error', 'Unhandled rejection: ' + text(event.reason));
  });
  ['error', 'warn'].forEach(function (level) {
    var original = console[level];
    console[level] = function () {
      report(level, Array.prototype.map.call(arguments, text).join(' '));
      return original.apply(console, arguments);
    };
  });

  window.unrealcanvas = {
    ready: ready,
    call: call,
    subscribe: subscribe,
    onCommand: onCommand,
    onTool: onTool,
    media: { onOpen: onMediaOpen, setParams: setMediaParams, onRender: onMediaRender, preview: previewMedia },
  };
  // The old name, for panels written against it.
  window.merlin = window.unrealcanvas;

  // Before the load event, as the app expects: this script runs while the page parses.
  window.parent.postMessage({ t: 'ext-hello', path: location.pathname }, '*');
})();
