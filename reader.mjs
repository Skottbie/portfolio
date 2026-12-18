const sections = [
  { page: 1, hash: '#cover' },
  { page: 3, hash: '#meituan' },
  { page: 6, hash: '#potacademy' },
  { page: 9, hash: '#veri' },
  { page: 12, hash: '#research' },
  { page: 14, hash: '#supporting' },
];

const additionalDestinations = new Map([
  ['#veritax', 11],
  ['#recast', 12],
  ['#ubc', 15],
]);

const reader = document.querySelector('#reader');
const preview = document.querySelector('#cover-preview');
const header = document.querySelector('.site-header');
const chapterTabs = header.querySelector('.chapter-tabs');
const sectionLinks = chapterTabs.querySelectorAll('a');
const documentUrl = new URL('./portfolio-reader.pdf', import.meta.url).href;
const assetUrl = (path) => new URL(`./pdfjs/${path}`, import.meta.url).href;
let activeSection = sections[0];

function showSection(pageNumber) {
  const section = sections.findLast(({ page }) => page <= pageNumber);
  if (section === activeSection) return;

  for (const link of sectionLinks) {
    const current = link.hash === section.hash;
    if (current) {
      link.setAttribute('aria-current', 'location');
      const tab = link.getBoundingClientRect();
      const strip = chapterTabs.getBoundingClientRect();
      if (tab.left < strip.left) chapterTabs.scrollLeft += tab.left - strip.left;
      else if (tab.right > strip.right) chapterTabs.scrollLeft += tab.right - strip.right;
    } else {
      link.removeAttribute('aria-current');
    }
  }
  activeSection = section;
}

function alignHeader() {
  header.style.setProperty('--reader-gutter', `${reader.clientLeft}px`);
}

alignHeader();

function loadViewerStyles() {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = assetUrl('web/pdf_viewer.css');
  const ready = new Promise((resolve, reject) => {
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', reject, { once: true });
  });
  document.head.prepend(link);
  return ready;
}

async function openReader() {
  const [pdfjs] = await Promise.all([
    import('./pdfjs/build/pdf.mjs'),
    loadViewerStyles(),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = assetUrl('build/pdf.worker.mjs');

  const [components, pdf] = await Promise.all([
    import('./pdfjs/web/pdf_viewer.mjs'),
    pdfjs.getDocument({
      url: documentUrl,
      cMapUrl: assetUrl('cmaps/'),
      cMapPacked: true,
      standardFontDataUrl: assetUrl('standard_fonts/'),
      wasmUrl: assetUrl('wasm/'),
      iccUrl: assetUrl('iccs/'),
    }).promise,
  ]);

  const eventBus = new components.EventBus();
  const links = new components.PDFLinkService({ eventBus, externalLinkTarget: 2 });
  const viewer = new components.PDFViewer({
    container: reader,
    viewer: document.querySelector('#pages'),
    eventBus,
    linkService: links,
    removePageBorders: true,
    annotationEditorMode: pdfjs.AnnotationEditorType.DISABLE,
    imageResourcesPath: assetUrl('web/images/'),
  });
  links.setViewer(viewer);

  function goToSection() {
    const hash = window.location.hash || '#cover';
    const page = sections.find((section) => section.hash === hash)?.page ?? additionalDestinations.get(hash);
    if (!page) return;
    viewer.scrollPageIntoView({ pageNumber: page });
  }

  eventBus.on('pagechanging', ({ pageNumber }) => showSection(pageNumber));

  eventBus.on('pagesinit', () => {
    viewer.currentScaleValue = 'page-width';
    goToSection();
    let readerWidth = reader.clientWidth;
    new ResizeObserver(() => {
      alignHeader();
      if (readerWidth !== reader.clientWidth) {
        readerWidth = reader.clientWidth;
        if (viewer.currentScaleValue === 'page-width') viewer.currentScaleValue = 'page-width';
      }
    }).observe(reader);
    window.addEventListener('hashchange', goToSection);
    header.addEventListener('click', (event) => {
      const anchor = event.target.closest('a[href^="#"]');
      if (anchor?.hash === window.location.hash) goToSection();
    });
    document.querySelector('#zoom-out').addEventListener('click', () => viewer.decreaseScale());
    document.querySelector('#zoom-fit').addEventListener('click', () => {
      viewer.currentScaleValue = 'page-width';
    });
    document.querySelector('#zoom-in').addEventListener('click', () => viewer.increaseScale());
    document.querySelector('#zoom').hidden = false;
  });

  eventBus.on('pagerendered', ({ error }) => {
    if (!error) preview.hidden = true;
  });

  viewer.setDocument(pdf);
  links.setDocument(pdf, documentUrl);
}

openReader().catch((error) => {
  console.error('Unable to open the portfolio reader', error);
  document.querySelector('#load-status').hidden = false;
});
