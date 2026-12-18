/* The gh-pages release is a self-contained bundle without editable component
 * sources. This small, removable adapter adds progressive PNG fallback without
 * rewriting that bundle or changing any supported WebGL rendering settings.
 * It must run before the deferred inline module in index.html. */
(() => {
  'use strict';
  const assetBase = new URL('.', document.currentScript.src);
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const records = new WeakMap();
  const blockedEvents = ['pointerover', 'pointerenter', 'pointermove', 'pointerout', 'pointerleave',
    'pointerdown', 'pointerup', 'pointercancel', 'focusin'];

  function sync(record) {
    const { host, context } = record;
    if (record.failed && record.restoring && host.dataset.renderer === 'webgl' && !context?.isContextLost()) {
      record.failed = false;
      record.restoring = false;
      delete host.dataset.pngFallback;
      delete host.dataset.webglFailure;
      record.picture?.remove();
      record.picture = null;
      record.notice?.remove();
      record.notice = null;
      if (record.tabIndex === null) host.removeAttribute('tabindex');
      else host.setAttribute('tabindex', record.tabIndex);
    }
    if (!record.failed) return;
    // The picture is decorative; the original image retains its descriptive alt.
    // Do not intercept touch defaults: vertical scrolling must remain native.
    if (host.getAttribute('tabindex') !== '-1') host.setAttribute('tabindex', '-1');
  }

  function showFallback(record, reason) {
    const { host } = record;
    record.failed = true;
    record.restoring = false;
    host.dataset.webglFailure = reason;
    if (!record.picture) {
      host.dataset.pngFallback = 'loading';
      const picture = document.createElement('picture');
      picture.className = 'hero-glass-png';
      picture.setAttribute('aria-hidden', 'true');
      const mobile = document.createElement('source');
      mobile.media = '(max-width: 900px)';
      mobile.srcset = new URL('hero-glass-mobile.png', assetBase).href;
      const image = new Image();
      image.alt = '';
      image.draggable = false;
      image.decoding = 'async';
      image.onload = () => {
        if (record.failed && image.naturalWidth) host.dataset.pngFallback = 'ready';
      };
      image.onerror = () => {
        if (!record.failed) return;
        // Leave the original photo visible if the local PNG cannot be fetched.
        // No retry loop and no broken-image icon over the hero.
        host.dataset.pngFallback = 'error';
        const notice = document.createElement('span');
        notice.className = 'hero-glass-notice';
        notice.setAttribute('role', 'status');
        notice.textContent = '3D 효과를 불러오지 못해 원본 이미지로 표시하고 있습니다.';
        record.notice?.remove();
        record.notice = notice;
        host.append(notice);
      };
      picture.append(mobile, image);
      record.picture = picture;
      host.append(picture);
      image.src = new URL('hero-glass-desktop.png', assetBase).href;
    }
    sync(record);
  }

  function track(canvas) {
    let record = records.get(canvas);
    if (record) return record;
    const host = canvas.closest('.fractal-glass');
    if (!host) return null;
    record = { host, context: null, picture: null, notice: null, failed: false,
      restoring: false, wrapped: false, tabIndex: host.getAttribute('tabindex') };
    records.set(canvas, record);
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      showFallback(record, host.dataset.webglFailure || 'context-lost');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      record.restoring = true;
      sync(record);
    });
    for (const name of blockedEvents) host.addEventListener(name, event => {
      if (record.failed && !event.target.closest?.('.fractal-glass-content')) event.stopPropagation();
    }, true);
    new MutationObserver(() => sync(record)).observe(host, {
      attributes: true, attributeFilter: ['data-renderer', 'tabindex'],
    });
    return record;
  }

  function monitor(context, record) {
    if (record.wrapped) return;
    record.wrapped = true;
    function fail(reason) {
      showFallback(record, reason);
      // Stop the original renderer's frame loop through its own loss handler.
      // Restoration is browser-driven; the adapter never retries a failing GPU.
      try { context.getExtension('WEBGL_lose_context')?.loseContext(); }
      catch { /* Some restricted browsers deny even the recovery extension. */ }
    }
    for (const [name, status, reason] of [
      ['getShaderParameter', context.COMPILE_STATUS, 'shader-compilation'],
      ['getProgramParameter', context.LINK_STATUS, 'program-link'],
    ]) {
      const original = context[name];
      context[name] = function (...args) {
        const value = original.apply(this, args);
        if (args[1] === status && value === false) fail(reason);
        return value;
      };
    }
    for (const name of ['createShader', 'createProgram', 'createBuffer', 'createTexture', 'createFramebuffer']) {
      const original = context[name];
      context[name] = function (...args) {
        const value = original.apply(this, args);
        if (!value && !context.isContextLost()) fail('gpu-allocation');
        return value;
      };
    }
    const textureTypes = new WeakMap();
    const upload = context.texImage2D;
    context.texImage2D = function (...args) {
      try {
        const result = upload.apply(this, args);
        const texture = this.getParameter(this.TEXTURE_BINDING_2D);
        if (texture) textureTypes.set(texture, args.length === 6 ? args[4] : args[7]);
        return result;
      } catch (error) {
        fail('texture-upload');
        throw error; // The original renderer already handles upload failures.
      }
    };
    const framebufferStatus = context.checkFramebufferStatus;
    context.checkFramebufferStatus = function (...args) {
      const value = framebufferStatus.apply(this, args);
      if (value !== this.FRAMEBUFFER_COMPLETE && !this.isContextLost()) {
        const texture = this.getFramebufferAttachmentParameter(this.FRAMEBUFFER, this.COLOR_ATTACHMENT0,
          this.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);
        // The original renderer deliberately falls back from its optional float
        // cache to its direct shader. Do not disable that working WebGL path.
        if (!texture || textureTypes.get(texture) !== this.FLOAT) fail('framebuffer-unavailable');
      }
      return value;
    };
    const getError = context.getError;
    context.getError = function () {
      const error = getError.call(this);
      if (error !== this.NO_ERROR && error !== this.CONTEXT_LOST_WEBGL) fail('gpu-error');
      return error;
    };
    const draw = context.drawArrays;
    context.drawArrays = function (...args) {
      if (record.failed && !record.restoring) return;
      try { return draw.apply(this, args); }
      catch { fail('draw-failed'); }
    };
  }

  // Scope the guard to this one component. All other canvas context requests,
  // including 2D canvases and WebGL 2 agents in embedded links, pass unchanged.
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    if (type !== 'webgl' || !this.classList.contains('fractal-glass-canvas')) {
      return originalGetContext.call(this, type, ...args);
    }
    const record = track(this);
    if (!record) return originalGetContext.call(this, type, ...args);
    try {
      const context = originalGetContext.call(this, type, ...args);
      if (!context) showFallback(record, 'context-unavailable');
      else {
        record.context = context;
        monitor(context, record);
      }
      return context;
    } catch {
      showFallback(record, 'context-unavailable');
      return null;
    }
  };
})();
