const riversideVertexShader = `
  attribute vec2 aPosition;
  varying vec2 vUv;

  void main() {
    vUv = vec2(aPosition.x + 1.0, 1.0 - aPosition.y) * 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const riversideFragmentShader = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  uniform sampler2D uArtwork;
  uniform float uTime;
  uniform bool uPortrait;
  varying vec2 vUv;

  float featheredEllipse(vec2 point, vec2 center, vec2 radius) {
    return 1.0 - smoothstep(0.56, 1.0, length((point - center) / radius));
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime;
    vec2 offset = vec2(0.0);

    // The painted waterfront has a different slope in each composition.
    float shore = uPortrait
      ? 0.716 + 0.043 * smoothstep(0.02, 0.87, uv.x)
      : 0.742 + 0.064 * smoothstep(0.28, 1.0, uv.x);
    if (uv.y > shore) {
      float depth = (uv.y - shore) / (1.0 - shore);
      float water = smoothstep(0.03, 0.39, depth);
      float nearWave = sin(depth * 48.0 + uv.x * 13.0 + 1.3 * sin(uv.x * 9.0) - t * 1.24);
      float crossWave = sin(depth * 97.0 - uv.x * 22.0 + t * 1.66);
      offset.x = (nearWave + 0.48 * crossWave) * water * (0.0010 + depth * 0.0037);
      offset.y = sin(depth * 44.0 + uv.x * 21.0 - t * 1.04) * water * depth * 0.0025;
    } else {
      // Anchor the canopy at the trunk and keep the buildings and lantern still.
      float canopy = uPortrait
        ? featheredEllipse(uv, vec2(0.86, 0.09), vec2(0.49, 0.23))
        : featheredEllipse(uv, vec2(0.90, 0.015), vec2(0.23, 0.28));
      canopy *= 1.0 - smoothstep(0.91, 1.0, uv.x);
      float skyEdge = uPortrait ? 0.48 : mix(0.57, 0.21, smoothstep(0.39, 0.90, uv.x));
      float sky = (1.0 - smoothstep(skyEdge - 0.10, skyEdge, uv.y)) * (1.0 - canopy);
      if (sky > 0.0) {
        float drift = sin(t * 0.14 + 0.5) - sin(0.5);
        offset += sky * vec2(drift * (uPortrait ? 0.027 : 0.016), 0.004 * sin(t * 0.11));
      }
      if (canopy > 0.0) {
        float breeze = sin(uv.x * 22.0 + uv.y * 12.0 - t * 1.28);
        float flutter = sin(uv.x * 53.0 - uv.y * 46.0 + t * 2.1);
        offset += canopy * vec2((breeze + 0.28 * flutter) * (uPortrait ? 0.007 : 0.004),
          (0.66 * breeze + 0.32 * flutter) * 0.006);
      }
    }

    float edge = smoothstep(0.0, 0.055, min(uv.x, 1.0 - uv.x));
    offset.x *= edge;
    offset.y *= smoothstep(0.0, 0.06, min(uv.y, 1.0 - uv.y));
    gl_FragColor = texture2D(uArtwork, uv + offset * smoothstep(0.0, 1.1, t));
  }
`;

function createRiversideMotion(canvas, artwork, cover) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  let unavailable = false;
  let frame = 0;
  let source;
  let time = 0;
  let lastFrame = 0;

  function draw(now) {
    frame = 0;
    if (!artwork.complete || !artwork.naturalWidth) return;

    if (source !== artwork.currentSrc) {
      renderer ??= makeRiversideRenderer(canvas);
      if (!renderer) {
        unavailable = true;
        return;
      }
      renderer.load(artwork);
      source = artwork.currentSrc;
      time = 0;
      lastFrame = 0;
    }

    if (!lastFrame || now - lastFrame >= 1000 / 30 - 1) {
      if (lastFrame) time += Math.min((now - lastFrame) / 1000, 0.08);
      lastFrame = now;
      renderer.draw(time);
      canvas.dataset.ready = '';
    }
    frame = requestAnimationFrame(draw);
  }

  function sync() {
    if (reducedMotion.matches || source !== artwork.currentSrc) delete canvas.dataset.ready;
    const inView = cover.getBoundingClientRect().bottom > window.innerHeight * 0.28;
    if (inView && !document.hidden && !reducedMotion.matches && !unavailable && artwork.complete && artwork.naturalWidth) {
      if (!frame) frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
    }
  }

  function loseContext(event) {
    event.preventDefault();
    unavailable = true;
    renderer = undefined;
    source = undefined;
    sync();
  }

  function restoreContext() {
    unavailable = false;
    sync();
  }

  const listeners = [
    [artwork, 'load', sync],
    [window, 'scroll', sync],
    [window, 'resize', sync],
    [document, 'visibilitychange', sync],
    [reducedMotion, 'change', sync],
    [canvas, 'webglcontextlost', loseContext],
    [canvas, 'webglcontextrestored', restoreContext],
  ];
  for (const [target, event, listener] of listeners) {
    target.addEventListener(event, listener, { passive: event !== 'webglcontextlost' });
  }
  sync();

  return () => {
    cancelAnimationFrame(frame);
    for (const [target, event, listener] of listeners) target.removeEventListener(event, listener);
    delete canvas.dataset.ready;
    renderer?.dispose();
  };
}

function makeRiversideRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, riversideVertexShader],
    [gl.FRAGMENT_SHADER, riversideFragmentShader],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const triangle = gl.createBuffer();
  const texture = gl.createTexture();
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const timeUniform = gl.getUniformLocation(program, 'uTime');
  const portraitUniform = gl.getUniformLocation(program, 'uPortrait');
  gl.uniform1i(gl.getUniformLocation(program, 'uArtwork'), 0);

  return {
    load(artwork) {
      canvas.width = artwork.naturalWidth;
      canvas.height = artwork.naturalHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, artwork);
      gl.uniform1i(portraitUniform, Number(canvas.height > canvas.width));
    },
    draw(time) {
      gl.uniform1f(timeUniform, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(triangle);
      gl.deleteProgram(program);
    },
  };
}
