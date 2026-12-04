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

  float gust(float time, float interval) {
    float passed = mod(time, interval);
    float bend = smoothstep(0.10, 1.20, passed) * (1.0 - smoothstep(1.20, 2.95, passed));
    float rebound = smoothstep(2.38, 2.98, passed) * (1.0 - smoothstep(2.98, 3.70, passed));
    return bend - 0.10 * rebound;
  }

  vec2 turnLeaf(vec2 uv, vec2 center, vec2 radius, float time) {
    vec2 local = (uv - center) / radius;
    float distanceSquared = dot(local, local);
    if (distanceSquared >= 1.0) return vec2(0.0);

    // Nearby leaves catch the same passing breeze, with a slight delay and different stiffness.
    float phase = dot(center, vec2(89.0, 157.0));
    float stiffness = fract(phase);
    float delay = (center.x - (uPortrait ? 0.42 : 0.72)) * (uPortrait ? 2.0 : 4.6)
      + center.y * 0.85 + 0.10 * stiffness;
    float windTime = time - delay + 0.25;
    float pressure = 0.78 * gust(windTime, 7.6) + 0.32 * gust(windTime + 4.25, 11.4);
    float tilt = pressure * (0.115 + 0.068 * stiffness + 0.013 * sin(windTime * 5.0 + phase));

    vec2 arm = local - vec2(0.73, 0.25);
    vec2 turned = arm * cos(tilt) + vec2(-arm.y, arm.x) * sin(tilt);
    float weight = 1.0 - smoothstep(0.46, 1.0, distanceSquared);
    return (turned - arm) * radius * weight;
  }

  // Centers mark painted leaf tips in the two crops, shared by day and night.
  vec2 leafMotion(vec2 uv, float time) {
    if (uPortrait) {
      if (uv.x < 0.41 || uv.y > 0.33) return vec2(0.0);
      vec2 radius = vec2(0.0165, 0.0092);
      return turnLeaf(uv, vec2(0.436, 0.041), radius, time)
        + turnLeaf(uv, vec2(0.454, 0.054), radius, time)
        + turnLeaf(uv, vec2(0.475, 0.030), radius, time)
        + turnLeaf(uv, vec2(0.541, 0.052), radius, time)
        + turnLeaf(uv, vec2(0.544, 0.102), radius, time)
        + turnLeaf(uv, vec2(0.570, 0.086), radius, time)
        + turnLeaf(uv, vec2(0.482, 0.140), radius, time)
        + turnLeaf(uv, vec2(0.508, 0.148), radius, time)
        + turnLeaf(uv, vec2(0.556, 0.143), radius, time)
        + turnLeaf(uv, vec2(0.574, 0.157), radius, time)
        + turnLeaf(uv, vec2(0.592, 0.162), radius, time)
        + turnLeaf(uv, vec2(0.631, 0.135), radius, time)
        + turnLeaf(uv, vec2(0.703, 0.131), radius, time)
        + turnLeaf(uv, vec2(0.709, 0.171), radius, time)
        + turnLeaf(uv, vec2(0.731, 0.162), radius, time)
        + turnLeaf(uv, vec2(0.735, 0.213), radius, time)
        + turnLeaf(uv, vec2(0.758, 0.212), radius, time)
        + turnLeaf(uv, vec2(0.823, 0.211), radius, time)
        + turnLeaf(uv, vec2(0.867, 0.240), radius, time)
        + turnLeaf(uv, vec2(0.885, 0.224), radius, time)
        + turnLeaf(uv, vec2(0.931, 0.259), radius, time)
        + turnLeaf(uv, vec2(0.954, 0.283), radius, time)
        + turnLeaf(uv, vec2(0.947, 0.304), radius, time);
    }

    if (uv.x < 0.72 || uv.y > 0.27) return vec2(0.0);
    vec2 radius = vec2(0.0085, 0.0190);
    return turnLeaf(uv, vec2(0.731, 0.088), radius, time)
      + turnLeaf(uv, vec2(0.742, 0.107), radius, time)
      + turnLeaf(uv, vec2(0.745, 0.055), radius, time)
      + turnLeaf(uv, vec2(0.756, 0.034), radius, time)
      + turnLeaf(uv, vec2(0.771, 0.020), radius, time)
      + turnLeaf(uv, vec2(0.766, 0.094), radius, time)
      + turnLeaf(uv, vec2(0.783, 0.105), radius, time)
      + turnLeaf(uv, vec2(0.799, 0.177), radius, time)
      + turnLeaf(uv, vec2(0.813, 0.181), radius, time)
      + turnLeaf(uv, vec2(0.815, 0.131), radius, time)
      + turnLeaf(uv, vec2(0.839, 0.159), radius, time)
      + turnLeaf(uv, vec2(0.853, 0.167), radius, time)
      + turnLeaf(uv, vec2(0.870, 0.119), radius, time)
      + turnLeaf(uv, vec2(0.876, 0.208), radius, time)
      + turnLeaf(uv, vec2(0.890, 0.189), radius, time)
      + turnLeaf(uv, vec2(0.885, 0.257), radius, time)
      + turnLeaf(uv, vec2(0.912, 0.250), radius, time)
      + turnLeaf(uv, vec2(0.929, 0.219), radius, time);
  }

  float clearOfTree(vec2 uv) {
    // Leave room for cloud drift on the sky side of the tree silhouette.
    float treeEdge = uPortrait
      ? 0.398 + 0.266 * smoothstep(0.171, 0.193, uv.y)
        + 0.154 * smoothstep(0.228, 0.247, uv.y) + 0.075 * smoothstep(0.267, 0.284, uv.y)
      : 0.708 + 0.064 * smoothstep(0.111, 0.141, uv.y) + 0.066 * smoothstep(0.187, 0.206, uv.y);
    float treeBottom = uPortrait ? 0.349 : 0.302;
    return 1.0 - smoothstep(treeEdge - 0.055, treeEdge - 0.018, uv.x)
      * (1.0 - smoothstep(treeBottom, treeBottom + 0.055, uv.y));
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
      float skyEdge = uPortrait ? 0.48 : mix(0.57, 0.21, smoothstep(0.39, 0.90, uv.x));
      float sky = (1.0 - smoothstep(skyEdge - 0.10, skyEdge, uv.y)) * clearOfTree(uv);
      if (sky > 0.0) {
        float drift = sin(t * 0.14 + 0.5) - sin(0.5);
        offset += sky * vec2(drift * (uPortrait ? 0.027 : 0.016), 0.004 * sin(t * 0.11));
      }
      offset += leafMotion(uv, t);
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
