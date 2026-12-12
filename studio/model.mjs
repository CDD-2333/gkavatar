// The cover art and each placement rectangle use the same 1024-unit coordinate system.
export const SIZE = 1024;
export const freshCrop = () => ({ x: 0, y: 0, zoom: 1, turns: 0 });
export const defaults = (layers, style) => Object.fromEntries(
  style.stack.map(id => [id, layers[id].on !== false])
);

export function layerFile(layer, state) {
  const alt = layer.alternate;
  return alt && !state[alt.whenOff] ? alt.file : layer.file;
}

export function toggle(layers, style, state, id) {
  if (!style.controls.includes(id)) return state;
  const next = { ...state, [id]: !state[id] };
  const def = layers[id];
  if (next[id]) {
    if (def.requires) next[def.requires] = true;
    for (const k of style.stack) {
      if (k !== id && def.exclusive && layers[k].exclusive === def.exclusive) next[k] = false;
    }
  } else {
    // If an illustrated speaker disappears, move its active bubble to another visible speaker.
    for (const k of style.stack) {
      const item = layers[k];
      if (item.requires !== id || !next[k]) continue;
      next[k] = false;
      const other = style.stack.find(key => item.exclusive && layers[key].exclusive === item.exclusive &&
        layers[key].requires && next[layers[key].requires]);
      if (other) next[other] = true;
    }
  }
  return next;
}

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
// Crop offsets are in units of the visible square. Quarter turns swap the two bounds.
export function constrain(crop, image) {
  crop.zoom = clamp(crop.zoom, 1, 4);
  const w = image.naturalWidth, h = image.naturalHeight;
  const s = crop.zoom / Math.min(w, h);
  const maxX = ((crop.turns % 2 ? h : w) * s - 1) / 2;
  const maxY = ((crop.turns % 2 ? w : h) * s - 1) / 2;
  crop.x = clamp(crop.x, -maxX, maxX);
  crop.y = clamp(crop.y, -maxY, maxY);
  return crop;
}

export function validateTheme(t, year) {
  const fail = msg => { throw new Error(year + ' · ' + msg); };
  const checkList = a => Array.isArray(a) && new Set(a).size === a.length;
  const validKey = s => typeof s === 'string' && /^[a-zA-Z0-9_-]+$/.test(s);
  if (year !== t.year || !/^\d{4}$/.test(year)) fail('年份不匹配');
  if (!/^#[\da-f]{6}$/i.test(t.accent) || !/^#[\da-f]{6}$/i.test(t.tint)) fail('主题色须为六位色值');
  if (typeof t.greeting!=='string' || !t.greeting.trim() || !t.credits?.art || !t.credits?.code ||
      !Array.isArray(t.credits.contact) || !t.credits.contact.length ||
      !t.credits.contact.every(address=>/^[^@\s]+@[^@\s]+$/.test(address))) fail('缺少祝福语或有效署名');
  if (t.analytics && !/^[0-9a-f-]{36}$/i.test(t.analytics)) fail('统计站点 ID 格式无效');
  if (!t.styles?.length || !checkList(t.styles.map(s=>s.id))) fail('款式为空或重名');
  for (const [id, l] of Object.entries(t.layers)) {
    if (!validKey(id) || !l.label || (l.on !== undefined && typeof l.on !== 'boolean')) fail('图层名称无效');
    for (const f of l.alternate ? [l.file, l.alternate.file] : [l.file]) {
      if (!/^[^/\\?#]+\.(?:webp|png)$/i.test(f)) fail('图层文件名无效 ' + id);
    }
  }
  for (const style of t.styles) {
    const {id, stack, controls, photo} = style;
    if (!validKey(id) || !style.name || !checkList(stack) || !stack.length || !checkList(controls) ||
      controls.some(k => !stack.includes(k)) || stack.some(k => !Object.hasOwn(t.layers, k))) fail(id + ' 图层引用有误');
    if (photo?.length !== 4 || !photo.every(Number.isFinite) || photo[0]<0 || photo[1]<0 ||
      photo[2] !== photo[3] || photo[2]<=0 || Math.max(photo[0],photo[1])+photo[2] > SIZE) fail(id+' 照片区域越界或非正方形');
    const groups = new Set();
    for (const k of stack) {
      const l=t.layers[k], req=l.requires;
      if (req && (!stack.includes(req) || t.layers[req].requires || t.layers[req].exclusive ||
        (l.on !== false && t.layers[req].on === false))) fail('图层依赖无效 ' + k);
      if (l.alternate && !stack.includes(l.alternate.whenOff)) fail('替代图层引用无效 ' + k);
      if (l.on !== false && l.exclusive) {
        if (groups.has(l.exclusive)) fail('互斥图层同时开启 ' + k);
        groups.add(l.exclusive);
      }
    }
  }
  return t;
}
