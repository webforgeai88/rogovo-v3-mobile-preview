const sequences = [...document.querySelectorAll('.sequence')].map(sequence => {
  const stage = sequence.querySelector('.stage');
  const scenes = [...stage.querySelectorAll('.scene')];
  return { sequence, stage, scenes, selectionIndex: scenes.findIndex(scene => scene.classList.contains('chapter-selection')) };
});
const cinema = matchMedia('(min-width: 1100px) and (min-height: 660px) and (min-aspect-ratio: 6/5) and (max-aspect-ratio: 47/20) and (prefers-reduced-motion: no-preference)');
let frame = 0;

function ease(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

const flight = document.querySelector('#origin');
const flightPanel = flight?.querySelector('.origin-panel');
const precedingChapter = document.querySelector('#farm-chapter');

function paintFlight() {
  if (!flightPanel) return;
  const travel = flight.offsetHeight - flightPanel.offsetHeight;
  const animated = cinema.matches && travel > 0;
  flight.classList.toggle('flight-cinematic', animated);
  if (!animated) return;

  const flightTop = flight.getBoundingClientRect().top;
  const chapterBottom = precedingChapter?.getBoundingClientRect().bottom ?? flightTop;
  const overlap = Math.max(0, chapterBottom - flightTop);
  const progress = Math.max(0, Math.min(1, (-flightTop - overlap) / Math.max(1, travel - overlap)));
  const transition = (progress - .32) / .18;
  const first = 1 - ease(transition * 2);
  const second = ease(transition * 2 - 1);
  flight.style.setProperty('--flight-first', first);
  flight.style.setProperty('--flight-second', second);
}

function paint() {
  frame = 0;
  paintFlight();
  if (!cinema.matches) return;
  for (const sequence of sequences) paintSequence(sequence);
}

function paintSequence({ sequence, stage, scenes, selectionIndex }) {
  const bounds = sequence.getBoundingClientRect();
  const followsFarmChapter = sequence.parentElement.id === 'products'
    && sequence.parentElement.previousElementSibling === precedingChapter;
  const intro = followsFarmChapter ? stage.getBoundingClientRect().height : 0;
  const travel = Math.max(1, bounds.height - stage.clientHeight - intro);
  const progress = Math.max(0, Math.min(1, (-bounds.top - intro) / travel));
  if (sequence.classList.contains('chapter-frames')) {
    const position = progress * scenes.length;
    const chapterPosition = position + .05;
    const active = Math.min(scenes.length - 1, Math.floor(chapterPosition));
    const slideProgress = (chapterPosition - (selectionIndex - .42)) / .42;
    const slidingIn = selectionIndex > 0 && slideProgress > 0 && chapterPosition < selectionIndex;

    const sceneProgress = chapterPosition - active;
    // Fade content on the active white panel, then switch panels at zero opacity.
    let enter = active === 0 ? 1 : ease(sceneProgress / .09);
    let leave = active === scenes.length - 1 ? 1 : ease((1 - sceneProgress) / .09);

    if (sequence.parentElement === precedingChapter) {
      if (active === 0) {
        enter = ease(position / .18);
        leave = ease((.90 - sceneProgress) / .20);
      } else if (active === 1) {
        enter = ease((sceneProgress - .04) / .20);
      }
    }

    if (selectionIndex > 0) {
      if (active === selectionIndex - 1) leave = 1;
      if (active === selectionIndex) enter = ease((sceneProgress - .03) / .22);
      const slideOffset = ease(slideProgress) * 100;
      scenes[selectionIndex - 1].style.transform = slidingIn ? `translateY(-${slideOffset}%)` : '';
      scenes[selectionIndex].style.transform = slidingIn ? `translateY(${100 - slideOffset}%)` : '';
    }

    scenes.forEach((scene, index) => {
      const current = index === active;
      const incoming = slidingIn && index === selectionIndex;
      scene.style.opacity = current || incoming ? 1 : 0;
      const grazingFrame = scene.classList.contains('grazing-frame');
      const reveal = grazingFrame ? ease((sceneProgress - .07) / .24) : enter;
      scene.style.setProperty('--chapter-content-opacity', current ? reveal * leave : 0);
      if (grazingFrame) {
        scene.style.setProperty('--grazing-copy-offset', `${(1 - reveal) * 18}px`);
      }
      if (scene.id === 'breed-result') {
        const bannerProgress = current ? ease((sceneProgress - .27) / .37) : 0;
        scene.style.setProperty('--calf-banner-offset', `${(1 - bannerProgress) * 100}%`);
      }
      scene.inert = !current;
    });
    return;
  }

  const isProducts = sequence.classList.contains('products');
  const finalCue = isProducts ? 0.81 : 0.68;
  const active = progress < 0.30 ? 0 : progress < finalCue ? 1 : 2;

  // Each incoming frame dissolves over an opaque previous frame.
  const steak = ease((progress - 0.22) / 0.16);
  const broth = ease((progress - (finalCue - 0.08)) / 0.16);
  const frames = [1, steak, broth];
  const captions = [
    1 - ease((progress - 0.21) / 0.09),
    ease((progress - 0.30) / 0.09) * (1 - ease((progress - (finalCue - 0.09)) / 0.09)),
    ease((progress - finalCue) / 0.09),
  ];

  scenes.forEach((scene, index) => {
    const opacity = captions[index];
    scene.style.opacity = frames[index];
    scene.style.setProperty('--scene-scale', 1 + 0.035 * ease(progress * 2.7 - index * 0.65));
    scene.style.setProperty('--copy-opacity', opacity);
    scene.style.setProperty('--copy-offset', `${(1 - opacity) * 12}px`);
    scene.inert = index !== active;
  });
  if (isProducts) {
    stage.style.setProperty('--product-primary', 1 - ease((progress - 0.46) / 0.04));
    stage.style.setProperty('--product-detail', ease((progress - 0.50) / 0.04));
  }
}

function schedulePaint() {
  if (cinema.matches && !frame) frame = requestAnimationFrame(paint);
}

function updateMode() {
  for (const { sequence } of sequences) {
    sequence.classList.toggle('is-cinematic', cinema.matches);
  }
  if (cinema.matches) {
    paint();
    return;
  }
  paintFlight();
  for (const { scenes } of sequences) {
    for (const scene of scenes) {
      scene.removeAttribute('style');
      scene.inert = false;
    }
  }
}

cinema.addEventListener('change', updateMode);
window.addEventListener('scroll', schedulePaint, { passive: true });
window.addEventListener('resize', schedulePaint);
updateMode();
