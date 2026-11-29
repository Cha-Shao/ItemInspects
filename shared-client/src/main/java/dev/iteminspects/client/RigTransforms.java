// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.client;
import dev.iteminspects.animation.*;
import dev.iteminspects.animation.AnimationPlayer.*;
import dev.iteminspects.animation.InspectAnimation.Rest;
import java.util.function.Function;
import org.joml.Matrix4f;

/** Same parent-relative origins and ZYX Euler addition as Blockbench BoneAnimator. */
public final class RigTransforms {
    private RigTransforms() {}
    /** Camera keys are local offsets, independent of the animated item root. */
    public static Matrix4f cameraDelta(InspectAnimation animation,Function<String,Pose> samples) {
        Rest rest=animation.rest().get("camera");
        if(rest==null)return new Matrix4f();
        return local(rest,rest.origin(),pose(samples,"camera"))
            .mul(local(rest,rest.origin(),new Pose(Vec3.ZERO,Vec3.ZERO)).invert());
    }
    public static Matrix4f world(InspectAnimation animation,String bone,Function<String,Pose> samples) {
        {
            java.util.ArrayDeque<String> chain=new java.util.ArrayDeque<>();String node=bone;
            while(node!=null){chain.addFirst(node);node=animation.parents().get(node);}
            Matrix4f matrix=new Matrix4f();Vec3 parent=Vec3.ZERO;
            for(String name:chain){Rest rest=animation.rest().get(name);matrix.mul(local(rest,parent,pose(samples,name)));parent=rest.origin();}
            return matrix;
        }

    }
    private static Pose pose(Function<String,Pose> samples,String bone) {return samples==null?new Pose(Vec3.ZERO,Vec3.ZERO):samples.apply(bone);}
    private static Matrix4f local(Rest rest,Vec3 parent,Pose pose) {
        return new Matrix4f().translation((float)(rest.origin().x()-parent.x()+pose.position().x()),
            (float)(rest.origin().y()-parent.y()+pose.position().y()),(float)(rest.origin().z()-parent.z()+pose.position().z()))
            .rotateZYX(rad(rest.rotation().z()+pose.rotation().z()),rad(rest.rotation().y()+pose.rotation().y()),rad(rest.rotation().x()+pose.rotation().x()));
    }
    private static float rad(double degrees) {return (float)Math.toRadians(degrees);}
}
