// Audit ramah-sentuh. Tempel/jalankan sebagai ekspresi di konsol browser (atau javascript_tool).
// Mengembalikan jumlah kontrol <44px dan teks <12px yang terlihat, plus contohnya.
// Baseline sebelum redesain (1180x820, Home): interactiveUnder44 = 41, textUnder12 = 147.
(() => {
  const skip = (e) => e.closest('.leaflet-control-attribution');
  const visible = (e) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
  };
  const label = (e) =>
    `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.split(/\s+/).slice(0, 2).join('.') : ''} "${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 28)}"`;

  const controls = [...document.querySelectorAll('button,a[href],select,input,[role=button],[role=radio]')]
    .filter((e) => visible(e) && !skip(e));
  const small = controls.filter((e) => {
    const r = e.getBoundingClientRect();
    return r.height < 43.5 || r.width < 43.5;
  });

  const texts = [...document.querySelectorAll('body *')].filter(
    (e) => !skip(e) && visible(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
  );
  const tiny = texts.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 11.99);

  return {
    viewport: `${innerWidth}x${innerHeight}`,
    interactiveTotal: controls.length,
    interactiveUnder44: small.length,
    textTotal: texts.length,
    textUnder12: tiny.length,
    sampleControls: small.slice(0, 12).map((e) => {
      const r = e.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)} ${label(e)}`;
    }),
    sampleText: tiny.slice(0, 8).map((e) => `${getComputedStyle(e).fontSize} ${label(e)}`),
  };
})()
