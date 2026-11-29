const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../blockbench/item_inspects_core.cjs');
const template = JSON.parse(fs.readFileSync(path.join(__dirname, './fixtures/template.bbmodel'), 'utf8'));
test('hash comment and random query names preserve IDs and existing resource paths', () => {
  const parsed=core.parseName('some_mod:tools/apple.v2#spin.high?random=0.5');
  assert.equal(parsed.item,'some_mod:tools/apple.v2');
  assert.equal(parsed.variant,'spin.high');
  assert.equal(parsed.weight,.5);
  assert.equal(parsed.file,'some_mod/tools/apple.v2.spin.high.random0.5.json');
  assert.equal(core.parseName('minecraft:music_disc~#spin?random=50').file,'minecraft/_patterns_/music_disc.spin.random50.json');
  assert.equal(core.parseName('minecraft:diamond_sword+minecraft:apple#spin?random=50').offhand,'minecraft:apple');
  assert.equal(core.parseName('minecraft:apple#comment?random=0').file,'minecraft/apple.json');
  assert.equal(core.parseName('minecraft:apple.spin.random50').variant,null);
  for(const name of ['minecraft:apple?random=50','minecraft:apple#spin?random=-1','minecraft:apple#spin?random=Infinity','minecraft:apple#spin?random=50&extra=1'])assert.throws(()=>core.parseName(name));
});
test('native camera uses Blockbench focal-length rules at landscape and portrait aspects', () => {
  assert.equal(core.nativeFocalLength(16/9), 10.125);
  assert.equal(core.nativeFocalLength(1), 13);
  assert.equal(core.nativeFocalLength(0.5), 6.5);
  assert.ok(Math.abs(core.nativeFocalLength(1.5) - 11.215) < 1e-12);
  assert.throws(() => core.nativeFocalLength(0));
  assert.deepEqual(template.item_inspects_preview.camera, [0,24,32.4]);
  assert.equal(template.item_inspects_preview.basis, 'blockbench_java_display');
});
test('IDs support mod namespaces, nested paths and fractional random weights', () => {
  assert.equal(core.parseName('minecraft:apple').file, 'minecraft/apple.json');
  const parsed = core.parseName('some_mod:tools/sword#spin?random=0.5');
  assert.equal(parsed.weight, 0.5);
  assert.equal(parsed.file, 'some_mod/tools/sword.spin.random0.5.json');
  for (const bad of ['../apple', 'minecraft:../apple', 'minecraft:apple#spin&random=-1', 'minecraft:apple#spin&random=Infinity', 'minecraft:apple&random=1']) assert.throws(() => core.parseName(bad));
});
test('over-100 pools normalize and normal pools preserve percent remainder', () => {
  assert.deepEqual(core.distribution([{weight: 80}, {weight: 80}, {weight: null}]), {sum: 160, total: 160, defaultWeight: 0});
  assert.equal(core.distribution([{weight: 1}]).defaultWeight, 99);
  assert.throws(() => core.distribution([{weight: Number.MAX_VALUE}, {weight: Number.MAX_VALUE}]));
});
test('exports transforms with native player hands and no embedded geometry or reference assets', () => {
  const output = core.exportProject(template);
  assert.equal(output[0].data.format, 1);
  assert.ok(!Object.hasOwn(output[0].data.hand_rig, 'cubes'));
  assert.equal(output[0].data.hand_rig.source, 'runtime_player_model');
  assert.ok(!JSON.stringify(output).includes('data:image'));
  assert.ok(!Object.hasOwn(output[0].data.rest, 'reference_pose'));
  assert.equal(output[0].data.playback.blend_out_seconds, 0);
  assert.equal(output[0].data.playback.author_returns_to_rest, true);
  assert.equal(output[0].data.preview.world_fov_independent, true);
  assert.ok(!Object.hasOwn(output[0].data.preview, 'fov'));
});
test('numeric transforms export and expressions are rejected', () => {
  const model = structuredClone(template);
  const id = model.groups.find(g => g.name === 'hand').uuid;
  model.animations[0].animators[id] = {keyframes: [{channel: 'rotation', time: 1, interpolation: 'linear', data_points: [{x: '0', y: '90', z: '0'}]}]};
  assert.deepEqual(core.exportProject(model)[0].data.tracks.right_hand.rotation[0].value, [0, 90, 0]);
  model.animations[0].animators[id].keyframes[0].data_points[0].x = 'query.life_time';
  assert.throws(() => core.exportProject(model));
});
test('hand wrapper hierarchy and inner item rotation survive export', () => {
  const model=structuredClone(template);
  const hand=model.groups.find(g=>g.name==='hand');
  const wrapper={name:'hand_ik',uuid:'hand-ik-wrapper',origin:[...hand.origin],rotation:[0,0,0]};
  model.groups.push(wrapper);
  const root=model.outliner.find(n=>n.uuid===model.groups.find(g=>g.name==='root').uuid);
  const index=root.children.findIndex(n=>(typeof n==='string'?n:n.uuid)===hand.uuid);
  root.children[index]={uuid:wrapper.uuid,children:[root.children[index]]};
  const ref=model.groups.find(g=>g.name==='minecraft:apple');
  for(const [id,y] of [[wrapper.uuid,20],[hand.uuid,30],[ref.uuid,45]]){
    model.animations[0].animators[id]={keyframes:[{channel:'rotation',time:0,interpolation:'linear',data_points:[{x:0,y,z:0}]}]};
  }
  const out=core.exportProject(model)[0].data;
  assert.equal(out.parents.right_hand,'object_'+wrapper.uuid);
  assert.deepEqual(out.tracks.right_hand.rotation[0].value,[0,30,0]);
  assert.deepEqual(out.tracks['object_'+wrapper.uuid].rotation[0].value,[0,20,0]);
  assert.equal(out.objects[0].bone,'object_'+ref.uuid);
  assert.deepEqual(out.tracks[out.objects[0].bone].rotation[0].value,[0,45,0]);
});
test('duplicate variants reject even if weights differ', () => {
  const model = structuredClone(template);
  model.animations[0].name = 'minecraft:apple#spin?random=1';
  model.animations.push({...model.animations[0], name: 'minecraft:apple#spin?random=2'});
  assert.throws(() => core.exportProject(model));
});
test('smooth curves and per-axis Bezier handles survive export', () => {
  for(const interpolation of ['catmullrom','bezier']){
    const model=structuredClone(template);
    const id=model.groups.find(g=>g.name==='item').uuid;
    model.animations[0].animators[id]={keyframes:[{time:0,channel:'rotation',interpolation,
      data_points:[{x:'0',y:'30',z:'0'}],bezier_right_time:[.2,.3,.4],bezier_right_value:[1,2,3]}]};
    const frame=core.exportProject(model)[0].data.tracks['object_'+id].rotation[0];
    assert.equal(frame.interpolation,interpolation);
    assert.deepEqual(frame.bezier_right_time,[.2,.3,.4]);
    assert.deepEqual(frame.bezier_right_value,[1,2,3]);
    assert.deepEqual(frame.bezier_left_time,[-.1,-.1,-.1]);
  }
});

