const sky = document.querySelector('.sky');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const colors = ['#ff78b6', '#39bfea', '#fff'];
const pointers = new Map();
let turn = 0;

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
  pointers.set(event.pointerId, event);
  burst(event.clientX, event.clientY);
});

sky.addEventListener('pointermove', event => {
  const last = pointers.get(event.pointerId);
  if (!last || reduced.matches) return;
  const { clientX: x, clientY: y } = event;
  if (Math.hypot(x - last.clientX, y - last.clientY) < 8) return;
  pointers.set(event.pointerId, event);
  sparkle(x, y, Math.random() * Math.PI * 2, 36);
});

sky.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));
sky.addEventListener('click', event => {
  if (event.detail === 0) burst(innerWidth / 2, innerHeight / 2);
});
