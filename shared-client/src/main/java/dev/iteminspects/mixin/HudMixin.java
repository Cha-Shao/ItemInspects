// SPDX-License-Identifier: AGPL-3.0-only
package dev.iteminspects.mixin;

import dev.iteminspects.client.*;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.Hud;
import org.joml.Vector4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Hud.class)
public abstract class HudMixin {
    @Inject(method="extractCrosshair",at=@At("HEAD"))
    private void itemInspects$aim(GuiGraphicsExtractor graphics,DeltaTracker tracker,CallbackInfo ci) {
        graphics.pose().pushMatrix();
        var minecraft=Minecraft.getInstance();
        if(InspectClient.current()==null || !minecraft.options.getCameraType().isFirstPerson()
                || minecraft.gui.screen()!=null)return;
        var direction=InspectCameraAim.direction;
        if(direction.z>=-.0001f) {
            // The original aim is behind the camera: move the entire crosshair outside the viewport.
            graphics.pose().translate(graphics.guiWidth()*2f,graphics.guiHeight()*2f);
            return;
        }
        var projection=minecraft.gameRenderer.gameRenderState().levelRenderState.cameraRenderState.projectionMatrix;
        if(projection==null)return;
        var point=projection.transform(new Vector4f(direction,0));
        if(point.w<=.0001f)return;
        graphics.pose().translate(point.x/point.w*graphics.guiWidth()/2f,
                -point.y/point.w*graphics.guiHeight()/2f);
    }

    @Inject(method="extractCrosshair",at=@At("RETURN"))
    private void itemInspects$restoreAim(GuiGraphicsExtractor graphics,DeltaTracker tracker,CallbackInfo ci) {
        graphics.pose().popMatrix();
    }
}
