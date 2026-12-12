import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,writeFileSync,rmSync,cpSync,mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { defaults,layerFile,toggle,validateTheme,constrain,freshCrop } from '../studio/model.mjs';

const json = p => JSON.parse(readFileSync(p,'utf8'));
const old = json('2025/theme.json');
const current = json('2026/theme.json');

test('切换 2025 气泡时自动显示对应人物，隐藏人物时转交气泡', () => {
  const {layers,styles:[style]} = old;
  let state = defaults(layers,style);
  const flip = key => { state = toggle(layers,style,state,key); };
  flip('right');
  flip('rightTag');
  assert.deepEqual([state.right,state.leftTag,state.rightTag],[true,false,true]);
  flip('right');
  assert.deepEqual([state.right,state.leftTag,state.rightTag],[false,true,false]);
  flip('left');
  assert.equal(state.leftTag||state.rightTag,false);
});
test('两款 2025 外框在标语关闭时切换到闭合版本',()=>{
  for (const s of old.styles) {
    const state = defaults(old.layers,s);
    const edge = old.layers[s.stack[0]];
    assert.equal(layerFile(edge,state),'1-open-'+s.id+'.webp');
    assert.equal(layerFile(edge,toggle(old.layers,s,state,'slogan')),'1-closed-'+s.id+'.webp');
  }
});
test('2026 的两套装饰互相独立，锁定画框不受开关影响',()=>{
  const {layers,styles:[a,b]}=current;
  const state = defaults(layers,a);
  assert.equal(toggle(layers,a,state,'frame'),state);
  assert.equal(toggle(layers,a,state,'buildings'),state);
  assert.equal(toggle(layers,a,state,'clover').clover,false);
  assert.deepEqual(b.photo,[88,87,850,850]);
  assert.equal(defaults(layers,b).clover,undefined);
});
test('长方形照片在四种旋转角度、不同缩放和拖动下均覆盖可见区域',()=>{
  for (const [w,h] of [[2000,1000],[1000,2000],[1024,1024]]) {
    for (const turns of [0,1,2,3]) for (const zoom of [.5,1,1.25,4,8]) {
      const image = {naturalWidth:w,naturalHeight:h};
      const crop = constrain({...freshCrop(),turns,zoom,x:99,y:-99},image);
      const k = Math.min(4,Math.max(1,zoom))/Math.min(w,h);
      assert.equal(crop.zoom,Math.min(4,Math.max(1,zoom)));
      assert.equal(crop.x,((turns%2?h:w)*k-1)/2);
      assert.equal(Math.abs(crop.y),((turns%2?w:h)*k-1)/2);
    }
  }
});
test('年度配置拒绝错误引用、重复样式、越界裁剪、循环依赖和互斥冲突',()=>{
  for (const change of [
    t=>t.styles[0].controls.push('missing'),
    t=>t.styles[0].photo[0]=1,
    t=>t.styles.push(t.styles[0]),
    t=>t.layers.left.requires='leftTag',
    t=>t.layers.rightTag.on=true,
    t=>t.layers.edge.alternate.whenOff='missing',
    t=>t.layers.left.file='../right.png'
  ]) {
    const t = structuredClone(old);
    change(t);
    assert.throws(()=>validateTheme(t,t.year));
  }
});

test('在独立临时目录演练新建、校验、发布与切回，不触碰网站目录', t=>{
  const temp=mkdtempSync(join(tmpdir(),'gkavatar-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const at = name=>join(temp,name);
  const run=(...args)=>spawnSync(process.execPath,['tools/edition.mjs',...args],{cwd:temp,encoding:'utf8'});
  for(const file of ['tools/edition.mjs','studio/model.mjs','2026/theme.json','2026/index.html','2026/cover'])
    cpSync(file,at(file),{recursive:true});
  writeFileSync(at('editions.json'),JSON.stringify({current:'2026',years:['2026']}));
  const newYear=run('new','2027');
  assert.equal(newYear.status,0,newYear.stderr);
  assert.deepEqual(json(at('editions.json')),{current:'2026',years:['2026'],drafts:['2027']});
  assert.equal(json(at('2027/theme.json')).analytics,undefined);
  assert.equal(run('new','2027').status,1);
  assert.equal(run('use','../../').status,1);
  const name='cover/frame.webp';
  const original=readFileSync(at('2027/'+name));
  const bad=Buffer.from(original);
  bad[21]=0; // VP8L width intentionally invalid.
  writeFileSync(at('2027/'+name),bad);
  assert.equal(run('use','2027').status,1);
  assert.equal(json(at('editions.json')).current,'2026');
  rmSync(at('2027/'+name));
  assert.equal(run('check').status,1);
  writeFileSync(at('2027/'+name),original);
  assert.equal(run('use','2027').status,0);
  assert.deepEqual(json(at('editions.json')),{current:'2027',years:['2027','2026']});
  assert.equal(run('use','2026').status,0);
  assert.equal(json(at('editions.json')).current,'2026');
});
