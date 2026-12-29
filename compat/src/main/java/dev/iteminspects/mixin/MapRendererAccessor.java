// SPDX-License-Identifier: AGPL-3.0-only
package dev.iteminspects.mixin;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.ItemInHandRenderer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Invoker;

@Mixin(ItemInHandRenderer.class)
public interface MapRendererAccessor {
    @Invoker("renderMap")
    void itemInspects$map(PoseStack poses,MultiBufferSource buffers,int light,ItemStack stack);
}
