// DKU iOS Club — site interactions.
// The hero apple is peeled by scroll: geometry is computed once, and each
// frame only rewrites the one ribbon piece that is still growing.

const doc = document.documentElement;
doc.classList.add('js');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SVGNS = 'http://www.w3.org/2000/svg';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- header + mobile menu ---------- */
const header = document.querySelector('[data-header]');
const menuBtn = document.querySelector('.menu-btn');
const mobileNav = document.getElementById('mobile-nav');
if (menuBtn && mobileNav) {
  const setMenu = (open) => {
    menuBtn.setAttribute('aria-expanded', String(open));
    mobileNav.hidden = !open;
  };
  menuBtn.addEventListener('click', () => setMenu(mobileNav.hidden));
  mobileNav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
}
let solid = null;
const updateHeader = () => {
  const s = window.scrollY > 40;
  if (s !== solid && header) { header.classList.toggle('is-solid', s); solid = s; }
};
window.addEventListener('scroll', updateHeader, { passive: true });
updateHeader();

/* ---------- reveal on scroll ---------- */
const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && !reduceMotion) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  reveals.forEach((el, i) => { el.style.transitionDelay = `${(i % 3) * 70}ms`; io.observe(el); });
} else {
  reveals.forEach((el) => el.classList.add('is-in'));
}
