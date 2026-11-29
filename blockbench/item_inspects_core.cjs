// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
'use strict';
// Blockbench display_mode.js getOptimalFocalLength, for its native first-person camera.
function nativeFocalLength(aspect) {
  if (!Number.isFinite(aspect) || aspect <= 0) throw new Error('Invalid preview aspect ratio');
  return aspect > 1.7 ? 18 / aspect : aspect > 1 ? 16.57 - 3.57 * aspect : 13 * aspect;
}
function parseName(name) {
  const match = /^([a-z0-9_.-]+):([a-z0-9_./~-]+)(?:\+([a-z0-9_.-]+):([a-z0-9_./~-]+))?(?:#([a-z0-9_.-]+))?(?:\?random=((?:\d+(?:\.\d+)?|\.\d+)))?$/.exec(name);
  if(!match || [match[2],match[4]].filter(Boolean).some(p=>p.split('/').some(s=>!s||s==='.'||s==='..'||s==='_offhand_'||s==='_patterns_')))throw new Error('动画名不符合约定: '+name);
  for(const value of [match[2],match[4]].filter(Boolean))if(value.includes('~') && (!/^[a-z0-9_./-]+~$/.test(value) || value.endsWith('/~')))throw new Error('通配符 ~ 只能放在物品路径末尾，前面须有物品名称前缀');
  const resourcePath=value=>value.endsWith('~')?'_patterns_/'+value.slice(0,-1):value;
  const main=match[1]+':'+match[2],offhand=match[3]?match[3]+':'+match[4]:null;
  const weight=match[6]===undefined?null:Number(match[6]);
  if(weight!==null && (!Number.isFinite(weight)||weight<0))throw new Error('random 必须是有限非负数');
  const isDefault=weight===null||weight===0;
  if(!isDefault && !match[5])throw new Error('随机动画请填写 #comment 注释');
  return {item:main+(offhand?'+'+offhand:''),main,offhand,namespace:match[1],path:match[2],variant:isDefault?null:match[5],weight:isDefault?null:weight,
    file:match[1]+'/'+resourcePath(match[2])+(offhand?'/_offhand_/'+match[3]+'/'+resourcePath(match[4]):'')+(isDefault?'':'.'+match[5]+'.random'+weight)+'.json'};
}
function finite(value, location = '') {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '' || !Number.isFinite(Number(value)))
    throw new Error(`${location ? location+'\n' : ''}必须填写有限数字，不支持表达式。当前值：${JSON.stringify(value)}`);
  return Number(value);
}
function validateNumericKeyframes(model) {
  const names=new Map([...(model.groups??[]),...(model.elements??[])].map(g=>[g.uuid,g.source_name??g.name]));
  const paths=new Map();
  function visit(nodes,parent=''){for(const node of nodes){const id=typeof node==='string'?node:node.uuid;const name=names.get(id)??id;const path=parent?parent+' / '+name:name;paths.set(id,path);if(typeof node!=='string')visit(node.children??[],path);}}
  visit(model.outliner??[]);
  const channels={position:'位置',rotation:'旋转',scale:'缩放'};
  for(const animation of model.animations??[]){
    finite(animation.length,`动画：${animation.name}\n字段：动画时长`);
    for(const [id,animator] of Object.entries(animation.animators??{}))for(const [index,key] of (animator.keyframes??[]).entries()){
      const location=`动画：${animation.name}\n对象：${paths.get(id)??names.get(id)??animator.name??id}\n通道：${channels[key.channel]??key.channel}；时间：${key.time} 秒；关键帧：第 ${index+1} 个`;
      finite(key.time,location+'\n字段：关键帧时间');
      if(!channels[key.channel])continue;
      for(const [pointIndex,point] of (key.data_points??[]).entries())for(const axis of ['x','y','z'])finite(point[axis]??0,location+`\n字段：${axis.toUpperCase()}（数据点 ${pointIndex+1}）`);
      for(const property of ['bezier_left_time','bezier_right_time','bezier_left_value','bezier_right_value'])if(Array.isArray(key[property]))key[property].forEach((value,index)=>finite(value,location+`\n字段：${property}.${'XYZ'[index]??index}`));
    }
  }
}
function distribution(animations) {
  let sum = 0;
  for (const animation of animations) sum += animation.weight ?? 0;
  if (!Number.isFinite(sum)) throw new Error('随机权重总和溢出');
  return {sum, total: Math.max(100, sum), defaultWeight: Math.max(0, 100 - sum)};
}
function exportTracks(model, controls) {
  const groups = model.groups ?? [];
  const byId = new Map(groups.map(g => [g.uuid, g]));
  const names = groups.map(g => g.name);
  if (new Set(names).size !== names.length || [...controls].some(n => !names.includes(n))) throw new Error('缺少或重复的动画控制组');
  const seen = new Set();
  const output = [];
  for (const animation of model.animations ?? []) {
    const identity = parseName(animation.name);
    const unique = `${identity.item}#${identity.variant ?? ''}`;
    if (seen.has(unique)) throw new Error(`重复动画标识: ${unique}`);
    seen.add(unique);
    const length = finite(animation.length);
    if (length <= 0) throw new Error('动画时长必须大于 0');
    const tracks = {};
    for (const [id, animator] of Object.entries(animation.animators ?? {})) {
      if (!(animator.keyframes?.length)) continue;
      const bone = byId.get(id)?.name;
      if (!controls.has(bone)) throw new Error(`不能为非控制组导出动画： ${bone ?? '效果轨'}`);
      const track = {position: [], rotation: []};
      for (const key of animator.keyframes) {
        const location=`动画：${animation.name}\n对象：${byId.get(id)?.source_name??bone??animator.name??id}\n通道：${key.channel}；时间：${key.time} 秒`;
        const fail=message=>{throw new Error(location+'\n'+message);};
        const interpolation = key.interpolation ?? 'linear';
        if (!Object.hasOwn(track, key.channel) || !['linear', 'step', 'catmullrom', 'bezier'].includes(interpolation)) fail('当前只支持位置、旋转和 linear/step/catmullrom/bezier 插值');
        if (key.data_points?.length !== 1) fail('暂不支持前后双值关键帧');
        const time = finite(key.time);
        if (time < 0 || time > length) fail('关键帧超出动画时长');
        const exported={time, value: ['x', 'y', 'z'].map(a => finite(key.data_points[0][a] ?? 0)), interpolation};
        for(const [property,fallback] of [['bezier_left_time',[-.1,-.1,-.1]],['bezier_right_time',[.1,.1,.1]],['bezier_left_value',[0,0,0]],['bezier_right_value',[0,0,0]]]) {
          const handle=key[property] ?? fallback;
          if(!Array.isArray(handle)||handle.length!==3)fail('字段：'+property+'；贝塞尔控制柄必须是三维数值');
          exported[property]=handle.map(finite);
        }
        track[key.channel].push(exported);
      }
      for (const keys of Object.values(track)) {
        keys.sort((a, b) => a.time - b.time);
        if (keys.some((k, i) => i && k.time === keys[i - 1].time)) throw new Error('通道中有重复时间的关键帧');
      }
      tracks[bone] = track;
    }
    const rest = Object.fromEntries(groups.filter(g => controls.has(g.name)).map(g => [g.name, {origin: g.origin ?? [0, 0, 0], rotation: g.rotation ?? [0, 0, 0]}]));
    const preview = {...model.item_inspects_preview, native_camera: true, world_fov_independent: true, aspect: [16,9]};
    delete preview.fov;
    output.push({file: identity.file, data: {format: 1, name: animation.name, item: identity.item,
      variant: identity.variant, weight: identity.weight, length_seconds: length, rest, tracks,
      hand_rig: {source: 'runtime_player_model'},
      playback: {end: 'return_to_vanilla', blend_out_seconds: 0, author_returns_to_rest: true},
      preview}});
  }
  if (!output.length) throw new Error('没有动画');
  const pools = new Map();
  for (const out of output) {
    if (!pools.has(out.data.item)) pools.set(out.data.item, []);
    pools.get(out.data.item).push(out.data);
  }
  for (const pool of pools.values()) distribution(pool);
  return output;
}

