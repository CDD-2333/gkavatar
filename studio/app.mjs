import { SIZE, defaults, toggle, validateTheme, constrain, freshCrop } from './model.mjs';
import { draw, loadImage, pickLayer } from './render.mjs';
import { icon } from './icons.mjs';

const $ = sel => document.querySelector(sel);
const canvas = $('#avatar'), modal = $('#modal'), loading = $('#loading');
const demo = '/studio/assets/demo.webp';
let catalog, theme, assets, photo, style, states;
let crop = freshCrop(), editionRequest = 0, fileRequest = 0, fitFrame, toastTimer;
const state = () => states.get(style.id);

for (const slot of document.querySelectorAll('i[data-icon]')) slot.outerHTML = icon(slot.dataset.icon);
function make(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function notice(text) {
  const el = $('#notice');
  el.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.textContent = '', 3000);
}
async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url);
  return res.json();
}
function paint(thumbs = false) {
  if (!style || !photo) return;
  draw(canvas, photo, crop, style, theme.layers, state(), assets);
  if (thumbs) {
    const previews = $('#styles').querySelectorAll('canvas');
    theme.styles.forEach((s, i) => draw(previews[i], photo, crop, s, theme.layers, defaults(theme.layers,s), assets));
  }
}
function adjust(update, thumbs = true) {
  if (!photo) return;
  crop = constrain({ ...crop, ...update }, photo);
  $('#zoom').value = crop.zoom;
  $('#zoom').setAttribute('aria-valuetext', Math.round(crop.zoom*100)+'%');
  $('#zoom').style.setProperty('--pos', ((crop.zoom-1)/3*100)+'%');
  $('#minus').disabled = crop.zoom <= 1;
  $('#plus').disabled = crop.zoom >= 4;
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(() => paint(thumbs));
}

function syncControls() {
  for (const btn of $('#layers').children) btn.setAttribute('aria-pressed', state()[btn.dataset.id]);
  $('#all').textContent = style.controls.some(k=>state()[k]) ? '全部隐藏' :
    style.controls.some(k=>theme.layers[k].exclusive) ? '恢复默认' : '全部显示';
  paint();
}
function flip(id) {
  states.set(style.id, toggle(theme.layers, style, state(), id));
  syncControls();
}
$('#all').onclick = () => {
  if (!style) return;
  let next = state();
  if (style.controls.some(k=>next[k])) {
    // Hide dependent layers first so moving a speech bubble cannot reactivate it.
    const order = [...style.controls].sort((a,b) => !!theme.layers[b].requires - !!theme.layers[a].requires);
    for (const k of order) if (next[k]) next = toggle(theme.layers,style,next,k);
  } else if (style.controls.some(k=>theme.layers[k].exclusive)) {
    next = defaults(theme.layers,style);
  } else {
    for (const k of style.controls) if (!next[k]) next = toggle(theme.layers,style,next,k);
  }
  states.set(style.id, next);
  syncControls();
};
function choose(next) {
  style = next;
  for (const btn of $('#styles').children) btn.setAttribute('aria-pressed',btn.dataset.id===style.id);
  $('#decor').hidden = !style.controls.length;
  $('#layers').replaceChildren(...style.controls.map(key => {
    const btn = make('button');
    btn.dataset.id = key;
    btn.innerHTML = '<span class="tick">'+icon('check')+'</span>';
    btn.append(theme.layers[key].label);
    btn.onclick = () => flip(key);
    return btn;
  }));
  syncControls();
}
function buildOptions() {
  states = new Map(theme.styles.map(s => [s.id, defaults(theme.layers,s)]));
  $('#styles').replaceChildren(...theme.styles.map(s => {
    const btn = make('button');
    btn.dataset.id = s.id;
    const thumb = make('canvas');
    thumb.width = thumb.height = 160;
    thumb.setAttribute('aria-hidden','true');
    btn.append(thumb,make('span',s.name));
    btn.insertAdjacentHTML('beforeend','<span class="selected">'+icon('check')+'</span>');
    btn.onclick = () => choose(s);
    return btn;
  }));
  choose(theme.styles[0]);
  adjust({});
}

