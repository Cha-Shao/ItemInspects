// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.client;

import com.mojang.blaze3d.vertex.*;
import dev.iteminspects.animation.*;
import dev.iteminspects.animation.AnimationPlayer.*;
import dev.iteminspects.animation.InspectAnimation.*;
import dev.iteminspects.mixin.MapRendererAccessor;
import net.minecraft.client.renderer.*;
import net.minecraft.client.renderer.state.level.*;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.entity.HumanoidArm;
import org.joml.Matrix4f;

/** Applies only animated deltas to the game's original item render state. */
public final class InspectRenderer {
    private InspectRenderer() {}
    public static void submit(InspectAnimation animation,PoseStack poses,SubmitNodeCollector collector,
            PlayerRenderState player,FirstPersonHandsAndItemsRenderState hands,FirstPersonHandsAndItemsRenderer renderer) {
        long now=System.nanoTime();
        var avatar=player.avatarRenderState;
        boolean actualLeft=avatar.mainArm==HumanoidArm.LEFT;
        boolean mirror=actualLeft!=animation.authoredLeft();
        Vec3 eye=animation.camera();
        Matrix4f toGame=new Matrix4f().scaling(mirror?-1f/16:1f/16,1f/16,1f/16)
            .translate(-(float)eye.x(),-(float)eye.y(),-(float)eye.z());
        Matrix4f basis=new Matrix4f().scaling(mirror?-1f/16:1f/16,1f/16,1f/16);
        Matrix4f view=new Matrix4f(basis).mul(RigTransforms.cameraDelta(animation,name->InspectClient.sample(name,now)).invert())
            .mul(new Matrix4f(basis).invert());
        {
            var minecraft=net.minecraft.client.Minecraft.getInstance();
            for(var object:animation.objects()) {
                net.minecraft.world.item.ItemStack stack;
                if(object.item().equals("current"))stack=hands.mainHandItem;
                else {
                    var id=net.minecraft.resources.Identifier.tryParse(object.item());
                    if(id==null || !net.minecraft.core.registries.BuiltInRegistries.ITEM.containsKey(id))continue;
                    var item=net.minecraft.core.registries.BuiltInRegistries.ITEM.getValue(id);
                    stack=new net.minecraft.world.item.ItemStack(item);
                    if(hands.mainHandItem.getItem()==item)stack=hands.mainHandItem;
                    else if(hands.offHandItem.getItem()==item)stack=hands.offHandItem;
                }
                if(stack.isEmpty())continue;
                var renderState=new net.minecraft.client.renderer.item.ItemStackRenderState();
                var context=actualLeft?net.minecraft.world.item.ItemDisplayContext.FIRST_PERSON_LEFT_HAND:net.minecraft.world.item.ItemDisplayContext.FIRST_PERSON_RIGHT_HAND;
                minecraft.getItemModelResolver().updateForLiving(renderState,stack,context,minecraft.player);
                Rest anchor=object.anchor();
                Matrix4f baseline=new Matrix4f().translation((float)anchor.origin().x(),(float)anchor.origin().y(),(float)anchor.origin().z())
                    .rotateZYX(rad(anchor.rotation().z()),rad(anchor.rotation().y()),rad(anchor.rotation().x()));
                Matrix4f delta=new Matrix4f(view).mul(toGame).mul(world(animation,object.bone(),now,true)).mul(baseline.invert()).mul(new Matrix4f(toGame).invert());
                poses.pushPose();poses.mulPose(delta);poses.translate(actualLeft?-.56f:.56f,-.52f,-.72f);
                if(stack.has(DataComponents.MAP_ID))((MapRendererAccessor)renderer).itemInspects$map(poses,collector,avatar.lightCoords,stack,true,hands);
                else renderState.submit(poses,collector,avatar.lightCoords,OverlayTexture.NO_OVERLAY,0);
                poses.popPose();
            }
        }
        if(avatar.isInvisible) return;
        var minecraft=net.minecraft.client.Minecraft.getInstance();
        var playerRenderer=minecraft.getEntityRenderDispatcher().getRenderer(avatar);
        var model=playerRenderer.getModel();
        boolean slim=avatar.skin.model()==net.minecraft.world.entity.player.PlayerModelType.SLIM;
        for(String bone:new String[]{"right_hand","left_hand"}) {
            boolean authoredRight=bone.equals("right_hand");
            boolean actualRight=mirror?!authoredRight:authoredRight;
            var arm=actualRight?model.rightArm:model.leftArm;
            var initial=arm.getInitialPose();
            // Native hands use model units (1/16), +Y down and +Z forward.
            // Align their center to the BB reference without using its cube geometry.
            Matrix4f transform=new Matrix4f(view).mul(toGame).mul(world(animation,bone,now,true))
                .translate((actualRight?1f:-1f)*(slim?.5f:1f),2,0)
                .scale(16,-16,-16);
            Matrix4f nativePart=new Matrix4f().translation(initial.x()/16,initial.y()/16,initial.z()/16)
                .rotateZYX(actualRight?.1f:-.1f,initial.yRot(),initial.xRot())
                .scale(initial.xScale(),initial.yScale(),initial.zScale());
            transform.mul(nativePart.invert());
            poses.pushPose();poses.mulPose(transform);
            if(actualRight)playerRenderer.renderRightHand(poses,collector,avatar.lightCoords,avatar.skin.body().texturePath(),avatar.showRightSleeve);
            else playerRenderer.renderLeftHand(poses,collector,avatar.lightCoords,avatar.skin.body().texturePath(),avatar.showLeftSleeve);
            poses.popPose();
        }
    }

    static Matrix4f world(InspectAnimation animation,String bone,long now,boolean animated) {
        return RigTransforms.world(animation,bone,animated?name->InspectClient.sample(name,now):null);
    }
    private static float rad(double degrees) {return (float)Math.toRadians(degrees);}
}
