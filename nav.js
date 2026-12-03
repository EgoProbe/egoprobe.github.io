const siteHeader = document.querySelector('.site-header');
const sectionLinks = Array.from(siteHeader.querySelectorAll('nav a[href^="#"]'), link => ({
  link,
  section: document.getElementById(link.hash.slice(1)),
})).reverse();

let currentLink;
let scrollFrame = 0;

function updateCurrentSection() {
  scrollFrame = 0;
  const readingLine = siteHeader.getBoundingClientRect().bottom + 48;
  const atPageEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const current = atPageEnd ? sectionLinks[0] : sectionLinks.find(({ section }) => section.getBoundingClientRect().top <= readingLine);

  if (currentLink === current?.link) return;
  currentLink?.removeAttribute('aria-current');
  currentLink = current?.link;
  currentLink?.setAttribute('aria-current', 'location');
}

function scheduleSectionUpdate() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateCurrentSection);
}

function updateHeaderHeight() {
  document.documentElement.style.setProperty('--site-header-height', `${siteHeader.offsetHeight}px`);
  scheduleSectionUpdate();
}

updateHeaderHeight();
new ResizeObserver(updateHeaderHeight).observe(siteHeader);
window.addEventListener('scroll', scheduleSectionUpdate, { passive: true });
window.addEventListener('resize', scheduleSectionUpdate);
