// Node 20+, no packages. Run from the repository root.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { validateTheme, SIZE } from '../studio/model.mjs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const write = (path,data) => writeFileSync(path, JSON.stringify(data,null,2)+'\n', {flag:'wx'});
const valid = y => typeof y === 'string' && /^\d{4}$/.test(y);
const files = t => new Set(Object.values(t.layers).flatMap(l => [l.file,l.alternate?.file]).filter(Boolean));

function dimensions(path) {
  const b = readFileSync(path);
  if (b.length < 30) throw new Error(path+' 文件太短');
  if (/\.png$/i.test(path) && b.subarray(0,8).toString('hex')==='89504e470d0a1a0a' &&
      b.toString('ascii',12,16)==='IHDR') return [b.readUInt32BE(16),b.readUInt32BE(20)];
  if (/\.webp$/i.test(path) && b.toString('ascii',0,4)==='RIFF' && b.toString('ascii',8,12)==='WEBP' &&
      b.readUInt32LE(4)+8<=b.length) {
    switch(b.toString('ascii',12,16)) {
      case 'VP8X': return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
      case 'VP8L': {
        const bits = b.readUInt32LE(21);
        return [(bits & 16383)+1,((bits>>>14)&16383)+1];
      }
      case 'VP8 ': return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
    }
  }
  throw new Error(path+' 不是有效的 PNG 或 WebP 文件头');
}

function checkYear(year) {
  const t = validateTheme(read(year+'/theme.json'),year);
  const entry = readFileSync(year+'/index.html','utf8');
  if (!entry.includes('?year='+year) || !entry.includes(`set('year','${year}')`))
    throw new Error(year+' 年度入口没有指向对应届别');
  const list = files(t);
  for (const name of list) {
    const path = join(year,'cover',name);
    const [w,h] = dimensions(path);
    if (w!==SIZE || h!==SIZE) throw new Error(`${path} 实际为 ${w}×${h}，要求 ${SIZE}×${SIZE}`);
  }
  console.log(`✓ ${year} · ${t.styles.length} 款 · ${list.size} 张素材`);
  return t;
}

function checkCatalog(c) {
  const years = [...c.years, ...(c.drafts ?? [])];
  if (!c.years.includes(c.current) || !years.every(valid) || new Set(years).size!==years.length)
    throw new Error('检查默认年份、四位年份字符串和重复项');
  if ((c.archive??[]).some(link => !link.label || !/^https:\/\//.test(link.url))) throw new Error('历年外部链接须使用 HTTPS');
  for (const y of years) checkYear(y);
}

function commitCatalog(c) {
  checkCatalog(c);
  const temp = 'editions.json.'+process.pid+'.tmp';
  write(temp,c);
  renameSync(temp, 'editions.json');
}
function main([command='check',year,from]) {
  const c = read('editions.json');
  if (command==='check') {
    checkCatalog(c);
    console.log('首页默认 '+c.current+' 届');
    return;
  }
  if (!valid(year)) throw new Error('请输入四位年份');
  if (command==='new') {
    checkCatalog(c);
    if (existsSync(year)) throw new Error(year+' 目录已存在，未覆盖任何文件');
    from ??= c.current;
    if (!c.years.includes(from)) throw new Error('来源年份未发布');
    const t = read(from+'/theme.json');
    t.year = year;
    delete t.analytics;
    const entry = readFileSync(from+'/index.html','utf8').replaceAll(from,year);
    mkdirSync(year);
    mkdirSync(year+'/cover');
    writeFileSync(year+'/index.html',entry,{flag:'wx'});
    write(year+'/theme.json',t);
    for (const file of files(t)) copyFileSync(join(from,'cover',file),join(year,'cover',file));
    (c.drafts ??= []).push(year);
    commitCatalog(c);
    console.log(`草稿 /?year=${year} 已创建。首页仍为 ${c.current} 届。请替换封面并核对署名、届别和统计设置。`);
    return;
  }
  if (command==='use') {
    if (!c.years.includes(year) && !c.drafts?.includes(year)) throw new Error('请先新建该届');
    c.drafts = (c.drafts||[]).filter(y=>y!==year);
    if (!c.drafts.length) delete c.drafts;
    c.years = [year,...c.years.filter(y=>y!==year)];
    c.current = year;
    commitCatalog(c);
    console.log('首页已切换到 '+year+' 届。提交并部署后线上生效。');
    return;
  }
  throw new Error('用法：node tools/edition.mjs check | new YYYY [来源年份] | use YYYY');
}

try { main(process.argv.slice(2)); }
catch (err) { console.error('✗ '+err.message); process.exitCode=1; }
