import {createMirror} from '/mirror.js';
import {categorySlug,setupEditorial} from '/editorial.js';

const $ = selector => document.querySelector(selector);
const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents / 100);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const button = (text, cls, fn) => {
  const node = el('button',text,cls);
  node.type = 'button';
  node.addEventListener('click',fn);
  return node;
};
let catalog = [];
let shade;
let category = 'All';
let toastTimer;
let pending;
let submitting = false;
let bag = {};
let completedOrder;
try {
  const stored = JSON.parse(localStorage.getItem('mymy-bag') || '{}');
  bag = Object.fromEntries(Object.entries(stored).filter(([,quantity]) => Number.isInteger(quantity) && quantity > 0 && quantity <= 10));
} catch {}
const dialog = $('#bag-dialog');
const checkout = $('#checkout');
const status = $('#order-status');
const mirror = createMirror($);

function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; },2500);
}
function change(id, amount) {
  if (submitting) return;
  completedOrder = undefined;
  const quantity = (bag[id] || 0) + amount;
  if (quantity > 10) return notify('You can add up to 10 of each shade.');
  if (quantity < 1) delete bag[id];
  else bag[id] = quantity;
  try { localStorage.setItem('mymy-bag',JSON.stringify(bag)); } catch {}
  status.textContent = '';
  renderBag();
  if (amount > 0 && !dialog.open) notify('Added to your bag.');
}
function renderBag() {
  const rows = catalog.filter(product => bag[product.id]);
  const container = $('#bag-items');
  container.replaceChildren();
  $('#bag-count').textContent = rows.reduce((sum,p) => sum + bag[p.id],0);
  const activeTotal = rows.reduce((sum,p) => sum + p.price * bag[p.id],0);
  $('#total').textContent = money(completedOrder?.total ?? activeTotal);
  checkout.hidden = !rows.length;
  if (!rows.length) {
    if (completedOrder) {
      container.append(el('p','You bought: ' + completedOrder.items.join(', ') + '.'));
      status.textContent = 'Your total: ' + money(completedOrder.total) + ' · Cash-on-delivery order saved. Reference ' + completedOrder.reference + '.';
    } else container.append(el('p','Your bag is empty.'));
  }
  for (const product of rows) {
    const row = el('div','','bag-row');
    const title = el('div');
    title.append(el('strong',product.name),el('small',product.shade + ' · ' + money(product.price)));
    const controls = el('div','','qty');
    const less = button('−','',()=>change(product.id,-1));
    const more = button('+','',()=>change(product.id,1));
    less.setAttribute('aria-label','Remove one ' + product.name);
    more.setAttribute('aria-label','Add one ' + product.name);
    less.disabled = submitting;
    more.disabled = submitting || bag[product.id] >= 10;
    controls.append(less,el('span',String(bag[product.id])),more);
    row.append(title,controls);
    container.append(row);
  }
}
function selectShade(product) {
  shade = product;
  mirror.setShade(product.color);
  $('#shade-name').textContent = product.name + ' · ' + product.shade;
  $('#shade-note').textContent = product.tone + ' · ' + product.finish;
  $('#add-shade').disabled = false;
  for (const swatch of $('#swatches').children) swatch.setAttribute('aria-pressed', String(swatch.dataset.id === product.id));
}
function tryProduct(product) {
  selectShade(product);
  location.hash = 'studio';
  $('#studio').scrollIntoView();
  $('#swatches').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
}
function productImage(product) {
  const image = el('img');
  image.loading = 'lazy';
  image.src = '/assets/' + product.id + '.jpg';
  image.alt = product.name + ' · ' + product.shade;
  return image;
}
function showProduct(product) {
  const details = $('#product-dialog');
  const copy = el('div','','product-detail-copy');
  const actions = el('div','','actions');
  const feedback = el('p');
  feedback.setAttribute('role','status');
  actions.append(button('Add to bag','button solid',()=>{
    const previous = bag[product.id] || 0;
    change(product.id,1);
    feedback.textContent = bag[product.id] > previous ? 'Added to your bag.' : 'Your bag already has the maximum quantity or is checking out.';
  }));
  if (product.category === 'Lips') actions.append(button('Try this shade','button outline',()=>{
    details.close();
    tryProduct(product);
  }));
  $('#product-dialog-title').textContent = product.name;
  copy.append(el('p',product.category + ' · ' + product.finish,'eyebrow'),
    el('strong',product.shade + ' · ' + product.tone),el('p',product.description),
    el('p',money(product.price)),actions,feedback);
  $('#product-dialog-content').replaceChildren(productImage(product),copy);
  details.showModal();
}
function renderProducts() {
  const query = $('#search').value.trim().toLowerCase();
  const filtered = catalog.filter(p => (category === 'All' || p.category === category || (category === 'Makeup' && !['Skincare','Sets'].includes(p.category))) &&
    [p.name,p.shade,p.category,p.finish,p.tone].some(value => value.toLowerCase().includes(query)));
  const sort = $('#sort').value;
  if (sort === 'name') filtered.sort((a,b)=>a.name.localeCompare(b.name));
  if (sort === 'price-up') filtered.sort((a,b)=>a.price-b.price);
  if (sort === 'price-down') filtered.sort((a,b)=>b.price-a.price);
  const grid = $('#products');
  grid.replaceChildren();
  if (!filtered.length) grid.append(el('p','No products match that search.'));
  for (const product of filtered) {
    const card = el('article','','card');
    const artwork = button('','product-image',()=>showProduct(product));
    artwork.setAttribute('aria-label','View ' + product.name);
    artwork.append(productImage(product));
    const copy = el('div','','product-copy');
    const meta = el('div','','product-meta');
    meta.append(el('span',product.category + ' · ' + product.finish),el('span',money(product.price)));
    const details = el('p',product.shade + ' · ' + product.description);
    const dot = el('span','','color-dot');
    dot.style.backgroundColor = product.color;
    details.prepend(dot);
    const actions = el('div','','card-actions');
    actions.append(button('Add to bag','button solid',()=>change(product.id,1)));
    if (product.category === 'Lips') actions.append(button('Try it on','button outline',()=>tryProduct(product)));
    const title = el('h3');
    title.append(button(product.name,'text-action',()=>showProduct(product)));
    copy.append(meta,title,details,actions);
    card.append(artwork,copy);
    grid.append(card);
  }
}

