import { SIZE, layerFile } from './model.mjs';

export async function loadImage(url) {
  const img = new Image();
  img.decoding = 'async';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('无法打开图片'));
    img.src = url;
  });
  return img;
}

// One compositing path for preview, design thumbnails, long-press and full-size exports.
export function draw(canvas, image, crop, style, layers, state, assets) {
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / SIZE;
  const [x,y,w,h] = style.photo;
  const s = w * crop.zoom / Math.min(image.naturalWidth,image.naturalHeight);
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,SIZE,SIZE);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x,y,w,h);
  ctx.clip();
  ctx.translate(x+w*(.5+crop.x), y+h*(.5+crop.y));
  ctx.rotate(crop.turns * Math.PI/2);
  ctx.scale(s,s);
  ctx.drawImage(image, -image.naturalWidth/2, -image.naturalHeight/2);
  ctx.restore();
  for (const id of style.stack) {
    if (state[id]) ctx.drawImage(assets.get(layerFile(layers[id],state)),0,0,SIZE,SIZE);
  }
}

// Hit-test painted pixels only. Transparent areas always belong to the photo.
const hit = document.createElement('canvas');
hit.width=hit.height=1;
const probe = hit.getContext('2d',{willReadFrequently:true});
export function pickLayer(style, layers, state, assets, x, y) {
  for (const key of [...style.stack].reverse()) {
    if (!state[key] || !style.controls.includes(key)) continue;
    const layer = assets.get(layerFile(layers[key],state));
    probe.clearRect(0,0,1,1);
    probe.drawImage(layer,Math.floor(x*layer.naturalWidth),Math.floor(y*layer.naturalHeight),1,1,0,0,1,1);
    if (probe.getImageData(0,0,1,1).data[3]>55) return key;
  }
}
