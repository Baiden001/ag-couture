import { isSoftwareRenderer, webglContextOptions } from "@/lib/webgl";

/**
 * Satin silk: a height field of layered, domain-warped sines; normals by
 * finite differences; a broad wine diffuse plus a sharp pale rose-gold
 * specular that follows the light (the cursor). Vignette is applied here;
 * film grain is a CSS overlay so it stays crisp at the reduced resolution.
 */
export const SILK_VERTEX = /* glsl */ `
attribute vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`;

export const SILK_FRAGMENT = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uLight;

float silkHeight(vec2 p) {
  float t = uTime;
  float v = sin(p.x * 1.5 + t * 0.32 + sin(p.y * 1.1 + t * 0.21) * 1.9) * 0.55;
  v += sin(p.y * 2.2 - t * 0.27 + sin(p.x * 1.6 - t * 0.18) * 1.4) * 0.36;
  v += sin((p.x * 0.8 + p.y) * 3.4 + t * 0.45 + sin(p.x * 2.1) * 0.6) * 0.12;
  v += sin(length(p - vec2(0.6, -0.3)) * 5.0 - t * 0.6) * 0.05;
  return sign(v) * pow(abs(v), 0.75);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y) * 2.4;
  float e = 0.015;
  float h = silkHeight(p);
  float dx = (silkHeight(p + vec2(e, 0.0)) - h) / e;
  float dy = (silkHeight(p + vec2(0.0, e)) - h) / e;
  vec3 n = normalize(vec3(-dx * 0.62, -dy * 0.62, 1.0));

  vec3 l = normalize(vec3((uLight.x - 0.5) * 2.2, (uLight.y - 0.5) * 2.2, 0.85));
  float diffuse = max(dot(n, l), 0.0);
  float nh = max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0);

  vec3 deep = vec3(0.13, 0.01, 0.03);
  vec3 base = vec3(0.33, 0.04, 0.07);
  vec3 mid = vec3(0.52, 0.09, 0.11);
  vec3 roseGold = vec3(1.0, 0.80, 0.68);
  vec3 col = mix(deep, base, smoothstep(0.0, 0.6, diffuse));
  col = mix(col, mid, smoothstep(0.55, 1.0, diffuse));
  col += roseGold * pow(nh, 70.0) * 0.8 + vec3(0.75, 0.22, 0.2) * pow(nh, 14.0) * 0.14;

  float vignette = 1.0 - 0.62 * pow(length(uv - vec2(0.5, 0.48)) * 1.25, 1.6);
  col *= clamp(vignette, 0.25, 1.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

export type SilkRenderer = {
  readonly render: (time: number, lightX: number, lightY: number) => void;
  readonly resize: () => void;
  readonly dispose: () => void;
};

const compile = (gl: WebGLRenderingContext, type: number, source: string): WebGLShader => {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Could not create shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error");
  return shader;
};

/** Renders the silk at reduced resolution (it is soft, so upscaling is invisible). Throws if WebGL is unavailable. */
export const createSilkRenderer = (canvas: HTMLCanvasElement, resolutionScale = 0.6): SilkRenderer => {
  // Without a GPU every silk frame would be drawn on the CPU; the CSS gradient underneath is the better fallback.
  const attributes: WebGLContextAttributes = { antialias: false, alpha: false, depth: false, powerPreference: "low-power", ...webglContextOptions() };
  const gl = canvas.getContext("webgl", attributes);
  if (!gl) throw new Error("WebGL unavailable");
  if (isSoftwareRenderer(gl)) throw new Error("Software WebGL: keeping the CSS silk");
  const vertex = compile(gl, gl.VERTEX_SHADER, SILK_VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, SILK_FRAGMENT);
  const program = gl.createProgram();
  if (!program) throw new Error("Could not create program");
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "Link error");
  gl.useProgram(program);

  // One triangle that covers the screen.
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "aPosition");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uResolution = gl.getUniformLocation(program, "uResolution");
  const uTime = gl.getUniformLocation(program, "uTime");
  const uLight = gl.getUniformLocation(program, "uLight");

  const resize = () => {
    const scale = Math.min(window.devicePixelRatio || 1, 1.5) * resolutionScale;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();

  return {
    render: (time, lightX, lightY) => {
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      // Wrap time so sin() arguments stay small (mediump GPUs stutter as time grows).
      gl.uniform1f(uTime, time % 600);
      gl.uniform2f(uLight, lightX, lightY);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    resize,
    dispose: () => {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
  };
};
