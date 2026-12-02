const root = document.documentElement;

if (root.classList.contains('intro-playing')) {
  playIntro().catch(() => {
    root.classList.remove('intro-playing');
    document.querySelector('.intro').hidden = true;
  });
}

const workflowCards = document.querySelectorAll('.workflow-step');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    let delay = 0;
    for (const card of workflowCards) {
      if (!entries.some(entry => entry.target === card && entry.isIntersecting)) continue;
      card.style.setProperty('--reveal-delay', delay + 'ms');
      card.classList.remove('workflow-step-pending');
      observer.unobserve(card);
      delay += 150;
    }
  }, { threshold: 0.18 });

  for (const card of workflowCards) {
    card.classList.add('workflow-step-pending');
    observer.observe(card);
  }
  root.classList.add('workflow-reveal');
}

async function playIntro() {
  const stage = document.querySelector('.intro');
  const lockup = stage.querySelector('.intro-lockup');
  const symbol = stage.querySelector('.intro-symbol');
  const darkTwin = symbol.querySelector('.intro-dark');
  const firstStroke = symbol.querySelector('#intro-first-pen');
  const secondTip = symbol.querySelector('#intro-second-tip');
  const finalSymbol = symbol.querySelector('.intro-symbol-final');
  const drawing = symbol.querySelector('.intro-symbol-drawing');
  const wordmark = stage.querySelector('.intro-wordmark');
  const cursor = stage.querySelector('.intro-cursor');
  const box = stage.querySelector('.selection-box');
  const skip = stage.querySelector('.intro-skip');
  const dots = document.querySelector('.page-dots');
  const brand = document.querySelector('.brand');
  const title = document.querySelector('#page-title');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const signal = controller.signal;
  const settle = 'cubic-bezier(0.2, 0.78, 0.26, 1)';
  let cursorPosition;

  function finish() {
    if (signal.aborted) return;
    controller.abort();
    [...stage.getAnimations({ subtree: true }), ...title.getAnimations(), ...dots.getAnimations()]
      .forEach(animation => animation.cancel());
    stage.hidden = true;
    root.classList.remove('intro-playing');
  }

  function skipIntro() {
    finish();
    title.focus({ preventScroll: true });
  }

  function animate(element, frames, duration, options = {}) {
    signal.throwIfAborted();
    return element.animate(frames, { duration, fill: 'forwards', ...options }).finished;
  }

  function at(point) {
    return 'translate(' + point.x + 'px, ' + point.y + 'px)';
  }

  async function drawBox(element) {
    const rect = element.getBoundingClientRect();
    const padding = 5;
    const start = { x: rect.left - padding, y: rect.top - padding };
    const width = rect.width + 2 * padding;
    const height = rect.height + 2 * padding;
    const end = { x: start.x + width, y: start.y + height };

    await animate(cursor, [
      { transform: at(cursorPosition), opacity: cursorPosition.opacity ?? 1 },
      { transform: at(start), opacity: 1 },
    ], 235, { easing: settle });

    Object.assign(box.style, {
      left: start.x + 'px',
      top: start.y + 'px',
      width: width + 'px',
      height: height + 'px',
    });

    await Promise.all([
      animate(box, [
        { transform: 'scale(0.02)', opacity: 0.75 },
        { transform: 'scale(1)', opacity: 1 },
      ], 420, { easing: settle }),
      animate(cursor, [{ transform: at(start) }, { transform: at(end) }], 420, { easing: settle }),
      animate(element, [
        { opacity: 1, clipPath: 'inset(0 100% 0 0)' },
        { opacity: 1, clipPath: 'inset(0 0% 0 0)' },
      ], 420, { easing: settle }),
    ]);

    await animate(box, [{ opacity: 1 }, { opacity: 0 }], 205, { delay: 85 });
    cursorPosition = end;
  }

  skip.addEventListener('click', skipIntro, { signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') skipIntro();
  }, { signal });
  motion.addEventListener('change', finish, { signal });
  stage.hidden = false;

  try {
    const strokeImages = Array.from(drawing.querySelectorAll('.intro-stroke-art'), artwork => {
      const image = new Image();
      image.src = artwork.getAttribute('href');
      return image;
    });
    await Promise.all([finalSymbol, wordmark, ...strokeImages].map(image => image.decode()));
    signal.throwIfAborted();

    const icon = symbol.getBoundingClientRect();
    const centeredSymbol = at({
      x: innerWidth / 2 - (icon.left + icon.width * 79 / 321),
      y: innerHeight / 2 - (icon.top + icon.height / 2),
    });

    lockup.style.transform = centeredSymbol;
    await animate(darkTwin, [
      { opacity: 0 },
      { opacity: 1 },
    ], 420, { easing: settle });

    await animate(lockup, [
      { transform: centeredSymbol },
      { transform: 'translate(0, 0)' },
    ], 500, { delay: 110, easing: settle });

    const writeStroke = [
      { strokeDashoffset: 1 },
      { strokeDashoffset: 0 },
    ];
    const penMotion = 'cubic-bezier(0.35, 0, 0.65, 1)';
    await animate(firstStroke, writeStroke, 860, { easing: penMotion });
    await animate(secondTip, [
      { transform: 'translateY(-236px)' },
      { transform: 'translateY(0)' },
    ], 680, { easing: penMotion });
    await animate(finalSymbol, [{ opacity: 0 }, { opacity: 1 }], 160, { easing: settle });
    drawing.style.visibility = 'hidden';

    cursorPosition = { x: innerWidth / 2 + icon.width * 0.53, y: icon.top - 22, opacity: 0 };
    await drawBox(wordmark);

    await animate(cursor, [{ opacity: 1 }, { opacity: 0 }], 150);
    const from = lockup.getBoundingClientRect();
    const to = brand.getBoundingClientRect();
    const destination = at({ x: to.left - from.left, y: to.top - from.top });
    const scale = to.width / from.width;
    const landingDuration = 900;
    const landingOptions = { easing: 'cubic-bezier(0.25, 0.88, 0.25, 1)' };

    await Promise.all([
      animate(lockup, [
        { transform: 'translate(0, 0) scale(1)' },
        { transform: destination + ' scale(' + scale + ')' },
      ], landingDuration, landingOptions),
      animate(dots, [
        { height: '100dvh', maskSize: '100% 400%' },
        { height: 'var(--dots-height)', maskSize: '100% 100%' },
      ], landingDuration, landingOptions),
      animate(title, [
        { opacity: 0, transform: 'translateY(1.4rem)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], 650, { delay: 540, easing: settle }),
    ]);
  } finally {
    finish();
  }
}
