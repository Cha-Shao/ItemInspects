// SPDX-License-Identifier: AGPL-3.0-only
package dev.iteminspects.mixin;
import dev.iteminspects.client.*;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.GuiGraphics;
import org.joml.Vector4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Gui.class)
public abstract class HudMixin {
    @Inject(method="renderCrosshair",at=@At("HEAD"))
    private void itemInspects$aim(GuiGraphics graphics,CallbackInfo ci) {
        graphics.pose().pushPose();
        var minecraft=Minecraft.getInstance();
        if(InspectClient.current()==null || !minecraft.options.getCameraType().isFirstPerson() || minecraft.screen!=null)return;
        var direction=InspectCameraAim.direction;
        if(direction.z>=-.0001f) {graphics.pose().translate(graphics.guiWidth()*2f,graphics.guiHeight()*2f,0);return;}
        var projection=minecraft.gameRenderer.getProjectionMatrix(minecraft.options.fov().get());
        var point=projection.transform(new Vector4f(direction,0));
        if(point.w<=.0001f)return;
        graphics.pose().translate(point.x/point.w*graphics.guiWidth()/2f,-point.y/point.w*graphics.guiHeight()/2f,0);
    }
    @Inject(method="renderCrosshair",at=@At("RETURN"))
    private void itemInspects$restoreAim(GuiGraphics graphics,CallbackInfo ci) {graphics.pose().popPose();}
}
