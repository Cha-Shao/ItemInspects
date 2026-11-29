// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.iteminspects.animation.*;
import net.minecraft.client.*;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.item.ItemStack;
import net.minecraft.server.packs.resources.ReloadableResourceManager;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;

public final class InspectClient {
    private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(net.minecraft.resources.Identifier.fromNamespaceAndPath("item_inspects", "general"));
    public static final KeyMapping INSPECT = new KeyMapping("key.item_inspects.inspect", InputConstants.KEY_R, CATEGORY);
    private static final AnimationRepository REPOSITORY = new AnimationRepository();
    private static final AnimationPlayer PLAYER = new AnimationPlayer();
    private static InspectAnimation animation;
    private static ItemStack held = ItemStack.EMPTY;
    private static ItemStack heldOffhand = ItemStack.EMPTY;
    private InspectClient() {}
    public static void registerResourceReload(Minecraft minecraft) {
        if(minecraft.getResourceManager() instanceof ReloadableResourceManager resources)
            resources.registerReloadListener((ResourceManagerReloadListener) manager -> minecraft.execute(() -> {cancel();REPOSITORY.invalidate();}));
    }
    public static void tick(Minecraft minecraft) {
        boolean inspect = false;
        while (INSPECT.consumeClick()) inspect = true;
        if (minecraft.player == null || minecraft.level == null || minecraft.gui.screen() != null || !minecraft.options.getCameraType().isFirstPerson()) {cancel();return;}
        var player = minecraft.player;
        if (player.isUsingItem() || player.isSpectator() || minecraft.options.keyAttack.isDown() || minecraft.options.keyUse.isDown()) {cancel();return;}
        if (animation != null && (!ItemStack.isSameItemSameComponents(held,player.getMainHandItem()) || (animation.item().contains("+") && !ItemStack.isSameItemSameComponents(heldOffhand,player.getOffhandItem())) || !PLAYER.isPlaying(System.nanoTime()))) cancel();
        if (inspect) {
            if (player.getMainHandItem().isEmpty()) return;
            String id = BuiltInRegistries.ITEM.getKey(player.getMainHandItem().getItem()).toString();
            String offhand=BuiltInRegistries.ITEM.getKey(player.getOffhandItem().getItem()).toString();
            var selected = REPOSITORY.choose(minecraft,id,offhand);
            if (selected == null) {cancel();return;}
            animation = selected;held = player.getMainHandItem().copy();heldOffhand=player.getOffhandItem().copy();PLAYER.play(selected.clip(),System.nanoTime());
        }
    }
    public static InspectAnimation current() {
        if (animation != null && !PLAYER.isPlaying(System.nanoTime())) cancel();
        return animation;
    }
    public static AnimationPlayer.Pose sample(String bone, long now) {return PLAYER.sample(bone,now);}
    public static void cancel() {animation=null;held=ItemStack.EMPTY;heldOffhand=ItemStack.EMPTY;PLAYER.cancel();}
}
