const collections = {
  Lips: ['hero','Rosewood, cherry, and fig in satin and matte.'],
  Eyes: ['dune-quad','Burnished shadows and a soft black mascara.'],
  Cheeks: ['sun-flush','Cream color in a warm copper rose.'],
  Face: ['soft-focus','Champagne bronze for the high points of the face.'],
  Skincare: ['amber-serum','An evening ritual in three steps: cleanse, hydrate, moisturize.'],
  Sets: ['evening-duo','Two full-size skincare essentials in one set.']
};
export const categorySlug = name => name.toLowerCase();

export function setupEditorial($, onCategory) {
  const index = $('#category-index');
  const image = $('#category-image');
  const shop = $('#shop-category');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  index.addEventListener('click',event=>{
    const selected = event.target.closest('button[data-category]');
    if (!selected || selected.getAttribute('aria-pressed') === 'true') return;
    const name = selected.dataset.category;
    const [asset,description] = collections[name];
    for (const item of index.children) item.setAttribute('aria-pressed',String(item === selected));
    image.src = '/assets/' + asset + '.jpg';
    const frame = image.parentElement;
    frame.classList.remove('is-entering');
    requestAnimationFrame(()=>requestAnimationFrame(()=>frame.classList.add('is-entering')));
    $('#category-title').textContent = name;
    $('#category-description').textContent = description;
    shop.dataset.shopCategory = name;
    shop.href = '#collection/' + categorySlug(name);
    shop.textContent = 'Shop ' + name.toLowerCase();
  });

  function route() {
    const hash = location.hash;
    if (!hash.startsWith('#collection')) return;
    const slug = hash.split('/')[1] || 'all';
    const category = ['All','Makeup',...Object.keys(collections)].find(name=>categorySlug(name) === slug);
    if (!category) return;
    onCategory(category);
    $('#collection').scrollIntoView({behavior:reduced.matches ? 'instant' : 'smooth'});
  }
  window.addEventListener('hashchange',route);
  document.addEventListener('click',event=>{
    const link = event.target.closest('[data-shop-category]');
    if (link?.hash === location.hash) route();
  });
  route();

  if (!reduced.matches && 'IntersectionObserver' in window) {
    document.body.classList.add('motion-ready');
    const observer = new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      }
    },{threshold:.07});
    document.querySelectorAll('[data-reveal]').forEach(element=>observer.observe(element));
  }

  document.querySelectorAll('[data-story]').forEach(control => {
    control.addEventListener('click', () => {
      location.hash = '#collection/' + categorySlug(control.dataset.story);
    });
  });
  if (!reduced.matches) {
    const story = document.querySelector('.motion-story');
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const bounds = story.getBoundingClientRect();
        const offset = Math.max(-25, Math.min(25, (innerHeight / 2 - (bounds.top + bounds.height / 2)) * .07));
        story.style.setProperty('--story-scroll', offset + 'px');
        ticking = false;
      });
    }, {passive:true});
  }
  const reel = $('#campaign-dialog');
  const chapters = [
    ['The collection','ritual-hero','Color and care at golden hour.'],
    ['Makeup','hero','Warm bronze and rich pigments.'],
    ['Skincare','evening-duo','The last step of the day.']
  ];
  const play = $('#campaign-play');
  const progress = $('#campaign-progress');
  let chapter = 0;
  let timer;
  let elapsed = 0;
  let playing = false;

  function display(index) {
    chapter = index;
    elapsed = 0;
    const [,asset,caption] = chapters[index];
    const screen = $('#campaign-screen');
    screen.style.backgroundImage = "url('/assets/" + asset + ".jpg')";
    if (!reduced.matches) {
      screen.getAnimations().forEach(animation=>animation.cancel());
      screen.animate([{opacity:.48,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],{duration:640,easing:'ease-out'});
    }
    $('#campaign-caption').textContent = caption;
    progress.value = chapter;
  }
  function toggle(active) {
    clearInterval(timer);
    playing = active;
    play.textContent = active ? 'Pause' : 'Play';
    if (!active) return;
    timer = setInterval(()=>{
      elapsed += 100;
      progress.value = chapter + elapsed / 4500;
      if (elapsed < 4500) return;
      if (chapter + 1 < chapters.length) display(chapter + 1);
      else reel.close();
    },100);
  }
  const visitKey = 'mymy-intro-seen';
  let firstVisit = true;
  try { firstVisit = localStorage.getItem(visitKey) !== 'yes'; }
  catch {
    try { firstVisit = sessionStorage.getItem(visitKey) !== 'yes'; } catch {}
  }
  if (firstVisit) {
    display(0);
    reel.showModal();
    try { localStorage.setItem(visitKey,'yes'); }
    catch {
      try { sessionStorage.setItem(visitKey,'yes'); } catch {}
    }
    toggle(!reduced.matches);
  }
  play.onclick = ()=>toggle(!playing);
  reel.addEventListener('close',()=>toggle(false));
  document.querySelectorAll('dialog [data-close]').forEach(control=>{
    control.addEventListener('click',()=>control.closest('dialog').close());
  });
}
