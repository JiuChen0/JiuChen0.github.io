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
  uniform bool uNight;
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

  // Extract the pale cloud pigment from small areas of open sky. The rest of the
  // illustration, including daylight rays painted near the tree, stays in place.
  vec3 cloudPigment(vec2 uv, vec2 center, vec2 radius) {
    vec2 local = (uv - center) / radius;
    float distanceSquared = dot(local, local);
    if (distanceSquared >= 1.0) return vec3(0.0);

    vec3 above = texture2D(uArtwork, vec2(uv.x, center.y - radius.y)).rgb;
    vec3 below = texture2D(uArtwork, vec2(uv.x, center.y + radius.y)).rgb;
    vec3 sky = mix(above, below, local.y * 0.5 + 0.5);
    vec3 cloud = max(texture2D(uArtwork, uv).rgb - sky, vec3(0.0));
    return cloud * (1.0 - smoothstep(0.48, 1.0, distanceSquared));
  }

  vec3 driftCloud(vec2 uv, vec2 center, vec2 radius, float distance) {
    return cloudPigment(uv - vec2(distance, 0.0), center, radius) - cloudPigment(uv, center, radius);
  }

  vec3 cloudMotion(vec2 uv, float time) {
    float drift = (sin(time * 0.115 + 0.24) - sin(0.24)) * smoothstep(0.0, 1.1, time);
    if (uPortrait) {
      if (uNight) {
        return driftCloud(uv, vec2(0.80, 0.365), vec2(0.169, 0.044), drift * 0.031)
          + driftCloud(uv, vec2(0.43, 0.449), vec2(0.208, 0.032), drift * 0.024);
      }
      return driftCloud(uv, vec2(0.20, 0.163), vec2(0.171, 0.054), drift * 0.025)
        + driftCloud(uv, vec2(0.15, 0.264), vec2(0.133, 0.042), drift * 0.032)
        + driftCloud(uv, vec2(0.36, 0.462), vec2(0.122, 0.022), drift * 0.022);
    }
    if (uNight) {
      return driftCloud(uv, vec2(0.59, 0.212), vec2(0.119, 0.056), drift * 0.018)
        + driftCloud(uv, vec2(0.28, 0.552), vec2(0.114, 0.026), drift * 0.011);
    }
    return driftCloud(uv, vec2(0.535, 0.222), vec2(0.046, 0.028), drift * 0.012)
      + driftCloud(uv, vec2(0.329, 0.584), vec2(0.085, 0.030), drift * 0.013)
      + driftCloud(uv, vec2(0.107, 0.554), vec2(0.084, 0.034), drift * 0.014);
  }

  vec3 passingCloudInSunlight(vec3 scene, vec2 uv, float time) {
    vec2 sun = uPortrait ? vec2(1.01, 0.18) : vec2(0.92, 0.065);
    vec2 cloud = uPortrait ? vec2(0.79, 0.321) : vec2(0.75, 0.224);
    vec2 extent = uPortrait ? vec2(0.086, 0.021) : vec2(0.070, 0.023);
    cloud.x += 0.072 * sin(time * 0.185 - 0.92);
    float arrival = smoothstep(0.0, 1.5, time);

    if (uv.y > cloud.y && uv.x > 0.37) {
      // Find where this fixed ray passes through the cloud's altitude.
      float atCloud = mix(sun.x, uv.x, (cloud.y - sun.y) / (uv.y - sun.y));
      float covered = 1.0 - smoothstep(0.20, 1.0, abs(atCloud - cloud.x) / extent.x);
      float behindCloud = smoothstep(0.006, 0.08, uv.y - cloud.y);
      float nearGround = 1.0 - smoothstep(0.46, 0.62, uv.y);
      float lightness = dot(scene, vec3(0.2126, 0.7152, 0.0722));
      float illuminated = smoothstep(0.38, 0.88, lightness);
      float shadow = 0.095 * covered * behindCloud * nearGround * illuminated * arrival
        * smoothstep(0.37, 0.51, uv.x);
      scene *= 1.0 - shadow;
    }

    vec2 local = (uv - cloud) / extent;
    if (dot(local, local) < 1.0) {
      vec2 source = uPortrait ? vec2(0.20, 0.163) : vec2(0.535, 0.222);
      vec2 radius = uPortrait ? vec2(0.171, 0.054) : vec2(0.046, 0.028);
      float clearOfTree = uPortrait ? 1.0 - smoothstep(0.91, 0.955, uv.x) : 1.0 - smoothstep(0.83, 0.865, uv.x);
      scene += cloudPigment(source + local * radius, source, radius) * (arrival * 0.32 * clearOfTree);
    }
    return scene;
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
      offset += leafMotion(uv, t);
    }

    float edge = smoothstep(0.0, 0.055, min(uv.x, 1.0 - uv.x));
    offset.x *= edge;
    offset.y *= smoothstep(0.0, 0.06, min(uv.y, 1.0 - uv.y));
    vec3 scene = texture2D(uArtwork, uv + offset * smoothstep(0.0, 1.1, t)).rgb;
    scene += cloudMotion(uv, t);
    if (!uNight) scene = passingCloudInSunlight(scene, uv, t);
    gl_FragColor = vec4(scene, 1.0);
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
  const nightUniform = gl.getUniformLocation(program, 'uNight');
  gl.uniform1i(gl.getUniformLocation(program, 'uArtwork'), 0);

  return {
    load(artwork) {
      canvas.width = artwork.naturalWidth;
      canvas.height = artwork.naturalHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, artwork);
      gl.uniform1i(portraitUniform, Number(canvas.height > canvas.width));
      gl.uniform1i(nightUniform, Number(artwork.currentSrc.includes('riverside-dusk')));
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
