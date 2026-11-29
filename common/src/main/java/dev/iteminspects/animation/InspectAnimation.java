// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.animation;

import com.google.gson.*;
import java.util.*;
import dev.iteminspects.animation.AnimationPlayer.*;

/** Immutable format-1 authoring data. Reference images are never loaded by the mod. */
public record InspectAnimation(String name, String item, String variant, Double weight, Clip clip,
        Map<String, Rest> rest, List<HandCube> hands, boolean authoredLeft, Vec3 camera, Map<String,String> parents, List<ItemObject> objects) {
    public record ItemObject(String bone,String item,Rest anchor) {}
    public InspectAnimation(String name,String item,String variant,Double weight,Clip clip,Map<String,Rest> rest,List<HandCube> hands,boolean authoredLeft,Vec3 camera) {
        this(name,item,variant,weight,clip,rest,hands,authoredLeft,camera,Map.of(),List.of());
    }
    public record Rest(Vec3 origin, Vec3 rotation) {}
    public record Face(double[] uv, int rotation) {}
    public record HandCube(String bone, String name, Vec3 from, Vec3 to, Vec3 origin, Vec3 rotation,
                           double inflate, Map<String, Face> faces) {}
    private static final Set<String> BONES = Set.of("root", "right_hand", "left_hand", "item");
    private static final java.util.regex.Pattern NAME = java.util.regex.Pattern.compile(
        "^([a-z0-9_.-]+):([a-z0-9_./~-]+?)(?:\\+([a-z0-9_.-]+):([a-z0-9_./~-]+?))?(?:\\.([a-z0-9_.-]+)\\.random((?:\\d+(?:\\.\\d+)?|\\.\\d+)))?$");

    public static InspectAnimation parse(JsonObject json) {
        int format=json.get("format").getAsInt();
        if(format!=1)throw new IllegalArgumentException("Expected animation format 1; re-export from Blockbench");
        String name = json.get("name").getAsString();
        var match = NAME.matcher(name);
        if (!match.matches()) throw new IllegalArgumentException("Invalid animation name: " + name);
        for (String segment : match.group(2).split("/", -1))
            if (segment.isEmpty() || segment.equals(".") || segment.equals("..")) throw new IllegalArgumentException("Invalid item path");
        for(String value:new String[]{match.group(2),match.group(4)})if(value!=null) {
            if(value.contains("~") && (!value.matches("[a-z0-9_./-]+~") || value.endsWith("/~")))throw new IllegalArgumentException("Wildcard must follow an item prefix at the end");
            for(String segment:value.split("/",-1))if(segment.isEmpty()||segment.equals(".")||segment.equals("..")||segment.equals("_patterns_")||segment.equals("_offhand_"))throw new IllegalArgumentException("Invalid or reserved trigger path");
        }
        String item = match.group(1) + ":" + match.group(2);
        if(match.group(3)!=null)item+="+"+match.group(3)+":"+match.group(4);
        String variant = match.group(5);
        Double weight = match.group(6) == null ? null : finite(Double.parseDouble(match.group(6)));
        if (weight != null && weight == 0) {variant=null;weight=null;}
        if (json.has("item") && !json.get("item").getAsString().equals(item)) throw new IllegalArgumentException("Item/name mismatch");
        Map<String, Rest> rest = new HashMap<>();
        for (String bone : json.getAsJsonObject("rest").keySet()) {
            var value = json.getAsJsonObject("rest").getAsJsonObject(bone);
            rest.put(bone, new Rest(vector(value.getAsJsonArray("origin")), vector(value.getAsJsonArray("rotation"))));
        }
        Map<String, Track> tracks = new HashMap<>();
        for (var entry : json.getAsJsonObject("tracks").entrySet()) {
            if (!rest.containsKey(entry.getKey())) throw new IllegalArgumentException("Unknown bone");
            var track = entry.getValue().getAsJsonObject();
            tracks.put(entry.getKey(), new Track(channel(track.getAsJsonArray("position")), channel(track.getAsJsonArray("rotation"))));
        }
        Clip clip = new Clip(name, finite(json.get("length_seconds").getAsDouble()), tracks);
        if (clip.lengthSeconds() > 600) throw new IllegalArgumentException("Animation exceeds 10 minutes");
        // Geometry always comes from the native player model.
        List<HandCube> cubes = List.of();
        var preview = json.getAsJsonObject("preview");
        if (!preview.get("basis").getAsString().equals("blockbench_java_display")) throw new IllegalArgumentException("Unsupported authoring coordinate basis");
        boolean left = preview.has("side") && preview.get("side").getAsString().equals("left");
        Map<String,String> parents=new HashMap<>();
        List<ItemObject> objects=new ArrayList<>();
        {
            for(var entry:json.getAsJsonObject("parents").entrySet()) {
                String child=entry.getKey(),parent=entry.getValue().getAsString();
                if(!rest.containsKey(child)||!rest.containsKey(parent)||child.equals("root"))throw new IllegalArgumentException("Invalid parent");
                parents.put(child,parent);
            }
            for(String bone:rest.keySet()) {
                Set<String> visited=new HashSet<>();String node=bone;
                while(!node.equals("root")){if(!visited.add(node)||!parents.containsKey(node))throw new IllegalArgumentException("Broken or cyclic hierarchy");node=parents.get(node);}
            }
            for(var value:json.getAsJsonArray("objects")) {
                var o=value.getAsJsonObject();String bone=o.get("bone").getAsString(),id=o.get("item").getAsString();
                if(!rest.containsKey(bone)||!(id.equals("current")||id.matches("[a-z0-9_.-]+:[a-z0-9_./-]+")))throw new IllegalArgumentException("Invalid item binding");
                var anchor=o.getAsJsonObject("anchor");
                objects.add(new ItemObject(bone,id,new Rest(vector(anchor.getAsJsonArray("origin")),vector(anchor.getAsJsonArray("rotation")))));
            }
            if(objects.isEmpty())throw new IllegalArgumentException("No item objects");
        }
        if(!rest.keySet().containsAll(Set.of("root","right_hand","left_hand")))throw new IllegalArgumentException("Missing rig controls");
        return new InspectAnimation(name,item,variant,weight,clip,Map.copyOf(rest),List.copyOf(cubes),left,
            vector(preview.getAsJsonArray("camera")),Map.copyOf(parents),List.copyOf(objects));
    }
    private static List<Keyframe> channel(JsonArray input) {
        List<Keyframe> result = new ArrayList<>();
        if (input == null) return result;
        if (input.size() > 100_000) throw new IllegalArgumentException("Too many keyframes");
        for (var entry : input) {
            var k = entry.getAsJsonObject();
            result.add(new Keyframe(finite(k.get("time").getAsDouble()), vector(k.getAsJsonArray("value")),
                switch (k.get("interpolation").getAsString()) {case "linear" -> Interpolation.LINEAR; case "step" -> Interpolation.STEP; case "catmullrom" -> Interpolation.CATMULLROM;case "bezier" -> Interpolation.BEZIER;default -> throw new IllegalArgumentException("Unsupported interpolation");},
                new Bezier(optionalVector(k,"bezier_left_time",new Vec3(-.1,-.1,-.1)),optionalVector(k,"bezier_left_value",Vec3.ZERO),
                    optionalVector(k,"bezier_right_time",new Vec3(.1,.1,.1)),optionalVector(k,"bezier_right_value",Vec3.ZERO))));
        }
        result.sort(Comparator.comparingDouble(Keyframe::time)); return result;
    }
    private static Vec3 vector(JsonArray value) {
        if (value == null || value.size() != 3) throw new IllegalArgumentException("Expected three-vector");
        return new Vec3(finite(value.get(0).getAsDouble()),finite(value.get(1).getAsDouble()),finite(value.get(2).getAsDouble()));
    }
    private static Vec3 optionalVector(JsonObject object,String key,Vec3 fallback) {return object.has(key)?vector(object.getAsJsonArray(key)):fallback;}
    private static double finite(double value) {if (!Double.isFinite(value)) throw new IllegalArgumentException("Non-finite value"); return value;}
}
