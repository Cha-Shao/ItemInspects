// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
(function () {
  'use strict';
  let format, panel, api, core, rootDir, overlay, previewState, onFrame, onProject, previewProperty, displayProperty, onUndoCreate, onUndoLoad, workbenchForm, bindingProperty, onFinishedEdit, namingOverride, onParsed;
  const actions = [];
  let animationLabelState;
  const starterRig = /*__STARTER_RIG__*/ null;
  const state = {fp: false, followCamera: true, hands: true, fov: 70, nativeCamera: true, side: 'right', item: 'minecraft:apple', status: 'BB 原生第一人称基准', busy: false};
  const savedHandVisibility = new Map();
  let zipCache = null, zipPath = null, vanillaZip = null;
  const path = require('path');
  const fs = require('fs');
  const configKey = 'item_inspects_workbench_v1';
  let config = {};
  const defaultDisplay = {firstperson_righthand: {rotation: [0,-90,25], translation: [1.13,3.2,1.13], scale: [.68,.68,.68]}};
  let hiddenLegacyProperty, oldLegacyCondition, legacyCondition;
  try {config = JSON.parse(localStorage.getItem(configKey) || '{}');} catch (_) {}
  function report(error) {
    state.status = error.message || String(error);
    Blockbench.showMessageBox({title: 'Item Inspects', message: state.status});
  }
  function active() {return typeof Project !== 'undefined' && Project && Format.id === 'item_inspects';}
  function requireProject() {if (!active()) throw new Error('请先新建或打开 Item Inspects 模型');}
  function mainView() {return Preview.all.find(p => p.id === 'main') || Preview.selected;}
  function applyDisplayPose(side = state.side, undo = true, reference = null, displayOverride = null) {
    requireProject();
    const pose = reference || references()[0];
    const item = pose?.parent;
    const mesh = pose?.children.find(m => m instanceof TextureMesh);
    if (!item || !pose || !mesh) throw new Error('模板缺少物品控制组或参照网格');
    const previous=pose.item_inspects_binding;
    const display = displayOverride || previous?.display || Project.item_inspects_resolved_display || defaultDisplay;
    const slot = new DisplaySlot('firstperson_' + side + 'hand', display['firstperson_' + side + 'hand'] || display.firstperson_righthand || defaultDisplay.firstperson_righthand);
    const sign = side === 'left' ? -1 : 1;
    const area = [sign * 9.039, 24 - 8.318, 20.8];
    const offset = [slot.translation[0]*sign,slot.translation[1],slot.translation[2]];
    let base=[...item.origin];
    if(previous?.anchor){
      const oldSide=previous.side || state.side;
      const oldSign=oldSide==='left'?-1:1;
      const oldDisplay=previous.display || defaultDisplay;
      const oldSlot=new DisplaySlot('firstperson_'+oldSide+'hand',oldDisplay['firstperson_'+oldSide+'hand'] || oldDisplay.firstperson_righthand || defaultDisplay.firstperson_righthand);
      const oldOffset=[oldSlot.translation[0]*oldSign,oldSlot.translation[1],oldSlot.translation[2]];
      base=pose.origin.map((v,i)=>v-oldOffset[i]);
      if(oldSide!==side)base[0]+=(sign-oldSign)*9.039;
    }
    const center = base.map((v,i)=>v+offset[i]);
    const hasKeys=Animation.all.some(a=>a.animators[item.uuid]?.keyframes?.length);
    const followsPivot=item.origin.every((v,i)=>Math.abs(v-pose.origin[i])<1e-6);
    const alignPivot=!previous?.anchor || (followsPivot && !hasKeys && item.rotation.every(v=>Math.abs(v)<1e-6));
    const rotation = new THREE.Euler(Math.degToRad(slot.rotation[0]), Math.degToRad(slot.rotation[1]) * sign, Math.degToRad(slot.rotation[2]) * sign, 'XYZ');
    const boneRotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(rotation), Format.euler_order);
    if (undo) Undo.initEdit({outliner: true, groups: [item,pose], elements: [mesh], item_inspects: true});

    pose.origin = center; pose.rotation = [boneRotation.x,boneRotation.y,boneRotation.z].map(Math.radToDeg);
    const s = slot.scale.map((v, i) => (v || .001) * (slot.mirror[i] ? -1 : 1));
    mesh.origin = center.map((v,i) => v - 8 * s[i]);
    mesh.rotation = [90,180,0]; mesh.scale = [s[0],s[2],s[1]];
    mesh.local_pivot = [0,-7.5*s[2],-16*s[1]];
    if(alignPivot)item.transferOrigin([...center]);
    pose.item_inspects_binding = {...pose.item_inspects_binding, side, display, anchor:{origin:area.map((v,i)=>v+offset[i]),rotation:[...pose.rotation]}};
    Project.item_inspects_preview = {...Project.item_inspects_preview, side, native_camera: state.nativeCamera,
      camera: [0,24,32.4], target: [0,24,0], basis: 'blockbench_java_display'};
    state.side = side; Canvas.updateAll();
    if (Modes.animate) Animator.preview();
    if (undo) Undo.finishEdit('Apply native first-person display baseline');
    if (state.fp) {setCamera();showHands();}
  }
  function rememberConfig() {localStorage.setItem(configKey, JSON.stringify(config));}
  function showHands() {
    if (!active()) return;
    for (const group of Group.all.filter(g => ['hand', 'offhand', 'left_hand', 'right_hand'].includes(g.name))) {
      const mesh = group.mesh;
      if (mesh) {
        if (!savedHandVisibility.has(mesh)) savedHandVisibility.set(mesh, mesh.visible);
        mesh.visible = true;
      }
    }
  }
  function restoreHands() {for (const [mesh, value] of savedHandVisibility) mesh.visible = value; savedHandVisibility.clear();}
  function firstPerson() {
    requireProject();
    if (state.fp) {setCamera(); return;}
    const p = mainView();
    previewState = {view: p, orthographic: p.isOrtho, position: p.camera.position.clone(), up: p.camera.up.clone(),
      target: p.controls.target.clone(), fov: p.camPers.fov, near: p.camPers.near, perspectiveZoom: p.camPers.zoom,
      ratio: p.aspect_ratio, enabled: p.controls.enabled, grid: three_grid.visible,
      ground: Canvas.ground_plane.visible};
    state.fp = true;
    refreshPreviewButtons();
    setCamera();
    three_grid.visible = false;
    Canvas.ground_plane.visible = false;
    overlay = document.createElement('div');
    overlay.className = 'item-inspects-crosshair';
    overlay.style.cssText = 'position:absolute;left:50%;top:50%;width:13px;height:13px;transform:translate(-50%,-50%);pointer-events:none;z-index:5;background:linear-gradient(#b8c0c8,#b8c0c8) center/1px 13px no-repeat,linear-gradient(#b8c0c8,#b8c0c8) center/13px 1px no-repeat;opacity:.7';
    p.node.append(overlay);
    updateCameraPose();
    state.status = 'Minecraft 手持物品镜头 · FOV 70° · 16:9';
  }
  function setCamera() {
    if (!state.fp || !previewState) return;
    const p = previewState.view;
    p.setProjectionMode(false);
    p.aspect_ratio = 16 / 9;
    p.resize();
    p.camPers.near = 0.05;
    p.camPers.zoom = 1;
    state.nativeCamera = true;
    p.camPers.fov = 70;state.fov = 70;
    updateCameraPose();
    p.controls.enabled = false;
    p.camPers.updateProjectionMatrix();
    p.controls.update();
    showHands();
  }
  function updateCameraPose() {
    if(!state.fp || !previewState)return;
    const p=previewState.view;
    const node=state.followCamera ? Group.all.find(g=>g.name==='camera') : null;
    const base=new THREE.Quaternion().setFromEuler(new THREE.Euler(...(node?.rotation??[0,0,0]).map(v=>THREE.MathUtils.degToRad(v)),'ZYX'));
    const rotation=node?.mesh ? node.mesh.quaternion.clone().multiply(base.invert()) : new THREE.Quaternion();
    const offset=node?.mesh ? node.mesh.position.clone().sub(new THREE.Vector3(...node.origin)).add(node.parent instanceof Group?new THREE.Vector3(...node.parent.origin):new THREE.Vector3()) : new THREE.Vector3();
    p.camera.position.set(0,24,32.4).add(offset);
    p.controls.target.copy(p.camera.position).add(new THREE.Vector3(0,0,-32.4).applyQuaternion(rotation));
    p.camera.up.copy(new THREE.Vector3(0,1,0).applyQuaternion(rotation));
    p.controls.update();
    if(overlay){
      // Keep the original aim direction in world space; the animated camera sees it move inversely.
      p.camera.updateMatrixWorld();
      const direction=new THREE.Vector3(0,0,-1).applyQuaternion(p.camera.quaternion.clone().invert());
      const point=direction.clone().applyMatrix4(p.camera.projectionMatrix);
      overlay.style.display=direction.z<-.0001?'':'none';
      overlay.style.left=((point.x+1)*50)+'%';
      overlay.style.top=((1-point.y)*50)+'%';
    }
  }
  function refreshPreviewButtons() {
    const buttons=workbenchForm?.node.querySelectorAll('[data-preview-mode]') || [];
    for(const button of buttons){
      const selected=(button.dataset.previewMode==='first')===state.fp;
      button.classList.toggle('active',selected);
      button.setAttribute('aria-pressed',String(selected));
      button.style.background=selected?'var(--color-accent)':'';
      button.style.color=selected?'var(--color-accent_text)':'';
    }
  }
  function exitPreview() {
    overlay?.remove(); overlay = null;
    if (previewState) {
      const s = previewState, p = s.view;
      p.setProjectionMode(s.orthographic);
      p.camera.position.copy(s.position); p.camera.up.copy(s.up); p.controls.target.copy(s.target);
      p.camPers.fov = s.fov; p.camPers.near = s.near;
      p.camPers.zoom = s.perspectiveZoom;
      p.aspect_ratio = s.ratio; p.controls.enabled = s.enabled;
      p.camPers.updateProjectionMatrix(); p.resize(); p.controls.update();
      three_grid.visible = s.grid; Canvas.ground_plane.visible = s.ground;
    }
    previewState = null; state.fp = false; restoreHands();
    refreshPreviewButtons();
  }
  async function getZip() {
    const jar = config.jar;
    if (!jar || !fs.existsSync(jar)) throw new Error('找不到素材 JAR，请先点“选择素材 JAR”');
    if (zipCache && zipPath === jar) return zipCache;
    zipCache = await JSZip.loadAsync(fs.readFileSync(jar)); zipPath = jar;
    if(zipCache.file('assets/minecraft/models/item/generated.json')){config.vanillaJar=jar;rememberConfig();}
    const vanillaPath = config.vanillaJar;
    vanillaZip = jar === vanillaPath ? zipCache : (vanillaPath && fs.existsSync(vanillaPath) ? await JSZip.loadAsync(fs.readFileSync(vanillaPath)) : null);
    return zipCache;
  }
  function splitId(id, fallback = 'minecraft') {
    const parts = id.split(':');
    const ns = parts.length === 2 ? parts[0] : fallback, value = parts.length === 2 ? parts[1] : parts[0];
    if (!/^[a-z0-9_.-]+$/.test(ns) || !/^[a-z0-9_./-]+$/.test(value) || value.split('/').some(s => !s || s === '.' || s === '..')) throw new Error('物品/资源 ID 无效');
    return [ns, value];
  }
  async function resolveModel(zip, id, visited = new Set()) {
    const [ns, value] = splitId(id);
    const full = `${ns}:${value}`;
    if (full === 'minecraft:builtin/generated') return {textures: {}, display: {}, generated: true, elements: null};
    if (visited.has(full) || visited.size > 32) throw new Error('模型父级循环或过深');
    visited.add(full);
    const file = zip.file(`assets/${ns}/models/${value}.json`) || vanillaZip?.file(`assets/${ns}/models/${value}.json`);
    if (!file) throw new Error(`JAR 中没有模型 ${full}`);
    const json = JSON.parse(await file.async('string'));
    const parent = json.parent ? await resolveModel(zip, json.parent, visited) : {textures: {}, display: {}, generated: false, elements: null};
    return {textures: {...parent.textures, ...json.textures}, display: {...parent.display, ...json.display},
      generated: parent.generated, elements: json.elements ?? parent.elements};
  }
  async function loadItem(id = state.item, reference = references()[0]) {
    requireProject();
    if (!reference) throw new Error('请先添加新物品');
    state.busy = true;
    const project = Project;
    try {
      if(!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id))throw new Error('物品参照名称必须是完整物品 ID，例如 minecraft:apple');
      const [ns, item] = splitId(id);
      const zip = await getZip();
      // 26.3 item definitions may select a different baked model. Only a direct model is supported here.
      const definition = zip.file(`assets/${ns}/items/${item}.json`);
      let modelId = `${ns}:item/${item}`;
      if (definition) {
        const json = JSON.parse(await definition.async('string'));
        if (json.model?.type !== 'minecraft:model' && json.model?.type !== 'model')
          throw new Error('此物品使用动态/特殊物品定义，暂不支持自动预览；可自行放置参照模型');
        modelId = json.model.model;
      }
      const resolved = await resolveModel(zip, modelId);
      if (!resolved.generated || resolved.elements?.length) throw new Error('自动加载仅支持 generated/handheld 平面物品，方块与特殊模型需要单独参照');
      if (Object.keys(resolved.textures).some(k => /^layer[1-9]/.test(k))) throw new Error('暂不支持多层/着色纹理物品的自动预览');
      let texture = resolved.textures.layer0;
      const refs = new Set();
      while (texture?.startsWith('#')) {
        if (refs.has(texture)) throw new Error('纹理引用循环');
        refs.add(texture); texture = resolved.textures[texture.slice(1)];
      }
      if (!texture) throw new Error('模型没有 layer0 贴图');
      const [tn, tp] = splitId(texture);
      const file = zip.file(`assets/${tn}/textures/${tp}.png`) || vanillaZip?.file(`assets/${tn}/textures/${tp}.png`);
      if (!file) throw new Error('JAR 中没有物品 PNG');
      const bytes = await file.async('base64');
      const image = await new Promise((resolve, reject) => {const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('PNG 解码失败')); i.src = 'data:image/png;base64,' + bytes;});
      if (image.width !== image.height) throw new Error('暂不支持动态长条贴图');
      if (Project !== project) throw new Error('工程已切换，本次加载已取消');
      if (!Group.all.includes(reference) || reference.name !== id) return;
      const mesh = reference.children.find(m => m instanceof TextureMesh);
      if(!mesh)throw new Error('物品参照缺少预览网格');
      const textureName='item_'+reference.uuid+'.png';
      let tex=Texture.all.find(t=>t.name===textureName);
      Undo.initEdit({textures:tex?[tex]:[], bitmap:true, elements:[mesh],groups:[reference.parent,reference],outliner:true,item_inspects:true});
      if(!tex)tex=new Texture({name:textureName}).add(false);
      tex.fromDataURL(image.src);tex.uv_width=image.width;tex.uv_height=image.height;tex.name=textureName;
      mesh.texture_name=textureName;
      applyDisplayPose(state.side,false,reference,resolved.display);
      reference.item_inspects_binding={...reference.item_inspects_binding,item:id};
      mesh.preview_controller.updateAll(mesh);
      state.item=id;config.lastItem=id;rememberConfig();
      Undo.finishEdit('Change inspect item reference',{textures:[tex],bitmap:true,elements:[mesh],groups:[reference.parent,reference],outliner:true,item_inspects:true});
      state.status = `已加载 ${reference.parent.name}：${id}`;
      Blockbench.showQuickMessage(state.status,2500);
      Canvas.updateAll();
      if (state.fp) setCamera();
    } finally {state.busy = false;}
  }
  function references() {return Group.all.filter(g=>g.children.some(m=>m instanceof TextureMesh) && (g.item_inspects_binding?.item || g.name==='current' || g.name.includes(':') || g.name==='reference_pose'));}
  function migrateProject() {
    requireProject();
    if(!Group.all.some(g=>g.name==='camera')){
      const root=Group.all.find(g=>g.name==='root');
      if(root){Undo.initEdit({outliner:true});new Group({name:'camera',origin:[0,24,32.4]}).addTo(root).init();Undo.finishEdit('Add inspect camera control');}
    }
    const changes=Group.all.filter(g=>['right_hand','left_hand'].includes(g.name));
    const old=references().filter(g=>g.name==='reference_pose');
    const geometry=references().flatMap(g=>g.children.filter(m=>m instanceof TextureMesh && m.name==='item_reference'));
    if(!changes.length && !old.length && !geometry.length)return;
    Undo.initEdit({groups:[...changes,...old],elements:geometry,outliner:true,animations:Animation.all,item_inspects:true});
    for(const mesh of geometry)mesh.name='_geometry';
    for(const g of changes)g.name=g.name==='right_hand'?'hand':'offhand';
    for(const ref of old){
      const mesh=ref.children.find(m=>m instanceof TextureMesh);
      const texture=Texture.all.find(t=>t.name===mesh.texture_name) || mesh.getTexture();
      const file=(texture?.name??'apple.png').replace(/\.png$/i,'');
      ref.name='minecraft:'+(/^[a-z0-9_]+$/.test(file) && file!=='item_reference'?file:'apple');
      ref.item_inspects_binding={item:ref.name,display:Project.item_inspects_resolved_display || defaultDisplay,anchor:{origin:[...ref.origin],rotation:[...ref.rotation]}};
    }
    for(const animation of Animation.all)for(const g of [...changes,...old])if(animation.animators[g.uuid])animation.animators[g.uuid].name=g.name;
    Undo.finishEdit('Migrate hand names and item bindings');Canvas.updateAll();
  }
  let loadQueue=Promise.resolve();
  function scanReferences() {
    if(!active() || Undo.current_save)return;
    const project=Project;
    for(const ref of references()){
      if(ref.name==='current')continue;
      if(ref.name===ref.item_inspects_binding?.item || ref._inspectPending===ref.name)continue;
      const id=ref.name;ref._inspectPending=id;
      loadQueue=loadQueue.then(async()=>{
        if(Project!==project || !Group.all.includes(ref) || ref.name!==id)return;
        try {splitId(id);await loadItem(id,ref);}
        catch(error){
          if(Project===project && Group.all.includes(ref) && ref.name===id && ref.item_inspects_binding?.item){
            Undo.initEdit({groups:[ref],outliner:true});ref.name=ref.item_inspects_binding.item;Undo.finishEdit('Restore failed item reference name');
          }
          report(error);
        } finally {delete ref._inspectPending;}
      });
    }
  }
  async function addItem(initial = false) {
    requireProject();migrateProject();
    const root=Group.all.find(g=>g.name==='root');if(!root)throw new Error('缺少 root');
    let index=1;while(Group.all.some(g=>g.name==='item_'+index))index++;
    Undo.initEdit({outliner:true,groups:[],elements:[],selection:true});
    const area=[state.side==='left'?-9.039:9.039,15.682,20.8];
    const control=new Group({name:initial===true?'item':'item_'+index,origin:area}).addTo(root).init();
    const ref=new Group({name:'minecraft:apple',origin:area}).addTo(control).init();
    const mesh=new TextureMesh({name:'_geometry',origin:area}).addTo(ref).init();
    ref._inspectPending='minecraft:apple';
    Undo.finishEdit('Add inspect item',{outliner:true,groups:[control,ref],elements:[mesh],selection:true});
    control.select();
    try {await loadQueue;await loadItem('minecraft:apple',ref);} finally {delete ref._inspectPending;}
    return control;
  }
  function refreshSourceLabels() {
    if (!workbenchForm) return;
    for (const [key,label] of [['jar',config.jar ? '素材jar：' + path.basename(config.jar) : '选择素材jar'], ['skin',config.skin ? '皮肤：' + path.basename(config.skin) : '选择皮肤']]) {
      workbenchForm.form_data[key].bar.querySelector('button').textContent = label;
    }
  }
  function chooseJar() {
    Blockbench.import({extensions: ['jar', 'zip'], type: 'Minecraft / Mod JAR', readtype: 'binary'}, files => {
      if (!files?.length) return;
      config.jar = files[0].path; zipCache = null; rememberConfig(); refreshSourceLabels();
      state.status = '素材来源已更换，可输入物品 ID 加载';
    });
  }
  function chooseSkin() {
    requireProject(); const project = Project;
    Blockbench.import({extensions: ['png'], type: '64×64 Minecraft Skin', readtype: 'image'}, files => {
      if (!files?.length || Project !== project) return;
      const image = new Image();
      image.onload = () => {
        if (Project !== project) return;
        if (image.width !== image.height || image.width < 64 || image.width % 64) return report(new Error('请选择现代 64×64 或整数倍高清皮肤；暂不支持 64×32 旧版皮肤'));
        const tex = Texture.all.find(t => t.name === 'player_skin.png');
        if (!tex) return report(new Error('模板缺少 player_skin.png'));
        Undo.initEdit({textures: [tex], bitmap: true});
        tex.fromDataURL(image.src); tex.uv_width = 64; tex.uv_height = 64;
        Undo.finishEdit('Change inspect preview skin');
        config.skin = files[0].path || files[0].name; rememberConfig(); refreshSourceLabels();
        Canvas.updateAll(); showHands(); state.status = '预览皮肤已替换 · 双臂固定 4 像素宽';
      };
      image.onerror = () => report(new Error('皮肤 PNG 解码失败'));
      image.src = files[0].content;
    });
  }
  function newAnimation() {
    requireProject();
    new Dialog('item_inspects_animation', {title: '新建动画', form: {
      item: {description: '决定手持什么物品时允许播放此动画，与动画中显示的物品独立。末尾 ~ 表示前缀通配，例如 minecraft:music_disc~ 匹配所有以 music_disc 开头的物品；命名空间必须精确。精确物品条件优先于通配，多个通配按固定字符更多者优先。只写 minecraft:apple 表示主手为苹果、副手不限；写 minecraft:diamond_sword+minecraft:apple 表示主手钻石剑且副手苹果；+minecraft:air 要求副手为空。优先匹配双手组合，没有对应组合动画池时回退到仅主手条件；主副手不受左右撇子设置影响。', label: '触发物品', type: 'text', value: state.item},
      variant: {label: '注释（用于区分随机动画）', description: '用于区分同一触发条件下的随机动画，例如 spin、toss；同一条件下不可重复。使用小写字母、数字、点、横线或下划线。random 大于 0 时必填；random 为 0 时创建默认动画，此字段不参与命名。', type: 'text', value: ''},
      random: {description: '0 表示默认动画；大于 0 表示随机动画。同一触发条件下，所有随机动画的 random 总和小于 100 时，剩余概率分配给 default；总和达到 100 时 default 概率为 0；超过 100 时禁用 default，其余随机动画按各自 random 占总数的比例分配概率。', label: 'random 数值', type: 'number', value: 0, min: 0, step: 0.1},
    }, onConfirm(values) {
      try {
        if (!Number.isFinite(values.random) || values.random < 0) throw new Error('random 必须是有限非负数');
        if (values.random > 0 && !values.variant) throw new Error('随机动画请填写注释，以区分其他动画');
        const name = values.item + (values.random > 0 ? `#${values.variant}?random=${values.random}` : '');
        const parsed = core.parseName(name);
        if (Animation.all.some(a => {const p = core.parseName(a.name); return p.item === parsed.item && p.variant === parsed.variant;})) throw new Error('该物品的默认动画/变体已存在');
        Undo.initEdit({animations: []});
        const a = new Animation({name, length: 3, loop: 'once'}).add(); a.select();
        Undo.finishEdit('Create inspect animation', {animations: [a]}); Modes.options.animate.select();
      } catch (e) {report(e); return false;}
    }}).show();
  }
  function bindAnimation() {
    requireProject();
    const selected = Animation.selected;
    if (!selected) throw new Error('请先选择一个动画');
    const old = core.parseName(selected.name);
    const name = state.item + (old.variant === null ? '' : `#${old.variant}?random=${old.weight}`);
    const identity = core.parseName(name);
    if (Animation.all.some(a => a !== selected && (() => {const p = core.parseName(a.name); return p.item === identity.item && p.variant === identity.variant;})())) throw new Error('绑定后会出现重复的默认动画或变体');
    Undo.initEdit({animations: [selected]}); selected.name = name;
    Undo.finishEdit('Bind inspect animation to item'); state.status = `当前动画已绑定为 ${name}`;
  }
  function addIK() {
    requireProject();
    const source=Group.first_selected;
    if(!source || source.name==='root' || references().includes(source))throw new Error('请先选中 hand、offhand 或 item 控制组，再添加 IK');
    const root=Group.all.find(g=>g.name==='root');
    const offset=new THREE.Vector3(0,['hand','offhand'].includes(source.name)?-12:8,0);
    const rotation=new THREE.Euler(...source.rotation.map(Math.degToRad),Format.euler_order);
    offset.applyEuler(rotation).add(new THREE.Vector3().fromArray(source.origin));
    Undo.initEdit({outliner:true,elements:[],selection:true,animations:Animation.all});
    const end=new Locator({name:source.name+'_ik_end',position:offset.toArray()}).addTo(source).init();
    const control=new NullObject({name:source.name+'_ik',position:offset.toArray(),ik_source:source.uuid,ik_target:end.uuid}).addTo(source.parent instanceof Group?source.parent:root).init();
    control.select();
    Undo.finishEdit('Add inspect IK',{outliner:true,elements:[end,control],selection:true,animations:Animation.all});
    Blockbench.showQuickMessage('给 IK 控制器添加位置关键帧即可启用；右键可调整 IK 起点、终点和极向。',5000);
    return control;
  }
  function bakeIK(model) {
    core.validateNumericKeyframes(model);
    const savedTime=Timeline.time, selected=Animation.selected;
    const playing=new Map(Animation.all.map(a=>[a,a.playing]));
    let location='IK 烘焙';
    try {
      for(const data of model.animations??[]) {
        location='动画：'+data.name+'\n阶段：IK 烘焙';
        const animation=Animation.all.find(a=>a.uuid===data.uuid);
        const controls=NullObject.all.filter(n=>n.ik_target && animation?.animators[n.uuid]?.keyframes.length);
        if(!controls.length)continue;
        const affected=new Set();
        for(const n of controls){
          let node=[...Group.all,...Locator.all].find(g=>g.uuid===n.ik_target);
          const source=n.ik_source?Group.all.find(g=>g.uuid===n.ik_source):n.parent;
          if(!node || !source || !node.isChildOf(source))throw new Error('无效 IK 链：'+n.name);
          while(node && node!==source){if(node instanceof Group)affected.add(node);node=node.parent;}
          if(n.ik_source)affected.add(source);
        }
        animation.select();
        const sampled=new Map([...affected].map(g=>[g,[]]));
        const frames=Math.ceil(data.length*60);
        for(let frame=0;frame<=frames;frame++) {
          const time=Math.min(frame/60,data.length);Timeline.time=time;
          Animator.showDefaultPose(true);
          for(const node of [...Group.all,...Outliner.elements]) {
            if(!node.constructor.animator)continue;
            Animator.resetLastValues();animation.animators[node.uuid]?.displayFrame(1);
          }
          for(const n of controls)animation.animators[n.uuid].displayIK();
          for(const [group,keys] of sampled) {
            const mesh=group.mesh,rest=mesh.fix_rotation;
            keys.push({channel:'rotation',time,interpolation:'linear',data_points:[Object.fromEntries(['x','y','z'].map(axis=>{
              let value=Math.radToDeg(mesh.rotation[axis]-rest[axis]);
              if(keys.length){const previous=keys[keys.length-1].data_points[0][axis];value+=360*Math.round((previous-value)/360);}
              return [axis,value];
            }))]});
          }
        }
        for(const [group,keys] of sampled){
          location='动画：'+data.name+'\n对象：'+group.name+'\n阶段：写入 IK 旋转关键帧';
          const track=data.animators[group.uuid]??={name:group.name,type:'bone',keyframes:[]};
          track.keyframes=(track.keyframes??[]).filter(k=>k.channel!=='rotation').concat(keys);
        }
      }
      for(const data of model.animations??[])for(const element of model.elements??[])if(['null_object','locator'].includes(element.type))delete data.animators?.[element.uuid];
      return model;
    } catch(error) {
      throw new Error(location+'\n'+(error.message||String(error)));
    } finally {
      selected?.select();Timeline.time=savedTime;Animator.resetLastValues();
      for(const [animation,value] of playing)animation.playing=value;
      if(Modes.animate && selected)Animator.preview();else Canvas.updateAllBones();
    }
  }
  function exportAnimations() {
    requireProject();
    const packRoot=Blockbench.pickDirectory({title:'选择资源包根文件夹（包含 pack.mcmeta）',startpath:config.exportPackRoot || path.join(rootDir,'authoring','resourcepack')});
    if(!packRoot)return;
    const metadata=path.join(packRoot,'pack.mcmeta');
    if(!fs.existsSync(metadata) || !fs.statSync(metadata).isFile())throw new Error('所选文件夹中没有 pack.mcmeta。请选择 pack.mcmeta 所在的资源包根文件夹。');
    const data = Codecs.project.compile({raw: true});
    const model = typeof data === 'string' ? JSON.parse(data) : data;
    model.item_inspects_preview = {...Project.item_inspects_preview, native_camera: true, world_fov_independent: true, side: state.side, aspect: [16, 9], camera: [0,24,32.4], target: [0,24,0], basis: 'blockbench_java_display'};
    const output = core.exportProject(bakeIK(model));
    const destination = path.join(packRoot, 'assets', 'item_inspects', 'inspects');
    for (const out of output) {
      const target = path.join(destination, out.file);
      fs.mkdirSync(path.dirname(target), {recursive: true});
      if (out.data.variant !== null) {
        const prefix = path.basename(target).slice(0,-5).replace(/\.random[0-9.]+$/,'.random');
        for (const filename of fs.readdirSync(path.dirname(target))) {
          if (filename !== path.basename(target) && filename.startsWith(prefix) && /^\d+(?:\.\d+)?\.json$/.test(filename.slice(prefix.length))) fs.unlinkSync(path.join(path.dirname(target), filename));
        }
      }
      fs.writeFileSync(target, JSON.stringify(out.data, null, 2) + '\n');
    }
    config.exportPackRoot=packRoot;rememberConfig();
    state.status = `已导出 ${output.length} 个动画到 ${destination}`;
    Blockbench.showQuickMessage(state.status, 4500);
  }
  async function createModel() {
    exitPreview();
    if (Dialog.open?.id === 'project') Dialog.open.hide();
    if(!starterRig)throw new Error('插件缺少内置骨架，请执行 node tools/build-workbench.mjs 重新打包');
    if(!newProject(format))return;
    const project=Project;
    project.name='inspect_animation';project.save_path='';project.saved=false;
    state.item='minecraft:apple';state.side='right';state.nativeCamera=true;
    project.item_inspects_preview={side:'right',native_camera:true,camera:[0,24,32.4],target:[0,24,0],basis:'blockbench_java_display'};
    const skin=new Texture({name:'player_skin.png',uv_width:64,uv_height:64}).fromDataURL(starterRig.skin).add(false);
    const created=new Map();
    for(const data of starterRig.groups){
      const group=new Group(structuredClone(data));
      if(data.name!=='root')group.addTo(created.get(data.parent || 'root'));
      group.init();created.set(data.name,group);
    }
    for(const entry of starterRig.locators || []){
      const locator=new Locator({name:entry.name,position:[...entry.position]}).addTo(created.get(entry.parent)).init();
      created.set(entry.name,locator);
    }
    for(const entry of starterRig.targets || []){
      new NullObject({name:entry.name,position:[...entry.position],
        ik_source:created.get(entry.source)?.uuid,ik_target:created.get(entry.target)?.uuid}).addTo(created.get('root')).init();
    }
    for(const entry of starterRig.cubes){
      const data=structuredClone(entry.data);
      for(const face of Object.values(data.faces))face.texture=skin.uuid;
      new Cube(data).addTo(created.get(entry.parent)).init();
    }
    workbenchForm?.setValues({side:'right'},false);
    try{await addItem(true);}finally{
      if(Project===project){
        Undo.history=[];Undo.index=0;project.saved=false;
        Canvas.updateAll();Modes.options.animate.select();firstPerson();
      }
    }
    return project;
  }
  function safe(fn) {return (...args) => {try {const result = fn(...args); if (result?.catch) result.catch(report); return result;} catch (e) {report(e);}};}
  Plugin.register('item_inspects_workbench', {
    title: 'Item Inspects Workbench', author: 'Cha_Shao', icon: 'pan_tool',
    description: '第一人称物品检视动画制作、独立皮肤、物品加载与动画导出', version: '1.0.0',
    min_version: '5.2.0', variant: 'desktop', license: 'AGPL-3.0-only',
    onload() {
      const animationList=Panels.animations?.vue;
      if(animationList){
        const own=Object.getOwnPropertyDescriptor(animationList,'common_namespace');
        let owner=animationList;
        while(owner && !Object.getOwnPropertyDescriptor(owner,'common_namespace'))owner=Object.getPrototypeOf(owner);
        const descriptor=owner && Object.getOwnPropertyDescriptor(owner,'common_namespace');
        if(descriptor?.get && (!own || own.configurable)){
          animationLabelState={view:animationList,own};
          Object.defineProperty(animationList,'common_namespace',{configurable:true,get(){return active()?'':descriptor.get.call(this);}});
          animationList.$forceUpdate();
        }
      }
      rootDir = path.resolve(path.dirname(Plugins.registered.item_inspects_workbench.path), '..');
      core = require(path.join(rootDir, 'blockbench', 'item_inspects_core.cjs'));
      previewProperty = new Property(ModelProject, 'object', 'item_inspects_preview', {exposed: false, condition: active});
      displayProperty = new Property(ModelProject, 'object', 'item_inspects_resolved_display', {exposed: false, condition: active});
      namingOverride = Group.addBehaviorOverride({condition:active,priority:100,behavior:{unique_name:false}});
      bindingProperty = new Property(Group,'object','item_inspects_binding',{exposed:false,condition:active});
      hiddenLegacyProperty = ModelProject.properties.cycles_lights;
      if (hiddenLegacyProperty) {oldLegacyCondition = hiddenLegacyProperty.condition;legacyCondition = () => Format.id !== 'item_inspects' && Condition(oldLegacyCondition);hiddenLegacyProperty.condition = legacyCondition;}
      format = new ModelFormat('item_inspects', {name: 'Item Inspects 第一人称动画', icon: 'pan_tool',
        category: 'minecraft', node_name_regex: 'a-zA-Z0-9_:.\\/-', bone_rig: true, animation_mode: true, edit_mode: true, paint_mode: true,
        texture_meshes: true, meshes: true, rotate_cubes: true, optional_box_uv: true,
        per_texture_uv_size: true, single_texture: false, centered_grid: true,
        uv_rotation: true, locators: true, null_objects: true, codec: Codecs.project, model_identifier: false, new: safe(createModel)});
      const button = (label, description, fn) => ({type: 'buttons', label: '', buttons: [label], description, click: safe(fn)});
      workbenchForm = new InputForm({
        create: button('新建动画', '创建触发动画；主副手组合用 + 分隔，random=0 为默认。物品参照的 ID 独立决定实际显示模型。', newAnimation),
        view: {type:'buttons',label:'预览视角',buttons:['第一人称预览','自由视角'],click:safe(index=>index===0?firstPerson():exitPreview())},
        follow_camera: {type:'checkbox',label:'跟随摄像机',value:state.followCamera,description:'第一人称预览跟随 camera 动画；关闭后使用固定基准镜头。'},
        side: {type: 'select', label: '持物基准', description: '重新应用左手或右手的物品基准，会修改物品参照的静态变换；可撤销。', options: {right:'第一人称右手',left:'第一人称左手'}, value:state.side},
        add: button('添加新物品','在 root 下创建独立 item_<序号> 控制组，默认参照 minecraft:apple。确认参照组的新物品 ID 名称后自动加载；父物品组和内部参照组都支持位置、旋转动画。',addItem),
        jar: button('选择素材 JAR', '选择包含 assets 的 Minecraft 或模组 JAR，供参照模型和贴图读取。', chooseJar),
        skin: button('替换预览皮肤', '选择 64×64 皮肤 PNG，只改变 BB 预览；游戏会使用当前玩家的皮肤。', chooseSkin),
        pack: button('导出到资源包', '每次选择包含 pack.mcmeta 的资源包根文件夹，导出到其中的 assets/item_inspects/inspects。取消选择不会写入文件；上次位置仅用作下次选择的起始目录。JAR 构建仍从项目 authoring/resourcepack 读取。', exportAnimations)
      });
      for(const [title,keys] of [
        ['预览',['view','follow_camera']],
        ['编辑',['side','add']],
        ['参考',['jar','skin']],
        ['导出',['pack']]
      ]){
        const section=document.createElement('section');
        section.className='item-inspects-section';
        section.setAttribute('aria-label',title);
        section.style.cssText='margin-top:12px;padding-top:8px;border-top:1px solid var(--color-border)';
        const heading=document.createElement('h3');
        heading.textContent=title;
        heading.style.cssText='margin:0 0 8px;font-size:13px;font-weight:600';
        section.append(heading);
        for(const key of keys)section.append(workbenchForm.form_data[key].bar);
        workbenchForm.node.append(section);
      }
      refreshSourceLabels();
      const viewButtons=workbenchForm.node.querySelectorAll('button');
      for(const button of viewButtons){
        if(button.textContent.trim()==='第一人称预览')button.dataset.previewMode='first';
        if(button.textContent.trim()==='自由视角')button.dataset.previewMode='orbit';
      }
      refreshPreviewButtons();
      workbenchForm.on('input', safe(({result,changed_keys}) => {
        if(changed_keys.includes('follow_camera')){state.followCamera=result.follow_camera;updateCameraPose();}
        if(changed_keys.includes('side')){for(const ref of references())applyDisplayPose(result.side,true,ref);}
      }));
      panel = new Panel('item_inspects_workbench', {name:'Item Inspects',icon:'pan_tool',condition:active,default_position:{slot:'right_bar'},component:{template:'<div class="item_inspects_form_host" style="padding:10px"></div>',mounted(){this.$el.append(workbenchForm.node);}}});
      for (const [id, name, fn] of [['new', '创建第一人称模型', createModel], ['first', 'Item Inspects：第一人称预览', firstPerson], ['orbit', 'Item Inspects：自由视角', exitPreview]]) {
        const action = new Action('item_inspects_' + id, {name, icon: 'pan_tool', click: safe(fn)});
        actions.push(action); MenuBar.addAction(action, 'tools');
      }
      onFrame = () => {if (active() && state.fp) {updateCameraPose();showHands();}};
      onProject = () => {exitPreview(); if (active()) {state.side = Project.item_inspects_preview?.side || 'right';state.nativeCamera = true;setTimeout(()=>{if(active())migrateProject();},0);try {state.item = core.parseName(Animation.all[0]?.name || 'minecraft:apple').item;} catch (_) {}}};
      onFinishedEdit=()=>{if(active())setTimeout(scanReferences,0);};
      onParsed=()=>{const project=Project;setTimeout(()=>{if(Project===project && active())migrateProject();},0);};
      Codecs.project.on('parsed',onParsed);
      Blockbench.on('finished_edit',onFinishedEdit);
      Blockbench.on('display_animation_frame', onFrame);
      Blockbench.on('select_project', onProject);
      onUndoCreate = ({save, aspects}) => {if (active() && aspects.item_inspects) save.item_inspects = {preview: structuredClone(Project.item_inspects_preview || {}), display: structuredClone(Project.item_inspects_resolved_display || {}), item: state.item};};
      onUndoLoad = ({save}) => {if (active() && save.item_inspects) {Project.item_inspects_preview=structuredClone(save.item_inspects.preview);Project.item_inspects_resolved_display=structuredClone(save.item_inspects.display);state.item=save.item_inspects.item;state.side=Project.item_inspects_preview.side || 'right';state.nativeCamera=Project.item_inspects_preview.native_camera !== false;if(state.fp)setCamera();}};
      Blockbench.on('create_undo_save', onUndoCreate);
      Blockbench.on('load_undo_save', onUndoLoad);
      api = {flushLoads:()=>loadQueue,addItem,addIK,bakeIK,exportAnimations,migrateProject,scanReferences,references,firstPerson, exitPreview, loadItem, createModel, bindAnimation, applyDisplayPose, exportData: model => core.exportProject(bakeIK(model)), state, resolveModel, setCamera, showHands};
      window.ItemInspectsWorkbench = api;
      if(active()){format.select();migrateProject();}
    },
    onunload() {
      if(animationLabelState){const {view,own}=animationLabelState;if(own)Object.defineProperty(view,'common_namespace',own);else delete view.common_namespace;view.$forceUpdate();animationLabelState=null;}
      exitPreview(); workbenchForm?.delete(); panel?.delete(); actions.forEach(a => a.delete()); actions.length = 0;
      Codecs.project.removeListener('parsed',onParsed);
      Blockbench.removeListener('finished_edit',onFinishedEdit);
      Blockbench.removeListener('display_animation_frame', onFrame);
      Blockbench.removeListener('select_project', onProject);
      Blockbench.removeListener('create_undo_save', onUndoCreate);
      Blockbench.removeListener('load_undo_save', onUndoLoad);
      format?.delete();namingOverride?.delete();bindingProperty?.delete(); previewProperty?.delete(); displayProperty?.delete(); delete window.ItemInspectsWorkbench;
      if (hiddenLegacyProperty && hiddenLegacyProperty.condition === legacyCondition) hiddenLegacyProperty.condition = oldLegacyCondition;
    }
  });
})();
