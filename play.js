const sky = document.querySelector('.sky');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const colors = ['#ff78b6', '#39bfea', '#fff'];
const pointers = new Map();
let turn = 0;

function createWater() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, premultipliedAlpha: false });
  if (!gl) return null;

  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }

  attach(gl.VERTEX_SHADER, `
    attribute vec2 position;
    void main() { gl_Position = vec4(position, 0., 1.); }
  `);
  attach(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform vec2 pixelSize;
    uniform int count;
    uniform vec4 waves[8]; // center, age in seconds, signed strength

    void main() {
      vec2 point = gl_FragCoord.xy * pixelSize;
      vec2 slope = vec2(0.);
      float height = 0.;
      float tint = 0.;
      for (int i = 0; i < 8; i++) {
        if (i >= count) break;
        vec4 wave = waves[i];
        vec2 delta = point - wave.xy;
        delta.y *= 1.18;
        float radius = length(delta);
        float d = radius - 210. * wave.z;
        if (abs(d) > 140.) continue;
        float amplitude = abs(wave.w) * exp(-d*d/3000.) *
                          (1. - smoothstep(0., 2.1, wave.z));
        float h = amplitude * cos(.125*d);
        height += h;
        tint += sign(wave.w) * amplitude;
        // Radial derivative of the damped cosine, scaled to a 6px crest.
        slope += delta / max(radius, 1.) *
                 (-.75 * amplitude * sin(.125*d) - d*h/250.);
      }
      vec3 normal = normalize(vec3(-slope, 1.));
      float light = dot(normal.xy, vec2(-.65,.76));
      float shine = pow(max(0., dot(normal, normalize(vec3(-.27,.32,1.)))), 48.);
      vec3 base = mix(vec3(.38,.82,1.), vec3(1.,.62,.82), smoothstep(-.6,.6,tint));
      vec3 color = base + .48*light + .17*height + .78*shine;
      float alpha = min(.88, .58*abs(height) + .95*length(slope));
      gl_FragColor = vec4(color, alpha);
    }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const size = gl.getUniformLocation(program, 'pixelSize');
  const count = gl.getUniformLocation(program, 'count');
  const data = gl.getUniformLocation(program, 'waves[0]');
  const values = new Float32Array(32);
  const waves = [];
  canvas.className = 'water';
  sky.before(canvas);
  function resize() {
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(900000 / (innerWidth * innerHeight)));
    canvas.width = Math.round(innerWidth * scale);
    canvas.height = Math.round(innerHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, innerWidth / canvas.width, innerHeight / canvas.height);
  }
  resize();
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', () => {
    water = null;
    waves.length = 0;
    canvas.remove();
    window.removeEventListener('resize', resize);
  });

  function draw(now) {
    if (reduced.matches) waves.length = 0;
    while (waves.length && now - waves[0].start >= 2100) waves.shift();
    if (!waves.length) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    waves.forEach(({ x, y, start, strength }, i) => {
      values.set([x, innerHeight - y, Math.max(0, now - start) / 1000, strength], i * 4);
    });
    gl.uniform1i(count, waves.length);
    gl.uniform4fv(data, values);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(draw);
  }

  return (x, y, strength) => {
    if (!waves.length) requestAnimationFrame(draw);
    if (waves.length === 8) {
      const trail = waves.findIndex(w => Math.abs(w.strength) < 1);
      if (trail < 0 && Math.abs(strength) < 1) return;
      waves.splice(Math.max(0, trail), 1);
    }
    waves.push({ x, y, strength, start: performance.now() });
  };
}

let water;
try {
  if (!reduced.matches) water = createWater();
} catch (error) {
  console.warn(error);
}

function glow(type, x, y, color, transform, duration) {
  if (sky.childElementCount >= 160) sky.firstElementChild.remove();
  const light = document.createElement('span');
  light.className = type;
  light.style.left = x + 'px';
  light.style.top = y + 'px';
  light.style.color = color;
  sky.append(light);
  const animation = light.animate([
    { opacity: 1, transform: reduced.matches ? 'none' : 'scale(.35)' },
    { opacity: 0, transform: reduced.matches ? 'none' : transform }
  ], { duration, easing: 'cubic-bezier(.15,.55,.35,1)' });
  animation.onfinish = () => light.remove();
}

function sparkle(x, y, angle, distance) {
  const dx = Math.cos(angle) * distance;
  const dy = Math.sin(angle) * distance;
  const color = colors[Math.floor(Math.random() * colors.length)];
  glow('spark', x, y, color,
    'translate(' + dx + 'px,' + dy + 'px) rotate(120deg)', 650 + Math.random() * 600);
}

function burst(x, y) {
  const color = colors[turn++ % 2];
  if (water && !reduced.matches) {
    water(x, y, turn % 2 ? 1 : -1);
    return;
  }
  glow('ring', x, y, color, 'scale(5)', 1300);
  if (reduced.matches) return;
  glow('ring', x, y, 'white', 'scale(3.4)', 1100);
  for (let i = 0; i < 16; i++) {
    sparkle(x, y, i * Math.PI / 8 + turn, 55 + Math.random() * 125);
  }
}

sky.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  sky.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY, waveTime: event.timeStamp });
  burst(event.clientX, event.clientY);
});

sky.addEventListener('pointermove', event => {
  const last = pointers.get(event.pointerId);
  if (!last || reduced.matches) return;
  const { clientX: x, clientY: y } = event;
  if (Math.hypot(x - last.clientX, y - last.clientY) < 8) return;
  let waveTime = last.waveTime;
  if (water && event.timeStamp - waveTime >= 125) {
    water(x, y, turn % 2 ? .42 : -.42);
    waveTime = event.timeStamp;
  }
  pointers.set(event.pointerId, { clientX: x, clientY: y, waveTime });
  sparkle(x, y, Math.random() * Math.PI * 2, 36);
});

sky.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));
sky.addEventListener('click', event => {
  if (event.detail === 0) burst(innerWidth / 2, innerHeight / 2);
});
