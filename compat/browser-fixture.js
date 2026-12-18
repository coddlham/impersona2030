// Browser QA only. Inject before page scripts using CDP's
// Page.addScriptToEvaluateOnNewDocument, then navigate to a local preview.
// Never loaded by index.html.
function installHeroGPUFailure(mode) {
  window.heroQA = { mode, attempts: 0, errors: [] };
  window.addEventListener('error', event => window.heroQA.errors.push(event.message));
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    if (type !== 'webgl' || !this.classList.contains('fractal-glass-canvas')) {
      return original.call(this, type, ...args);
    }
    window.heroQA.attempts++;
    if (mode === 'blocked') return null;
    if (mode === 'throw') throw new Error('GPU denied');
    const gl = original.call(this, type, ...args);
    if (gl && mode === 'shader') {
      const get = gl.getShaderParameter;
      gl.getShaderParameter = function (shader, parameter) {
        return parameter === gl.COMPILE_STATUS ? false : get.call(this, shader, parameter);
      };
    }
    if (gl && mode === 'link') {
      const get = gl.getProgramParameter;
      gl.getProgramParameter = function (program, parameter) {
        return parameter === gl.LINK_STATUS ? false : get.call(this, program, parameter);
      };
    }
    if (gl && mode === 'draw') gl.drawArrays = () => { throw new Error('GPU draw failed'); };
    if (gl && mode === 'upload') gl.texImage2D = () => { throw new Error('Image upload failed'); };
    if (gl && mode === 'framebuffer') gl.checkFramebufferStatus = () => gl.FRAMEBUFFER_UNSUPPORTED;
    if (gl && mode === 'no-float-cache') {
      const extension = gl.getExtension;
      gl.getExtension = function (name) {
        return ['OES_texture_float', 'WEBGL_color_buffer_float'].includes(name) ? null : extension.call(this, name);
      };
    }
    return gl;
  };
}
