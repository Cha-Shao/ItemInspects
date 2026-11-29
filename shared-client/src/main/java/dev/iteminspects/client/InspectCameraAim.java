// SPDX-License-Identifier: AGPL-3.0-only
package dev.iteminspects.client;

import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Original aim direction expressed in the animated camera's coordinates. */
public final class InspectCameraAim {
    private InspectCameraAim() {}
    public static final Vector3f direction = new Vector3f(0, 0, -1);
    public static void reset() { direction.set(0, 0, -1); }
    public static void update(Quaternionf delta) {
        delta.conjugate(new Quaternionf()).transform(direction.set(0, 0, -1));
    }
}
