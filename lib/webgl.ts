const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** `?softgl` lets software renderers through, for headless screenshots and debugging. */
const allowSoftware = (): boolean => new URLSearchParams(window.location.search).has("softgl");

/** Context options for the site's WebGL scenes: refuse contexts the browser itself flags as slow. */
export const webglContextOptions = (): WebGLContextAttributes => ({ failIfMajorPerformanceCaveat: !allowSoftware() });

/**
 * True when the context is drawn by the CPU (blocklisted GPU, SwiftShader, llvmpipe). Those get the
 * static stages instead, because every 3D frame would block the main thread.
 */
export const isSoftwareRenderer = (gl: WebGLRenderingContext | WebGL2RenderingContext): boolean => {
  if (allowSoftware()) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  return typeof renderer === "string" && SOFTWARE_RENDERER.test(renderer);
};

/** True when a hardware-accelerated WebGL2 (or WebGL1) context can be created. */
export const supportsWebGL = (): boolean => {
  try {
    const canvas = document.createElement("canvas");
    const options = webglContextOptions();
    const context = canvas.getContext("webgl2", options) ?? canvas.getContext("webgl", options);
    const ok = context !== null && !isSoftwareRenderer(context);
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
};
