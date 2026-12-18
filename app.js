import { config } from './config.js';
import { doodles } from './doodles.js';
import { esc, render, loadListings } from './shared.js';

const dm = `https://ig.me/m/${esc(config.instagram)}`;

// A photo that isn't uploaded yet shows the doodle frame instead of a broken image.
const photo = (src, alt, extra = '') =>
  `<img src="${esc(src)}" alt="${esc(alt)}" ${extra} onerror="this.outerHTML=window.noImg">`;
window.noImg = `<div class="noimg">${doodles.frame}</div>`;

const card = (it) => `
<a class="card" href="item.html?id=${esc(it.id)}">
  <div class="thumb">
    ${it.images[0] ? photo(it.images[0], it.title, 'loading="lazy"') : window.noImg}
  </div>
  <h3>${esc(it.title)}</h3>
</a>`;

async function home() {
  const items = (await loadListings()).filter((i) => i.status !== 'hidden').sort((a, b) => b.createdAt - a.createdAt);
  render(config.shopName, `
    <section class="hero">
      <div>
        <p class="kicker">MODELINA</p>
        <h1>${esc(config.shopName)}</h1>
        <p>${esc(config.tagline)} z modeliny. Magnesy, breloki i obrazy — też na zamówienie, spersonalizowane.</p>
      </div>
      <div class="hero-doodles">${doodles.roller}${doodles.star}${doodles.pencil}</div>
    </section>
    <div class="rule"></div>
    <p class="count">rzeczy, które już powstały · zamówienia przez Instagram</p>
    ${items.length ? `<div class="grid">${items.map(card).join('')}</div>`
      : `<div class="empty">${doodles.frame}<p>Nowe rzeczy już niedługo!</p></div>`}`);
}

async function item() {
  const id = new URLSearchParams(location.search).get('id');
  const it = (await loadListings()).find((i) => i.id === id);
  if (!it || it.status === 'hidden') return render('Nie znaleziono', `<div class="empty">${doodles.frame}<p>Tej rzeczy już tu nie ma. <a href="./">Zobacz wszystko →</a></p></div>`);
  render(it.title, `
    <p class="crumbs"><a href="./">Wszystko</a> / ${esc(it.title)}</p>
    <article class="item">
      <div class="gallery">
        ${it.images.length ? it.images.map((f) => photo(f, it.title)).join('') : `<div class="noimg big">${doodles.frame}</div>`}
      </div>
      <div class="info">
        <p class="kicker">RĘCZNA ROBOTA</p>
        <h1>${esc(it.title)}</h1>
        ${it.description ? `<p class="desc">${esc(it.description).replace(/\n/g, '<br>')}</p>` : ''}
        ${config.instagram ? `<div class="buy"><a class="btn solid" href="${dm}" target="_blank" rel="noopener">Napisz na Instagramie</a></div>` : ''}
        <p class="note">${doodles.arrow} ${esc(config.printNote)}</p>
      </div>
    </article>`);
}

function about() {
  render('O mnie', `<section class="prose"><p class="kicker">O MNIE</p><h1>Cześć, tu ${esc(config.shopName)}.</h1>
    <p>Robię małe anomalie z modeliny: miniaturowe jedzenie i dziwne twory. Rysuję też i maluję.</p>
    <p>Chcesz spersonalizowany magnes, brelok albo obraz? Napisz do mnie na Instagramie <a href="${dm}" target="_blank" rel="noopener">@${esc(config.instagram)}</a>.</p>${doodles.roller}</section>`);
}

({ home, item, about })[document.body.dataset.page]?.();
