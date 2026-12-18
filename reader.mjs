const sections = [
  { page: 1, hash: '#cover', portrait: 'selected-work', label: 'Tao Ye, Selected Work' },
  { page: 3, hash: '#meituan', portrait: 'meituan', label: 'Meituan GN06' },
  { page: 6, hash: '#potacademy', portrait: 'potacademy', label: 'PoTAcademy' },
  { page: 9, hash: '#veri', portrait: 'veri', label: 'Veri Series' },
  { page: 11, hash: '#veritax', portrait: 'veritax', label: 'VeriTax' },
  { page: 12, hash: '#recast', portrait: 'recast', label: 'ReCast' },
  { page: 13, portrait: 'research', label: 'Research, Invention & Design' },
  { page: 14, hash: '#supporting', portrait: 'research', label: 'Supporting Documents' },
];

const additionalDestinations = new Map([
  ['#research', 12],
  ['#ubc', 15],
]);

const reader = document.querySelector('#reader');
const preview = document.querySelector('#cover-preview');
const header = document.querySelector('.site-header');
const sectionLabel = document.querySelector('#section-label');
const sectionPortrait = document.querySelector('#section-portrait');
const sectionLinks = header.querySelectorAll('.chapter-tabs a, #supporting-link');
const documentUrl = new URL('./portfolio-reader.pdf', import.meta.url).href;
const assetUrl = (path) => new URL(`./pdfjs/${path}`, import.meta.url).href;
let activeSection = sections[0];

function showSection(pageNumber) {
  const section = sections.findLast(({ page }) => page <= pageNumber);
  if (section === activeSection) return;

  if (section.portrait !== activeSection.portrait) {
    sectionPortrait.src = `./portraits/${section.portrait}.png`;
  }
  sectionLabel.textContent = section.label;
  sectionLabel.title = section.label;
  for (const link of sectionLinks) {
    if (link.hash === section.hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  activeSection = section;
}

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
