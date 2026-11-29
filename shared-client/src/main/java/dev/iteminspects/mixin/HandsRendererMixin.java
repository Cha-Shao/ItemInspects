// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.mixin;
import com.mojang.blaze3d.vertex.PoseStack;
import dev.iteminspects.client.*;
import net.minecraft.client.renderer.*;
import net.minecraft.client.renderer.state.level.*;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(FirstPersonHandsAndItemsRenderer.class)
public abstract class HandsRendererMixin {
    @Inject(method="submitHandsWithItems",at=@At("HEAD"),cancellable=true)
    private void itemInspects$render(float partialTicks,PoseStack poses,SubmitNodeCollector collector,
            PlayerRenderState player,FirstPersonHandsAndItemsRenderState hands,CallbackInfo ci) {
        var animation=InspectClient.current();
        if(animation!=null && player.avatarRenderState!=null && hands.handRenderSelection!=null) {
            InspectRenderer.submit(animation,poses,collector,player,hands,(FirstPersonHandsAndItemsRenderer)(Object)this);
            ci.cancel();
        }
    }
}
