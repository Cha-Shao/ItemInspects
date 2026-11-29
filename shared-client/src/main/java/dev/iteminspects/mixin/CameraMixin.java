// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.mixin;

import dev.iteminspects.client.*;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import org.joml.*;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Camera.class)
public abstract class CameraMixin {
    @Shadow @Final private Quaternionf rotation;
    @Shadow @Final private Vector3f forwards;
    @Shadow @Final private Vector3f up;
    @Shadow @Final private Vector3f left;
    @Shadow private int matrixPropertiesDirty;
    @Shadow protected abstract void setPosition(double x,double y,double z);

    @Inject(method="update",at=@At(value="INVOKE",target="Lnet/minecraft/client/Camera;alignWithEntity(F)V",shift=At.Shift.AFTER))
    private void itemInspects$camera(DeltaTracker tracker,CallbackInfo ci) {
        InspectCameraAim.reset();
        var minecraft=Minecraft.getInstance();
        var animation=InspectClient.current();
        if(animation==null || !minecraft.options.getCameraType().isFirstPerson() || minecraft.gui.screen()!=null)return;
        long now=System.nanoTime();
        Matrix4f delta=RigTransforms.cameraDelta(animation,name->InspectClient.sample(name,now));
        boolean actualLeft=minecraft.player!=null && minecraft.player.getMainArm()==net.minecraft.world.entity.HumanoidArm.LEFT;
        Matrix4f basis=new Matrix4f().scaling(actualLeft!=animation.authoredLeft()?-1f/16:1f/16,1f/16,1f/16);
        delta=new Matrix4f(basis).mul(delta).mul(new Matrix4f(basis).invert());
        Vector3f offset=delta.getTranslation(new Vector3f()).rotate(rotation);
        var position=((Camera)(Object)this).position();
        setPosition(position.x+offset.x,position.y+offset.y,position.z+offset.z);
        Quaternionf cameraRotation=delta.getUnnormalizedRotation(new Quaternionf()).normalize();
        InspectCameraAim.update(cameraRotation);
        rotation.mul(cameraRotation).normalize();
        rotation.transform(new Vector3f(0,0,-1),forwards);
        rotation.transform(new Vector3f(0,1,0),up);
        rotation.transform(new Vector3f(-1,0,0),left);
        matrixPropertiesDirty|=3;
    }
}
