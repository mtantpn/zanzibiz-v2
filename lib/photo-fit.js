// Listing card photos come in any shape (logos, portraits, phone shots).
// By default a card shows the whole photo over a blurred fill of itself.
// When a photo is already close to the card's 3:2 frame, let it fill the frame.
const MIN = 1.25, MAX = 1.85;

function fit(img) {
  if (!img.naturalWidth || !img.naturalHeight) return;
  const r = img.naturalWidth / img.naturalHeight;
  img.parentElement?.classList.toggle('is-fit', r >= MIN && r <= MAX);
}

export function initPhotoFit() {
  document.addEventListener('load', (e) => {
    const t = e.target;
    if (t instanceof HTMLImageElement && t.classList.contains('zb-card-img')) fit(t);
  }, true);
  document.querySelectorAll('img.zb-card-img').forEach((img) => { if (img.complete) fit(img); });
}
