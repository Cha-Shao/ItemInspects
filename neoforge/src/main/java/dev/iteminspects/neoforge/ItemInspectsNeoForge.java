// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.neoforge;

import dev.iteminspects.client.InspectClient;
import net.minecraft.resources.Identifier;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.client.event.AddClientReloadListenersEvent;

@Mod(value="item_inspects",dist=Dist.CLIENT)
public final class ItemInspectsNeoForge {
    public ItemInspectsNeoForge(IEventBus modBus) {
        modBus.addListener(ItemInspectsNeoForge::registerReloadListeners);
    }

    private static void registerReloadListeners(AddClientReloadListenersEvent event) {
        event.addListener(Identifier.fromNamespaceAndPath("item_inspects", "animations"), InspectClient.reloadListener());
    }
}
