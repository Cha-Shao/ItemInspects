// SPDX-License-Identifier: AGPL-3.0-only
import dev.iteminspects.animation.AnimationPlayer;
import dev.iteminspects.client.AnimationRepository;
import dev.iteminspects.client.InspectClient;
import dev.iteminspects.neoforge.ItemInspectsNeoForge;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import net.minecraft.SharedConstants;
import net.minecraft.client.resources.model.EquipmentAssetManager;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.Bootstrap;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.ReloadableResourceManager;
import net.minecraft.util.Unit;
import net.neoforged.bus.api.BusBuilder;
import net.neoforged.fml.ModList;
import net.neoforged.fml.event.IModBusEvent;
import net.neoforged.fml.loading.LoadingModList;
import net.neoforged.neoforge.client.event.AddClientReloadListenersEvent;

/** Exercise NeoForge 1.21.8's client listener ordering without a game window. */
public final class NeoForgeReloadCheck {
    @SuppressWarnings("deprecation") // Seed a vanilla listener before NeoForge freezes the list.
    public static void main(String[] args) throws Exception {
        LoadingModList.of(List.of(), List.of(), List.of(), List.of(), Map.of());
        ModList.of(List.of(), List.of());
        SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();

        var bus = BusBuilder.builder().markerType(IModBusEvent.class).build();
        new ItemInspectsNeoForge(bus);
        try (var resources = new ReloadableResourceManager(PackType.CLIENT_RESOURCES)) {
            resources.registerReloadListener(new EquipmentAssetManager());
            var event = new AddClientReloadListenersEvent(resources);
            bus.post(event);
            resources.updateListenersFrom(event);
            var listener = event.getRegistry().get(ResourceLocation.parse("item_inspects:animations"));
            if (listener == null || resources.getListeners().size() != 2 || !resources.getListeners().contains(listener))
                throw new AssertionError("Expected one Item Inspects listener after NeoForge sorting");

            var repository = clientField("REPOSITORY");
            var loaded = AnimationRepository.class.getDeclaredField("loaded");
            loaded.setAccessible(true);
            var player = (AnimationPlayer) clientField("PLAYER");
            for (int i = 0; i < 2; i++) {
                loaded.setBoolean(repository, true);
                player.play(new AnimationPlayer.Clip("test", 1, Map.of()), 0);
                resources.createReload(Runnable::run, Runnable::run,
                    CompletableFuture.completedFuture(Unit.INSTANCE), List.of()).done().join();
                if (loaded.getBoolean(repository) || player.isPlaying(0))
                    throw new AssertionError("Reload must invalidate the animation cache and cancel playback");
            }
        }
        System.out.println("PASS: NeoForge client registration and repeated resource reloads");
    }

    private static Object clientField(String name) throws ReflectiveOperationException {
        var field = InspectClient.class.getDeclaredField(name);
        field.setAccessible(true);
        return field.get(null);
    }
}
