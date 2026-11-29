// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.mixin;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.*;
import net.minecraft.client.renderer.state.level.FirstPersonHandsAndItemsRenderState;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Invoker;

@Mixin(FirstPersonHandsAndItemsRenderer.class)
public interface MapRendererAccessor {
    @Invoker("renderMap")
    void itemInspects$map(PoseStack poses,SubmitNodeCollector collector,int light,ItemStack stack,boolean mainHand,FirstPersonHandsAndItemsRenderState state);
}
