// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.mixin;
import dev.iteminspects.client.InspectClient;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Minecraft.class)
public abstract class MinecraftMixin {
    @Inject(method="<init>",at=@At("TAIL"))
    private void itemInspects$resourceReload(CallbackInfo ci) {InspectClient.registerResourceReload((Minecraft)(Object)this);}
    @Inject(method="tick",at=@At("TAIL"))
    private void itemInspects$tick(CallbackInfo ci) {InspectClient.tick((Minecraft)(Object)this);}
}