function selectCategory(next) {
  category = next;
  for (const filter of $('#filters').children) filter.setAttribute('aria-pressed',String(filter.dataset.category === next));
  $('#collection-description').textContent = next === 'All' ? 'Explore the complete collection.' : 'Browsing ' + next.toLowerCase() + '.';
  if (catalog.length) renderProducts();
}
setupEditorial($,next=>{
  if (next !== category) $('#search').value = '';
  selectCategory(next);
});
$('#filters').addEventListener('click',event=>{
  const target = event.target.closest('button[data-category]');
  if (!target) return;
  selectCategory(target.dataset.category);
  history.replaceState(null,'','#collection/' + categorySlug(category));
});
$('#sort').addEventListener('change',()=>{ if (catalog.length) renderProducts(); });
$('#search').addEventListener('input',()=>{ if (catalog.length) renderProducts(); });
$('#bag-button').onclick = () => { renderBag(); dialog.showModal(); };
$('#close-bag').onclick = () => dialog.close();
$('#add-shade').onclick = () => { if (shade) change(shade.id,1); };
checkout.addEventListener('submit',async event=>{
  event.preventDefault();
  if (submitting) return;
  const data = Object.fromEntries(new FormData(checkout));
    data.payment_method = 'cod';
  data.items = catalog.filter(p=>bag[p.id]).map(p=>({id:p.id,quantity:bag[p.id]}));
  const serialized = JSON.stringify(data);
  if (pending?.details !== serialized) pending = {details:serialized,id:crypto.randomUUID()};
  data.id = pending.id;
  const submit = checkout.querySelector('[type=submit]');
  submitting = true;
  renderBag();
  submit.disabled = true;
  status.textContent = 'Saving your order…';
  try {
    const response = await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Order could not be saved.');
    completedOrder = {
      items: data.items.map(item => catalog.find(product => product.id === item.id)?.name || item.id),
      total: result.total,
      reference: result.id.slice(0,8).toUpperCase()
    };
    bag = {};
    try { localStorage.removeItem('mymy-bag'); } catch {}
    checkout.reset();
    pending = undefined;
    status.textContent = 'Your total: ' + money(result.total) + ' · Cash-on-delivery order saved. Reference ' + completedOrder.reference + '.';
  } catch (error) {
    status.textContent = error.message === 'Failed to fetch' ? 'Connection interrupted. Try placing the order again.' : error.message;
  } finally {
    submitting = false;
    submit.disabled = false;
    renderBag();
  }
});
const hero = $('.hero');
if (matchMedia('(pointer:fine) and (prefers-reduced-motion:no-preference)').matches) {
  hero.addEventListener('pointermove',event=>{
    const bounds = hero.getBoundingClientRect();
    hero.style.setProperty('--mx',((event.clientX-bounds.left)/bounds.width-.5)*14+'px');
    hero.style.setProperty('--my',((event.clientY-bounds.top)/bounds.height-.5)*14+'px');
  });
  hero.addEventListener('pointerleave',()=>{
    hero.style.removeProperty('--mx');
    hero.style.removeProperty('--my');
  });
}

async function loadCatalog() {
  try {
    const response = await fetch('/api/products');
    if (!response.ok) throw new Error();
    ({products:catalog} = await response.json());
    renderProducts();
    renderBag();
    const lipsticks = catalog.filter(p=>p.category === 'Lips');
    for (const product of lipsticks) {
      const swatch = button('','swatch',()=>selectShade(product));
      swatch.dataset.id = product.id;
      swatch.title = product.name + ' · ' + product.shade;
      swatch.setAttribute('aria-label',swatch.title);
      swatch.style.setProperty('--shade',product.color);
      $('#swatches').append(swatch);
    }
    if (lipsticks.length) selectShade(lipsticks[0]);
  } catch {
    $('#products').replaceChildren(el('p','The collection could not load.'),button('Try again','button outline',loadCatalog));
  }
}
loadCatalog();
