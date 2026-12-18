import { config } from './config.js';
import { doodles } from './doodles.js';
import { esc, price, render, loadListings, getCart, setCart, addToCart } from './shared.js';

const dm = `https://ig.me/m/${esc(config.instagram)}`;
// Price 0 means "ask me": the item is still orderable and shows "cena na priv".
const sizesOf = (it) => (it.sizes || []).filter((s) => s.price >= 0);
const fromPrice = (it) => {
  const prices = sizesOf(it).map((s) => s.price);
  if (!prices.length) return '';
  const paid = prices.filter((p) => p > 0);
  if (paid.length < prices.length) return price(0);
  return `${paid.length > 1 ? 'od ' : ''}${price(Math.min(...paid))}`;
};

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
  <p class="price">${fromPrice(it)}</p>
</a>`;

async function home() {
  const items = (await loadListings()).filter((i) => i.status !== 'hidden').sort((a, b) => b.createdAt - a.createdAt);
  render(config.shopName, `
    <section class="hero">
      <div>
        <p class="kicker">MODELINA / 粘土</p>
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
  const sizes = sizesOf(it);
  render(it.title, `
    <p class="crumbs"><a href="./">Wszystko</a> / ${esc(it.title)}</p>
    <article class="item">
      <div class="gallery">
        ${it.images.length ? it.images.map((f) => photo(f, it.title)).join('') : `<div class="noimg big">${doodles.frame}</div>`}
      </div>
      <div class="info">
        <p class="kicker">RĘCZNA ROBOTA</p>
        <h1>${esc(it.title)}</h1>
        <p class="price big" id="price"></p>
        ${sizes.length > 1 ? `
          <fieldset class="sizes"><legend>Wariant</legend>
            ${sizes.map((s, i) => `<label><input type="radio" name="size" value="${i}" ${i === 0 ? 'checked' : ''}><span>${esc(s.name)}</span></label>`).join('')}
          </fieldset>` : sizes.length ? `<p class="onesize">${esc(sizes[0].name)}</p>` : ''}
        <div class="buy" id="buy"></div>
        <p class="note">${doodles.arrow} ${esc(config.printNote)}</p>
        ${it.description ? `<p class="desc">${esc(it.description).replace(/\n/g, '<br>')}</p>` : ''}
      </div>
    </article>`);

  // Update the price and buttons for the picked variant.
  const update = () => {
    const s = sizes[document.querySelector('input[name=size]:checked')?.value ?? 0];
    if (!s) return;
    document.getElementById('price').innerHTML = price(s.price);
    const link = /^https:\/\//.test(s.link || '') ? s.link : '';
    document.getElementById('buy').innerHTML = `
      <button class="btn solid" id="add">Zamów</button>
      ${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Kup teraz</a>` : ''}
      ${config.instagram ? `<a class="btn ghost" href="${dm}" target="_blank" rel="noopener">Napisz na Instagramie</a>` : ''}
      <p class="added" id="added" hidden>Dodane! <a href="cart.html">Przejdź do zamówienia →</a></p>`;
    document.getElementById('add').onclick = () => {
      addToCart(it.id, s.name);
      document.getElementById('added').hidden = false;
    };
  };
  document.querySelectorAll('input[name=size]').forEach((r) => (r.onchange = update));
  update();
}

async function cart() {
  const listings = await loadListings();
  // Match order lines to current items/prices; drop anything no longer listed.
  const lines = getCart().map((l) => {
    const it = listings.find((i) => i.id === l.id && i.status !== 'hidden');
    const s = it && sizesOf(it).find((x) => x.name === l.size);
    return s ? { ...l, it, price: s.price } : null;
  }).filter(Boolean);
  setCart(lines.map(({ id, size, qty }) => ({ id, size, qty })));
  const priced = lines.every((l) => l.price > 0);
  const total = lines.reduce((t, l) => t + l.price * l.qty, 0);

  if (!lines.length) {
    return render('Zamówienie', `<p class="kicker">ZAMÓWIENIE / 注文</p><h1>Twoje zamówienie</h1>
      <div class="empty">${doodles.frame}<p>Nic tu jeszcze nie ma. <a href="./">Zobacz wszystko →</a></p></div>`);
  }

  const orderText = [
    'Cześć! Chcę zamówić:',
    '',
    ...lines.map((l) => `• ${l.it.title} — ${l.size} × ${l.qty}`),
    '',
    'Moje imię:',
    'Adres do wysyłki:',
    '',
  ].join('\n');
  const mail = config.contactEmail
    ? `mailto:${config.contactEmail}?subject=${encodeURIComponent('Zamówienie')}&body=${encodeURIComponent(orderText)}` : '';

  render('Zamówienie', `<p class="kicker">ZAMÓWIENIE / 注文</p><h1>Twoje zamówienie</h1>
    <table class="cart">
      <tbody>${lines.map((l, i) => `
        <tr>
          <td>${l.it.images[0] ? `<img src="${esc(l.it.images[0])}" alt="" onerror="this.remove()">` : ''}</td>
          <td><a href="item.html?id=${esc(l.id)}">${esc(l.it.title)}</a><br><span class="muted">${esc(l.size)} · ${price(l.price)}</span></td>
          <td class="qty"><button data-qty="${i}" data-d="-1" aria-label="Jedna mniej">−</button><span>${l.qty}</span><button data-qty="${i}" data-d="1" aria-label="Jedna więcej">+</button></td>
          <td class="linetotal">${l.price > 0 ? price(l.price * l.qty) : ''}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    ${priced ? `<p class="total">Razem: ${price(total)} <span class="muted">+ wysyłka</span></p>` : ''}
    <div class="buy">
      <button class="btn solid" id="copy">Skopiuj zamówienie</button>
      ${config.instagram ? `<a class="btn" href="${dm}" target="_blank" rel="noopener">Napisz na Instagramie</a>` : ''}
      ${mail ? `<a class="btn ghost" href="${esc(mail)}">Wyślij mailem</a>` : ''}
    </div>
    <p class="note">${doodles.arrow} Skopiuj zamówienie i wklej je w wiadomości na Instagramie — odpiszę z ceną, kosztem wysyłki i sposobem płatności.</p>
    <p><button class="link" id="clear">wyczyść zamówienie</button></p>`);

  document.querySelectorAll('[data-qty]').forEach((b) => (b.onclick = () => {
    const c = getCart();
    c[b.dataset.qty].qty += Number(b.dataset.d);
    setCart(c.filter((l) => l.qty > 0));
    cart();
  }));
  document.getElementById('copy').onclick = async (e) => {
    try { await navigator.clipboard.writeText(orderText); e.target.textContent = 'Skopiowane! Wklej w wiadomości'; }
    catch { e.target.textContent = 'Nie udało się skopiować — napisz po prostu na Instagramie'; }
  };
  document.getElementById('clear').onclick = () => { setCart([]); cart(); };
}

function about() {
  render('O mnie', `<section class="prose"><p class="kicker">O MNIE / について</p><h1>Cześć, tu ${esc(config.shopName)}.</h1>
    <p>Robię małe anomalie z modeliny: miniaturowe jedzenie i dziwne twory. Rysuję też i maluję.</p>
    <p>Chcesz spersonalizowany magnes, brelok albo obraz? Napisz do mnie na Instagramie <a href="${dm}" target="_blank" rel="noopener">@${esc(config.instagram)}</a>.</p>${doodles.roller}</section>`);
}

({ home, item, about, cart })[document.body.dataset.page]?.();