// Load a complete edition atomically. Late requests never replace a newer choice.
function menu(open) {
  $('#years').hidden = !open;
  $('#year').setAttribute('aria-expanded', open);
}
$('#year').onclick = () => menu($('#years').hidden);
document.addEventListener('click', e => { if (!e.target.closest('#switcher')) menu(false); });
$('#switcher').addEventListener('focusout', e => {
  if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) menu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#years').hidden) { menu(false); $('#year').focus(); }
});
function buildMenu(year) {
  $('#year span').textContent = year+' 届';
  $('#years').replaceChildren(...catalog.years.map(y => {
    const btn = make('button',y+' 届');
    btn.setAttribute('aria-current',year === y);
    if (year===y) btn.insertAdjacentHTML('beforeend',icon('check'));
    btn.onclick = () => {
      menu(false);
      $('#year').focus();
      if (year===y && loading.hidden) return;
      const url = new URL(location.href);
      url.searchParams.set('year',y);
      history.pushState(null,'',url);
      enter();
    };
    return btn;
  }),...(catalog.archive || []).map(a => {
    const link = make('a',a.label+' ↗');
    link.href = a.url;
    link.target = '_blank';
    link.rel = 'noopener';
    return link;
  }));
  $('#year').disabled = false;
}
async function enter() {
  const token = ++editionRequest;
  loading.hidden = false;
  loading.textContent = '正在加载头像框…';
  $('#save').disabled = true;
  $('#styles').inert = $('#decor').inert = true;
  try {
    catalog ??= await getJSON('/editions.json');
    if (token !== editionRequest) return;
    const param = new URLSearchParams(location.search).get('year');
    const draft = catalog.drafts?.includes(param);
    const year = draft || catalog.years.includes(param) ? param : catalog.current;
    buildMenu(year);
    if (draft) $('#year span').textContent = year+' 预览';
    const t = validateTheme(await getJSON(`/${year}/theme.json`), year);
    const files = new Set(Object.values(t.layers).flatMap(l => [l.file,l.alternate?.file]).filter(Boolean));
    const [loaded, sample] = await Promise.all([
      Promise.all([...files].map(async f => [f,await loadImage(`/${year}/cover/${encodeURIComponent(f)}`)])),
      photo || loadImage(demo)
    ]);
    if (token !== editionRequest) return;
    photo ??= sample;
    theme = t;
    assets = new Map(loaded);
    document.documentElement.style.setProperty('--red', t.accent);
    document.documentElement.style.setProperty('--tint', t.tint);
    document.title = `${year} 高考加油头像生成器 · RDFZ`;
    $('#greeting').textContent = t.greeting.replaceAll('{year}',year);
    buildOptions();
    loading.hidden = true;
    $('#save').disabled = false;
    $('#styles').inert = $('#decor').inert = false;
    if (!draft) enableStats(t.analytics);
  } catch (error) {
    if (token !== editionRequest) return;
    console.error(error);
    loading.textContent = '头像框加载失败';
    const retry = make('button','重新加载');
    retry.onclick = enter;
    loading.append(retry);
  }
}
window.addEventListener('popstate',enter);

// Accept only browser-decodable raster photos, keeping the last good one on errors.
async function usePhoto(file) {
  if (!file || modal.open) return;
  const token = ++fileRequest;
  if (!/^image\/(jpeg|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.type))
    return notice('请选择 JPG、PNG 或 WebP 等图片');
  if (file.size > 20*1024*1024) return notice('图片超过 20 MB，请先压缩');
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    if (token !== fileRequest) return;
    if (Math.min(img.naturalWidth,img.naturalHeight)<64) return notice('请使用宽高至少 64 像素的图片');
    photo = img;
    adjust(freshCrop());
    $('#uploadText').textContent = '更换头像';
    $('#limit').textContent = '拖动预览图调整位置，可缩放、旋转';
    if (matchMedia('(max-width: 760px)').matches) $('.preview').scrollIntoView({block:'nearest'});
  } catch {
    if (token===fileRequest) notice('无法读取图片，请转换为 JPG 或 PNG 后重试');
  } finally { URL.revokeObjectURL(url); }
}
$('#upload').onclick = () => $('#file').click();
$('#file').onchange = e => {
  usePhoto(e.target.files[0]);
  e.target.value = '';
};
document.addEventListener('paste', e => usePhoto(e.clipboardData.files[0]));
document.addEventListener('dragover', e => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  $('#upload').classList.add('over');
});
document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#upload').classList.remove('over'); });
document.addEventListener('drop', e => {
  e.preventDefault();
  $('#upload').classList.remove('over');
  usePhoto(e.dataTransfer.files[0]);
});

$('#zoom').oninput = e => adjust({zoom:e.target.valueAsNumber});
$('#minus').onclick = () => adjust({zoom:crop.zoom-.15});
$('#plus').onclick = () => adjust({zoom:crop.zoom+.15});
$('#rotate').onclick = () => adjust({turns:(crop.turns+1)%4,x:-crop.y,y:crop.x});
$('#reset').onclick = () => adjust(freshCrop());
$('#round').onclick = e => {
  const active = $('#art').classList.toggle('round');
  e.currentTarget.setAttribute('aria-pressed',active);
  notice(active ? '圆形预览，保存时保留完整方图' : '已恢复方形预览');
};
canvas.onkeydown = e => {
  const move = { ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1] }[e.key];
  if (!move) return;
  e.preventDefault();
  const step = e.shiftKey ? .05 : .01;
  adjust({x:crop.x+step*move[0],y:crop.y+step*move[1]});
};

