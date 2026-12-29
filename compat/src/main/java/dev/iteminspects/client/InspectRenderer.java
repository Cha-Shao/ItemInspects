// SPDX-License-Identifier: AGPL-3.0-only
package dev.iteminspects.client;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.iteminspects.animation.*;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.player.PlayerRenderer;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.item.*;
import org.joml.Matrix4f;

/** Uses native item models and player arms with the format-1 rig transforms. */
public final class InspectRenderer {
    private InspectRenderer() {}
    public static void render(InspectAnimation animation,PoseStack poses,MultiBufferSource buffers,LocalPlayer player,int light,net.minecraft.client.renderer.ItemInHandRenderer handRenderer) {
        var minecraft=Minecraft.getInstance();
        long now=System.nanoTime();
        boolean actualLeft=player.getMainArm()==HumanoidArm.LEFT;
        boolean mirror=actualLeft!=animation.authoredLeft();
        var eye=animation.camera();
        Matrix4f toGame=new Matrix4f().scaling(mirror?-1f/16:1f/16,1f/16,1f/16)
            .translate(-(float)eye.x(),-(float)eye.y(),-(float)eye.z());
        Matrix4f basis=new Matrix4f().scaling(mirror?-1f/16:1f/16,1f/16,1f/16);
        Matrix4f view=new Matrix4f(basis).mul(RigTransforms.cameraDelta(animation,name->InspectClient.sample(name,now)).invert())
            .mul(new Matrix4f(basis).invert());
        for(var object:animation.objects()) {
            ItemStack stack;
            if(object.item().equals("current"))stack=player.getMainHandItem();
            else {
                var id=ResourceLocation.tryParse(object.item());
                if(id==null || !BuiltInRegistries.ITEM.containsKey(id))continue;
                var item=BuiltInRegistries.ITEM.get(id);
                stack=new ItemStack(item);
                if(player.getMainHandItem().getItem()==item)stack=player.getMainHandItem();
                else if(player.getOffhandItem().getItem()==item)stack=player.getOffhandItem();
            }
            if(stack.isEmpty())continue;
            var anchor=object.anchor();
            Matrix4f baseline=new Matrix4f().translation((float)anchor.origin().x(),(float)anchor.origin().y(),(float)anchor.origin().z())
                .rotateZYX(rad(anchor.rotation().z()),rad(anchor.rotation().y()),rad(anchor.rotation().x()));
            Matrix4f delta=new Matrix4f(view).mul(toGame).mul(RigTransforms.world(animation,object.bone(),name->InspectClient.sample(name,now)))
                .mul(baseline.invert()).mul(new Matrix4f(toGame).invert());
            poses.pushPose();poses.mulPoseMatrix(delta);poses.translate(actualLeft?-.56f:.56f,-.52f,-.72f);
            if(stack.is(Items.FILLED_MAP)) {
                ((dev.iteminspects.mixin.MapRendererAccessor)handRenderer).itemInspects$map(poses,buffers,light,stack);
            } else {
            minecraft.getItemRenderer().renderStatic(player,stack,
                actualLeft?ItemDisplayContext.FIRST_PERSON_LEFT_HAND:ItemDisplayContext.FIRST_PERSON_RIGHT_HAND,
                actualLeft,poses,buffers,player.level(),light,OverlayTexture.NO_OVERLAY,0);
            }
            poses.popPose();
        }
        if(player.isInvisible())return;
        var renderer=(PlayerRenderer)minecraft.getEntityRenderDispatcher().getRenderer(player);
        var model=renderer.getModel();
        boolean slim=player.getModelName().equals("slim");
        for(String bone:new String[]{"right_hand","left_hand"}) {
            boolean actualRight=mirror?!bone.equals("right_hand"):bone.equals("right_hand");
            var arm=actualRight?model.rightArm:model.leftArm;
            var initial=arm.getInitialPose();
            Matrix4f transform=new Matrix4f(view).mul(toGame)
                .mul(RigTransforms.world(animation,bone,name->InspectClient.sample(name,now)))
                .translate((actualRight?1f:-1f)*(slim?.5f:1f),2,0).scale(16,-16,-16);
            Matrix4f nativePart=new Matrix4f().translation(initial.x/16,initial.y/16,initial.z/16)
                .rotateZYX(actualRight?.1f:-.1f,initial.yRot,initial.xRot);
            transform.mul(nativePart.invert());
            poses.pushPose();poses.mulPoseMatrix(transform);
            if(actualRight)renderer.renderRightHand(poses,buffers,light,player);
            else renderer.renderLeftHand(poses,buffers,light,player);
            poses.popPose();
        }
    }
    private static float rad(double degrees) {return (float)Math.toRadians(degrees);}
}
