// SPDX-License-Identifier: AGPL-3.0-only
package dev.iteminspects.fabric.mixin;

import dev.iteminspects.client.InspectClient;
import net.minecraft.client.Minecraft;
import net.minecraft.server.packs.resources.ReloadableResourceManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Minecraft.class)
public abstract class ResourceReloadMixin {
    @Inject(method="<init>", at=@At("TAIL"))
    private void itemInspects$resourceReload(CallbackInfo ci) {
        Minecraft minecraft = (Minecraft)(Object)this;
        if (minecraft.getResourceManager() instanceof ReloadableResourceManager resources) {
            resources.registerReloadListener(InspectClient.reloadListener());
        }
    }
}
