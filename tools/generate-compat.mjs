// SPDX-License-Identifier: AGPL-3.0-only
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve,dirname,relative,join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const [version,output,loader='fabric']=process.argv.slice(2);
if(!version || !output)throw new Error('Usage: node tools/generate-compat.mjs <minecraft> <output>');
const modern=version.startsWith('26.');
const parts=modern?[1,21,11]:version.split('.').map(Number);
const atLeast=(minor,patch=0)=>parts[1]>minor || parts[1]===minor && (parts[2]||0)>=patch;
const base=join(root,'compat/src/main/java');
const files=new Map();
for(const entry of await readdir(base,{recursive:true,withFileTypes:true})) {
    if(entry.isFile() && entry.name.endsWith('.java')) {
        const path=join(entry.parentPath,entry.name);files.set(relative(base,path),path);
    }
}
for(const name of ['client/AnimationRepository.java','client/RigTransforms.java','client/InspectCameraAim.java','mixin/OptionsMixin.java','mixin/MinecraftMixin.java'])
    files.set(join('dev/iteminspects',name),join(root,'shared-client/src/main/java/dev/iteminspects',name));
for(const [name,path] of files) {
    const useModern=modern && ['CameraMixin.java','HudMixin.java'].includes(basename(name));
    const source=useModern?join(root,'shared-client/src/main/java',name):path;
    let code=await readFile(source,'utf8');
    if(atLeast(20,2))code=code.replace('player.getModelName().equals("slim")','player.getSkin().model()==net.minecraft.client.resources.PlayerSkin.Model.SLIM');
    if(atLeast(20,5))code=code.replaceAll('ItemStack.isSameItemSameTags','ItemStack.isSameItemSameComponents').replaceAll('mulPoseMatrix(', 'mulPose(');
    if(atLeast(20,5) && !atLeast(21))code=code
        .replace('private void itemInspects$aim(GuiGraphics graphics,CallbackInfo ci)', 'private void itemInspects$aim(GuiGraphics graphics,float partialTicks,CallbackInfo ci)')
        .replace('private void itemInspects$restoreAim(GuiGraphics graphics,CallbackInfo ci)', 'private void itemInspects$restoreAim(GuiGraphics graphics,float partialTicks,CallbackInfo ci)');
    if(atLeast(21))code=code.replace('private void itemInspects$aim(GuiGraphics graphics,CallbackInfo ci)', 'private void itemInspects$aim(GuiGraphics graphics,net.minecraft.client.DeltaTracker tracker,CallbackInfo ci)')
        .replace('private void itemInspects$restoreAim(GuiGraphics graphics,CallbackInfo ci)', 'private void itemInspects$restoreAim(GuiGraphics graphics,net.minecraft.client.DeltaTracker tracker,CallbackInfo ci)');
    if(atLeast(21,2)) {
        code=code.replace('BuiltInRegistries.ITEM.get(id)','BuiltInRegistries.ITEM.getValue(id)')
            .replace('renderer.renderRightHand(poses,buffers,light,player)', 'renderer.renderRightHand(poses,buffers,light,player.getSkin().texture(),player.isModelPartShown(net.minecraft.world.entity.player.PlayerModelPart.RIGHT_SLEEVE))')
            .replace('renderer.renderLeftHand(poses,buffers,light,player)', 'renderer.renderLeftHand(poses,buffers,light,player.getSkin().texture(),player.isModelPartShown(net.minecraft.world.entity.player.PlayerModelPart.LEFT_SLEEVE))');
        code=code.replace(/initial\.(x|y|z|xRot|yRot|zRot)\b/g,'initial.$1()');
    }
    if(atLeast(21,4)) {
        code=code.replace(/minecraft\.getItemRenderer\(\)\.renderStatic\(player,stack,[\s\S]*?OverlayTexture\.NO_OVERLAY,0\);/,
            `var state=new net.minecraft.client.renderer.item.ItemStackRenderState();
            minecraft.getItemModelResolver().updateForLiving(state,stack,
                actualLeft?ItemDisplayContext.FIRST_PERSON_LEFT_HAND:ItemDisplayContext.FIRST_PERSON_RIGHT_HAND,
                ${atLeast(21,5)?'':'actualLeft,'}player);
            state.render(poses,buffers,light,OverlayTexture.NO_OVERLAY);`);
    }
    if(atLeast(21,6) && basename(name)==='HudMixin.java')code=code.replaceAll('.pushPose()', '.pushMatrix()').replaceAll('.popPose()', '.popMatrix()')
        .replace('graphics.guiHeight()*2f,0)', 'graphics.guiHeight()*2f)')
        .replace('graphics.guiHeight()/2f,0)', 'graphics.guiHeight()/2f)');
    if(atLeast(21,9)) {
        code=code.replace('import net.minecraft.client.renderer.MultiBufferSource;', 'import net.minecraft.client.renderer.SubmitNodeCollector;');
        code=code.replaceAll('MultiBufferSource.BufferSource','SubmitNodeCollector').replaceAll('MultiBufferSource buffers','net.minecraft.client.renderer.SubmitNodeCollector buffers')
            .replaceAll('net.minecraft.client.renderer.entity.player.PlayerRenderer','net.minecraft.client.renderer.entity.player.AvatarRenderer')
            .replaceAll('PlayerRenderer','AvatarRenderer')
            .replace('var model=renderer.getModel();', 'var model=(net.minecraft.client.model.PlayerModel)renderer.getModel();')
            .replaceAll('net.minecraft.client.resources.PlayerSkin.Model.SLIM','net.minecraft.world.entity.player.PlayerModelType.SLIM')
            .replaceAll('player.getSkin().texture()','player.getSkin().body().texturePath()')
            .replace('state.render(poses,buffers,light,OverlayTexture.NO_OVERLAY)', 'state.submit(poses,buffers,light,OverlayTexture.NO_OVERLAY,0)')
            .replace('private static final String CATEGORY = "key.categories.item_inspects";', 'private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(net.minecraft.resources.ResourceLocation.fromNamespaceAndPath("item_inspects", "general"));');
    }
    if(atLeast(21,11))code=code.replaceAll('ResourceLocation','Identifier').replace('BlockGetter level,Entity entity','net.minecraft.world.level.Level level,Entity entity')
        .replace('net.minecraft.client.model.PlayerModel','net.minecraft.client.model.player.PlayerModel').replace('.getPosition()', '.position()');
    if(modern && version.startsWith('26.1'))code=code.replaceAll('minecraft.gui.screen()', 'minecraft.screen')
        .replaceAll('net.minecraft.client.gui.Hud', 'net.minecraft.client.gui.Gui').replace('@Mixin(Hud.class)', '@Mixin(Gui.class)')
        .replaceAll('minecraft.gameRenderer.gameRenderState()', 'minecraft.gameRenderer.getGameRenderState()');
    if(version==='26.2')code=code.replaceAll('minecraft.screen', 'minecraft.gui.screen()').replace('method="renderHandsWithItems"', 'method="submitHandsWithItems"');
    const dest=join(output,name);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,code);
}
if(loader==='neoforge') {
    const entrypoint='dev/iteminspects/neoforge/ItemInspectsNeoForge.java';
    const dest=join(output,entrypoint);
    await mkdir(dirname(dest),{recursive:true});
    if(atLeast(21,4)) {
        // NeoForge sorts and freezes the listener list after AddClientReloadListenersEvent.
        const source=await readFile(join(root,'neoforge/src/main/java',entrypoint),'utf8');
        await writeFile(dest,atLeast(21,11)?source:source.replace(/\bIdentifier(?=[.;])/g,'ResourceLocation'));
    } else {
        const legacy=version==='1.20.1';
        const api=legacy?'net.minecraftforge':'net.neoforged';
        const subscriber=atLeast(20,5)?'EventBusSubscriber':'Mod.EventBusSubscriber';
        await writeFile(dest,`// SPDX-License-Identifier: AGPL-3.0-only
package dev.iteminspects.neoforge;

import dev.iteminspects.client.InspectClient;
import ${api}.api.distmarker.Dist;
import ${api}.${legacy?'eventbus':'bus'}.api.SubscribeEvent;
import ${api}.fml.common.Mod;
import ${api}.fml.common.${subscriber};
import ${legacy?api:api+'.neoforge'}.client.event.RegisterClientReloadListenersEvent;

@Mod("item_inspects")
public final class ItemInspectsNeoForge {
    @EventBusSubscriber(modid="item_inspects", value=Dist.CLIENT, bus=EventBusSubscriber.Bus.MOD)
    public static final class ClientEvents {
        @SubscribeEvent
        public static void registerReloadListeners(RegisterClientReloadListenersEvent event) {
            event.registerReloadListener(InspectClient.reloadListener());
        }
    }
}
`);
    }
}