function multiModel() {
  const m=structuredClone(template);
  m.groups.find(g=>g.name==='hand').name='hand';m.groups.find(g=>g.name==='offhand').name='offhand';
  const item=m.groups.find(g=>g.name==='item'),ref=m.groups.find(g=>g.name==='minecraft:apple');
  ref.name='minecraft:apple';ref.item_inspects_binding={item:ref.name,anchor:{origin:[...ref.origin],rotation:[...ref.rotation]}};
  const copy=structuredClone(item);copy.uuid='multi-item-2';copy.name='item_1';copy.origin[0]+=8;
  const ref2=structuredClone(ref);ref2.uuid='multi-ref-2';ref2.name='minecraft:diamond_sword';ref2.origin[0]+=8;ref2.item_inspects_binding.item=ref2.name;
  m.groups.push(copy,ref2);
  m.outliner[0].children.push({uuid:copy.uuid,children:[{uuid:ref2.uuid,children:[]}]});
  m.animations[0].animators[copy.uuid]={keyframes:[{time:1,channel:'position',interpolation:'linear',data_points:[{x:0,y:4,z:0}]}]};
  return m;
}
test('multiple items use independent UUID tracks and survive control renaming',()=>{
  const m=multiModel();const a=core.exportProject(m)[0].data;
  assert.equal(a.format,1);assert.equal(a.objects.length,2);
  assert.deepEqual(a.objects.map(o=>o.item),['minecraft:apple','minecraft:diamond_sword']);
  assert.equal(a.parents['object_multi-ref-2'],'object_multi-item-2');
  assert.equal(a.tracks['object_multi-item-2'].position[0].value[1],4);
  m.groups.find(g=>g.uuid==='multi-item-2').name='item_abab';
  const b=core.exportProject(m)[0].data;assert.deepEqual(b.tracks,a.tracks);assert.deepEqual(b.objects,a.objects);
  m.groups.find(g=>g.uuid==='multi-ref-2').name='minecraft:apple';
  assert.throws(()=>core.exportProject(m),/尚未成功加载/);
  m.groups.find(g=>g.uuid==='multi-ref-2').item_inspects_binding.item='minecraft:apple';
  assert.equal(core.exportProject(m)[0].data.objects[1].item,'minecraft:apple');
});
test('random zero maps to the default animation',()=>{
  const a=core.parseName('minecraft:apple#note?random=0');assert.equal(a.variant,null);assert.equal(a.file,'minecraft/apple.json');
});

