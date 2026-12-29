// SPDX-License-Identifier: AGPL-3.0-only
package dev.iteminspects.mixin;
import com.mojang.blaze3d.vertex.PoseStack;
import dev.iteminspects.client.*;
import net.minecraft.client.renderer.*;
import net.minecraft.client.player.LocalPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ItemInHandRenderer.class)
public abstract class HandsRendererMixin {
    @Inject(method="renderHandsWithItems",at=@At("HEAD"),cancellable=true)
    private void itemInspects$render(float partialTicks,PoseStack poses,MultiBufferSource.BufferSource buffers,
            LocalPlayer player,int light,CallbackInfo ci) {
        var animation=InspectClient.current();
        if(animation!=null) {
            InspectRenderer.render(animation,poses,buffers,player,light,(ItemInHandRenderer)(Object)this);
            ci.cancel();
        }
    }
}
