// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.client;

import com.google.gson.JsonParser;
import dev.iteminspects.animation.*;
import net.minecraft.client.Minecraft;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.nio.file.*;
import java.io.*;
import java.util.*;

public final class AnimationRepository {
    private static final Logger LOG = LoggerFactory.getLogger("ItemInspects");
    private Map<String, AnimationPool> pools = Map.of();
    private boolean loaded;
    public void invalidate() {loaded = false;}
    public int reload(Minecraft minecraft) {
        Map<String, InspectAnimation> byName = new LinkedHashMap<>();
        minecraft.getResourceManager().listResources("inspects", id -> id.getPath().endsWith(".json")).entrySet().stream().forEach(entry -> {
            var id=entry.getKey();var resource=entry.getValue();
            try (Reader reader = resource.openAsReader()) {read(byName, reader, id.getPath());}
            catch (Exception e) {LOG.warn("Cannot load inspect animation {}", id, e);}
        });
        Path directory = minecraft.gameDirectory.toPath().resolve("config/item-inspects/animations");
        try {
            Files.createDirectories(directory);
            try (var paths = Files.walk(directory)) {
                for (var file : paths.filter(Files::isRegularFile).filter(p -> p.toString().endsWith(".json")).sorted().toList()) {
                    try (Reader reader = Files.newBufferedReader(file)) {read(byName, reader, directory.relativize(file).toString().replace('\\', '/'));}
                    catch (Exception e) {LOG.warn("Cannot load inspect animation {}", file, e);}
                }
            }
        } catch (IOException e) {LOG.warn("Cannot read inspect animation directory", e);}
        Map<String,List<InspectAnimation>> grouped = new HashMap<>();
        for (var animation : byName.values()) grouped.computeIfAbsent(animation.item(), id -> new ArrayList<>()).add(animation);
        Map<String,AnimationPool> next = new HashMap<>();
        grouped.forEach((id, animations) -> {
            try {var pool = new AnimationPool(animations);next.put(id,pool);if(pool.totalWeight()>100)LOG.info("Normalized inspect weights for {} (total {})",id,pool.totalWeight());}
            catch (Exception e) {LOG.warn("Invalid animation pool for {}", id, e);}
        });
        pools = Map.copyOf(next);loaded = true;
        LOG.info("Loaded {} inspect animations for {} items",byName.size(),pools.size());return byName.size();
    }
    private static void read(Map<String,InspectAnimation> target, Reader reader, String source) {
        var json = JsonParser.parseReader(reader).getAsJsonObject();
        String relative=source.startsWith("inspects/")?source.substring(9):source;
        int slash=relative.indexOf('/');
        if(slash<1 || !relative.endsWith(".json"))throw new IllegalArgumentException("Expected namespace/item.comment.random50.json");
        String path=relative.substring(0,relative.length()-5);
        var suffix=java.util.regex.Pattern.compile("^(.+?)\\.([a-z0-9_.-]+)\\.random((?:\\d+(?:\\.\\d+)?|\\.\\d+))$").matcher(path);
        boolean variant=suffix.matches();
        String item=triggerFromPath(variant?suffix.group(1):path);
        String name=item+(variant?"."+suffix.group(2)+".random"+suffix.group(3):"");
        json.addProperty("name",name);json.addProperty("item",item);
        var animation = InspectAnimation.parse(json);
        String identity=animation.item()+"#"+(animation.variant()==null?"":animation.variant());
        if(target.put(identity,animation)!=null) LOG.info("Overrode animation {} from {}", animation.name(), source);
    }
    private static String triggerFromPath(String path) {
        int slash=path.indexOf('/');
        if(slash<1)throw new IllegalArgumentException("Missing item namespace");
        int pair=path.indexOf("/_offhand_/");
        if(pair>=0)return triggerFromPath(path.substring(0,pair))+"+"+triggerFromPath(path.substring(pair+11));
        String value=path.substring(slash+1);
        if(value.startsWith("_patterns_/"))value=value.substring(11)+"~";
        return path.substring(0,slash)+":"+value;
    }
    public InspectAnimation choose(Minecraft minecraft, String id, String offhand) {
        if (!loaded) reload(minecraft);
        var pool = pools.get(id+"+"+offhand);
        if(pool==null)pool=pools.get(id);
        if(pool==null)pool=pools.entrySet().stream().filter(e->e.getKey().contains("~") && matches(e.getKey(),id,offhand))
            .sorted(Comparator.<Map.Entry<String,AnimationPool>>comparingInt(e->specificity(e.getKey())).reversed()
                .thenComparing(e->!e.getKey().contains("+")).thenComparing(Map.Entry::getKey))
            .map(Map.Entry::getValue).findFirst().orElse(null);
        return pool == null ? null : pool.choose(java.util.concurrent.ThreadLocalRandom.current().nextDouble());
    }
    private static int specificity(String trigger){return trigger.replace("~", "").replace("+", "").length();}
    private static boolean matches(String trigger,String main,String offhand) {
        String[] parts=trigger.split("\\+",-1);
        return matchesItem(parts[0],main) && (parts.length==1 || matchesItem(parts[1],offhand));
    }
    private static boolean matchesItem(String pattern,String item) {
        return pattern.endsWith("~")?item.startsWith(pattern.substring(0,pattern.length()-1)):pattern.equals(item);
    }
}
