// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.animation;
import java.util.*;

/** One random draw per trigger; the unused percentage belongs to the default branch. */
public final class AnimationPool {
    private final InspectAnimation fallback;
    private final List<InspectAnimation> variants;
    private final double total, defaultWeight;
    public AnimationPool(Collection<InspectAnimation> animations) {
        InspectAnimation found = null; var random = new ArrayList<InspectAnimation>(); var ids = new HashSet<String>(); double sum = 0;
        for (var animation : animations) {
            if (animation.variant() == null) {if (found != null) throw new IllegalArgumentException("Duplicate default animation");found = animation;}
            else {
                if (!ids.add(animation.variant())) throw new IllegalArgumentException("Duplicate animation variant");
                double weight = animation.weight();
                if (!Double.isFinite(weight) || weight < 0) throw new IllegalArgumentException("Invalid random weight");
                sum += weight; if (weight > 0) random.add(animation);
            }
        }
        if (!Double.isFinite(sum)) throw new IllegalArgumentException("Random weights overflow");
        fallback = found; variants = List.copyOf(random); total = Math.max(100, sum); defaultWeight = Math.max(0,100-sum);
    }
    public InspectAnimation choose(double unitRandom) {
        if (!(unitRandom >= 0 && unitRandom < 1)) throw new IllegalArgumentException("Expected random in [0,1)");
        double ticket = unitRandom * total;
        if (ticket < defaultWeight) return fallback;
        ticket -= defaultWeight;
        for (var animation : variants) {if (ticket < animation.weight()) return animation;ticket -= animation.weight();}
        return variants.isEmpty() ? fallback : variants.get(variants.size()-1);
    }
    public double totalWeight() {return total;}
}
