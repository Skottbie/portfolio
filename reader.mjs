const chapterPages = new Map([
  ['#cover', 1],
  ['#meituan', 3],
  ['#potacademy', 6],
  ['#veri', 9],
  ['#research', 12],
  ['#supporting', 14],
  ['#ubc', 15],
]);

const reader = document.querySelector('#reader');
const preview = document.querySelector('#cover-preview');
const navigation = document.querySelector('nav');
const documentUrl = new URL('./portfolio-reader.pdf', import.meta.url).href;
const assetUrl = (path) => new URL(`./pdfjs/${path}`, import.meta.url).href;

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
    const page = chapterPages.get(hash);
    if (!page) return;
    viewer.scrollPageIntoView({ pageNumber: page });
    navigation.querySelector('[aria-current]')?.removeAttribute('aria-current');
    navigation.querySelector(`a[href="${hash}"]`)?.setAttribute('aria-current', 'location');
  }

  eventBus.on('pagesinit', () => {
    viewer.currentScaleValue = 'page-width';
    goToSection();
    window.addEventListener('hashchange', goToSection);
    document.querySelector('.site-header').addEventListener('click', (event) => {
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