test('main and offhand conditions have safe resource paths',()=>{
 const a=core.parseName('minecraft:diamond_sword+minecraft:apple#spin?random=5');
 assert.equal(a.main,'minecraft:diamond_sword');assert.equal(a.offhand,'minecraft:apple');
 assert.equal(a.file,'minecraft/diamond_sword/_offhand_/minecraft/apple.spin.random5.json');
 assert.equal(core.parseName('minecraft:apple+minecraft:air').offhand,'minecraft:air');
 assert.throws(()=>core.parseName('minecraft:apple+mod:../bad'));
});

test('expression errors identify animation, object path, channel, time and axis before IK baking', () => {
  const model = structuredClone(template);
  const id = model.groups.find(g => g.name === 'hand').uuid;
  model.animations[0].animators[id] = {keyframes: [{channel:'rotation',time:1.25,data_points:[{x:0,y:'query.life_time',z:0}]}]};
  assert.throws(() => core.validateNumericKeyframes(model), error => ['动画：'+model.animations[0].name,'hand','旋转','1.25 秒','字段：Y','query.life_time'].every(part => error.message.includes(part)));
  model.animations[0].animators[id].keyframes[0].data_points[0].y=0;
  model.animations[0].animators[id].keyframes[0].bezier_left_value=[0,'bad_handle',0];
  assert.throws(() => core.exportProject(model), /bezier_left_value.Y/);
});


test('modern random names preserve dotted comments and fractional weights',()=>{
 const a=core.parseName('minecraft:apple#toss.high?random=0.5');
 assert.equal(a.item,'minecraft:apple');assert.equal(a.variant,'toss.high');assert.equal(a.weight,.5);
 assert.equal(a.file,'minecraft/apple.toss.high.random0.5.json');
 assert.equal(core.parseName('minecraft:apple#multi?random=50').file,'minecraft/apple.multi.random50.json');
});


test('camera exports stable tracks and rejects duplicate controls', () => {
  const model=structuredClone(template);
  const camera={uuid:'camera-test',name:'camera',origin:[0,24,32.4],rotation:[0,0,0]};
  model.groups.push(camera);
  const root=model.outliner.find(n=>typeof n==='object'&&n.uuid===model.groups.find(g=>g.name==='root').uuid);
  root.children.push({uuid:camera.uuid,children:[]});
  model.animations[0].animators[camera.uuid]={name:'camera',keyframes:[{channel:'rotation',time:0,data_points:[{x:2,y:3,z:4}],interpolation:'catmullrom'}]};
  const out=core.exportProject(model)[0].data;
  assert.deepEqual(out.rest.camera.origin,[0,24,32.4]);
  assert.equal(out.parents.camera,'root');
  assert.deepEqual(out.tracks.camera.rotation[0].value,[2,3,4]);
  model.groups.push({...camera,uuid:'duplicate-camera'});
  assert.throws(()=>core.exportProject(model),/camera/);
});


test('prefix wildcard triggers use legal reversible resource paths', () => {
  const parsed=core.parseName('minecraft:music_disc~#spin?random=50');
  assert.equal(parsed.item,'minecraft:music_disc~');
  assert.equal(parsed.file,'minecraft/_patterns_/music_disc.spin.random50.json');
  assert.equal(core.parseName('minecraft:music_disc~').file,'minecraft/_patterns_/music_disc.json');
  assert.equal(core.parseName('some_mod:tools/sword~+minecraft:music_disc~#spin?random=0.5').file,'some_mod/_patterns_/tools/sword/_offhand_/minecraft/_patterns_/music_disc.spin.random0.5.json');
  for(const name of ['minecraft:mu~sic','minecraft:~','minecraft:music~~','minecraft:_patterns_/music','minecraft:tools/~'])assert.throws(()=>core.parseName(name));
  const model=structuredClone(template);model.animations[0].name='minecraft:music_disc~';
  const out=core.exportProject(model)[0];
  assert.equal(out.data.item,'minecraft:music_disc~');
  assert.ok(out.data.objects.every(o=>!o.item.includes('~')));
});


test('current binding keeps authoring reference but exports a dynamic held item', () => {
 const model=structuredClone(template);
 const ref=model.groups.find(g=>g.item_inspects_binding?.item);
 const binding=structuredClone(ref.item_inspects_binding);
 const elements=JSON.stringify(model.elements),animations=JSON.stringify(model.animations);
 ref.name='current';
 const out=core.exportProject(model)[0];
 assert.ok(out.data.objects.some(o=>o.item==='current'));
 assert.deepEqual(ref.item_inspects_binding,binding);
 assert.equal(JSON.stringify(model.elements),elements);
 assert.equal(JSON.stringify(model.animations),animations);
 delete ref.item_inspects_binding;
 assert.throws(()=>core.exportProject(model),/current/);
});