const pointers = new Map();
let gesture, tap;
function measure() {
  const [a,b=a] = pointers.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,dist:Math.hypot(b.x-a.x,b.y-a.y),crop};
}
canvas.onpointerdown = e => {
  if (!style || !loading.hidden || e.button !== 0 || pointers.size>=2) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  gesture = measure();
  tap = pointers.size===1;
};
canvas.onpointermove = e => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const pos = measure(), dx = pos.x-gesture.x, dy = pos.y-gesture.y;
  if (tap && Math.hypot(dx,dy)<4) return;
  tap = false;
  const unit = canvas.getBoundingClientRect().width * style.photo[2] / SIZE;
  const factor = gesture.dist ? pos.dist/gesture.dist : 1;
  adjust({x:gesture.crop.x+dx/unit, y:gesture.crop.y+dy/unit, zoom:gesture.crop.zoom*factor}, false);
};
canvas.onlostpointercapture = canvas.onpointercancel = canvas.onpointerup = e => {
  if (!pointers.delete(e.pointerId)) return;
  if (tap && e.type==='pointerup') {
    const r = canvas.getBoundingClientRect();
    const key = pickLayer(style,theme.layers,state(),assets,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    if (key) flip(key);
    else if (crop.zoom===1 && photo.naturalWidth===photo.naturalHeight) notice('先放大头像，再拖动调整位置');
  }
  tap = false;
  if (pointers.size) gesture = measure();
  else paint(true);
};

function show(title, ...nodes) {
  $('#modal-title').textContent = title;
  $('#content').replaceChildren(...nodes);
  modal.showModal();
}
$('#close').onclick = () => modal.close();
modal.addEventListener('click', e => {
  if (e.target!==modal) return;
  const r = modal.getBoundingClientRect();
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) modal.close();
});
modal.onclose = () => $('#content').replaceChildren();
$('#help').onclick = () => show('使用说明',
  make('h3','1　选一张照片'),
  make('p','点击上传，或直接拖入、粘贴图片。拖动头像调整位置，用滑杆或双指缩放。选中预览后，也可以用方向键微调。'),
  make('h3','2　搭配头像框'),
  make('p','选择样式，点击装饰开关或预览中的图案即可隐藏装饰。顶部可以切换届别，你的照片和裁剪位置会保留。'),
  make('h3','3　保存头像'),
  make('p','预览区最右侧按钮可查看圆形效果。生成后下载或长按保存图片，导出始终为 1024 × 1024 的方图。')
);
$('[data-info="credits"]').onclick = () => {
  if (!theme) return notice('请先加载头像框');
  const credits = theme.credits;
  const links = make('p');
  for (const address of credits.contact) {
    const a = make('a',address);
    a.href = 'mailto:'+address;
    links.append(a,make('br'));
  }
  show(theme.year+' 届 · 关于项目',
    make('p','美术设计　'+credits.art),make('p','程序开发　'+credits.code),
    make('p','示例头像由 AI 生成，头像框与装饰沿用本届原画。标题使用站酷快乐体。'),
    make('h3','联系我们'),make('p','欢迎同学、校友加入高考加油头像项目组！'),links);
};
$('[data-info="policy"]').onclick = () => show('隐私说明',
  make('p','头像的读取、裁剪、合成和导出在本机完成。我们不会上传你的照片和文件名，也不会把照片存入浏览器的本地存储。刷新或关闭页面会清空编辑状态。'),
  make('p','部分届别使用 KEEER 的 Umami 服务统计访问和生成次数。你可以在浏览器中启用“请勿跟踪”来停用统计。'),
  make('p','本项目不面向欧盟地区用户开放。'));
$('#save').onclick = () => {
  paint();
  const img = make('img',null,'result');
  img.alt = '生成的高考加油头像，长按可保存';
  img.src = canvas.toDataURL('image/png');
  const actions = make('div',null,'downloads');
  for (const format of ['PNG','JPG']) {
    const a = make('a',null,'action');
    a.innerHTML = icon('download')+'下载 '+format;
    a.href = format==='PNG' ? img.src : canvas.toDataURL('image/jpeg',.96);
    a.download = `RDFZ-${theme.year}-${style.id}.${format.toLowerCase()}`;
    actions.append(a);
  }
  const back = make('button','继续编辑','back');
  back.onclick = () => modal.close();
  show('头像已生成',img,make('p','1024 × 1024 像素 · 手机可长按图片保存','result-note'),actions,back);
  if (theme.analytics && $('#stats')?.dataset.websiteId === theme.analytics) {
    if (typeof window.umami==='function') window.umami('save-'+style.id);
    else window.umami?.track?.('save-'+style.id);
  }
};

function enableStats(id) {
  if (!id || navigator.doNotTrack==='1' || $('#stats') || ['localhost','127.0.0.1'].includes(location.hostname)) return;
  const script = make('script');
  script.id = 'stats';
  script.async = true;
  Object.assign(script.dataset,{websiteId:id,cache:'',doNotTrack:''});
  script.src = 'https://umami.keeer.net/umami.js';
  document.head.append(script);
}
enter();