function exportProject(model) {
  validateNumericKeyframes(model);
  return exportMultiProject(model);
}

function exportMultiProject(model) {
  const groups=model.groups??[], byId=new Map(groups.map(g=>[g.uuid,g]));
  const roots=groups.filter(g=>g.name==='root');
  if(roots.length!==1 || groups.filter(g=>g.name==='hand').length!==1 || groups.filter(g=>g.name==='offhand').length!==1)throw new Error('需要唯一的 root、hand、offhand');
  if(groups.filter(g=>g.name==='camera').length>1)throw new Error('camera 节点必须唯一');
  const root=roots[0], parents=new Map();
  function visit(nodes,parent){for(const n of nodes){const id=typeof n==='string'?n:n.uuid;parents.set(id,parent);if(typeof n!=='string')visit(n.children??[],id);}}
  visit(model.outliner??[],null);
  const camera=groups.find(g=>g.name==='camera');
  if(camera && parents.get(camera.uuid)!==root.uuid)throw new Error('camera 必须直接放在 root 下');
  const key=g=>g.name==='root'?'root':g.name==='hand'?'right_hand':g.name==='offhand'?'left_hand':g.name==='camera'?'camera':'object_'+g.uuid;
  const groupKeys=new Map(groups.map(g=>[g.uuid,key(g)]));
  const objects=[];
  for(const g of groups){
    if(g.name!=='current' && !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(g.name))continue;
    if(g.name!=='current')parseName(g.name);
    const control=byId.get(parents.get(g.uuid));
    if(!control || parents.get(control.uuid)!==root.uuid || ['hand','offhand','camera'].includes(control.name))throw new Error('物品参照必须放在 root 下的物品控制组中');
    const binding=g.item_inspects_binding;
    if(!binding || !binding.anchor || (g.name==='current'?!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(binding.item??''):binding.item!==g.name))throw new Error('物品 '+g.name+' 尚未成功加载，请先加载具体物品作为参照，再改名为 current');
    objects.push({bone:key(g),control:key(control),item:g.name,anchor:binding.anchor});
  }
  if(!objects.length)throw new Error('请添加至少一个物品');
  const converted=structuredClone(model);
  converted.groups.forEach(g=>{g.source_name=g.name;g.name=groupKeys.get(g.uuid);});
  const output=exportTracks(converted,new Set(converted.groups.map(g=>g.name)));
  const parentKeys={};for(const g of groups){const parent=parents.get(g.uuid);if(parent && groupKeys.has(parent))parentKeys[key(g)]=groupKeys.get(parent);}
  for(const out of output){out.data.format=1;out.data.parents=parentKeys;out.data.objects=objects;}
  return output;
}

module.exports = {parseName, distribution, exportProject, nativeFocalLength, validateNumericKeyframes};
