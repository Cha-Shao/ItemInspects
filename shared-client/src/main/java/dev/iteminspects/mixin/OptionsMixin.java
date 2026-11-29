// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.mixin;
import dev.iteminspects.client.InspectClient;
import net.minecraft.client.*;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.*;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import java.util.Arrays;

@Mixin(Options.class)
public abstract class OptionsMixin {
    @Shadow @Final @Mutable public KeyMapping[] keyMappings;
    @Inject(method="<init>", at=@At(value="INVOKE", target="Lnet/minecraft/client/Options;load()V"))
    private void itemInspects$registerKeys(CallbackInfo ci) {
        int n=keyMappings.length;keyMappings=Arrays.copyOf(keyMappings,n+1);
        keyMappings[n]=InspectClient.INSPECT;
    }
}
