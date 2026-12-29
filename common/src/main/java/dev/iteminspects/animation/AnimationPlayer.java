// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Cha_Shao
package dev.iteminspects.animation;

import java.util.List;
import java.util.Map;
import java.util.Objects;

/** Loader-independent numeric timeline. Rendering adapters own bone matrices and unit conversion. */
public final class AnimationPlayer {
    public record Vec3(double x, double y, double z) {
        public static final Vec3 ZERO = new Vec3(0, 0, 0);
        public Vec3 {
            if (!Double.isFinite(x) || !Double.isFinite(y) || !Double.isFinite(z))
                throw new IllegalArgumentException("Non-finite vector");
        }
        public Vec3 lerp(Vec3 other, double t) {
            return new Vec3(x + (other.x - x) * t, y + (other.y - y) * t, z + (other.z - z) * t);
        }
    }

    public enum Interpolation { LINEAR, STEP, CATMULLROM, BEZIER }
    public record Bezier(Vec3 leftTime, Vec3 leftValue, Vec3 rightTime, Vec3 rightValue) {
        public static final Bezier DEFAULT = new Bezier(new Vec3(-.1,-.1,-.1), Vec3.ZERO, new Vec3(.1,.1,.1), Vec3.ZERO);
        public Bezier {Objects.requireNonNull(leftTime);Objects.requireNonNull(leftValue);Objects.requireNonNull(rightTime);Objects.requireNonNull(rightValue);}
    }
    public record Keyframe(double time, Vec3 value, Interpolation interpolation, Bezier handles) {
        public Keyframe(double time, Vec3 value, Interpolation interpolation) {this(time,value,interpolation,Bezier.DEFAULT);}
        public Keyframe {
            if (!Double.isFinite(time) || time < 0) throw new IllegalArgumentException("Invalid keyframe time");
            Objects.requireNonNull(value);
            Objects.requireNonNull(interpolation);
            Objects.requireNonNull(handles);
        }
    }
    public record Track(List<Keyframe> position, List<Keyframe> rotation) {
        public Track {
            position = checked(position);
            rotation = checked(rotation);
        }
        private static List<Keyframe> checked(List<Keyframe> input) {
            var copy = List.copyOf(input);
            double previous = -1;
            for (var key : copy) {
                if (key.time() <= previous) throw new IllegalArgumentException("Keyframes must be strictly ordered");
                previous = key.time();
            }
            return copy;
        }
    }
    public record Clip(String name, double lengthSeconds, Map<String, Track> tracks) {
        public Clip {
            Objects.requireNonNull(name);
            if (!Double.isFinite(lengthSeconds) || lengthSeconds <= 0)
                throw new IllegalArgumentException("Invalid animation length");
            tracks = Map.copyOf(tracks);
            for (var track : tracks.values())
                for (var channel : List.of(track.position(), track.rotation()))
                    if (!channel.isEmpty() && channel.get(channel.size()-1).time() > lengthSeconds)
                        throw new IllegalArgumentException("Keyframe exceeds clip length");
        }
    }
    public record Pose(Vec3 position, Vec3 rotation) {}
    private Clip clip;
    private long startNanos;

    public void play(Clip next, long nowNanos) {
        clip = Objects.requireNonNull(next);
        startNanos = nowNanos;
    }
    public void cancel() { clip = null; }
    public boolean isPlaying(long nowNanos) {
        return clip != null && elapsed(nowNanos) < clip.lengthSeconds();
    }
    public Pose sample(String bone, long nowNanos) {
        if (!isPlaying(nowNanos)) return new Pose(Vec3.ZERO, Vec3.ZERO);
        var track = clip.tracks().get(bone);
        if (track == null) return new Pose(Vec3.ZERO, Vec3.ZERO);
        double time = elapsed(nowNanos);
        return new Pose(sampleChannel(track.position(), time), sampleChannel(track.rotation(), time));
    }
    private double elapsed(long nowNanos) { return Math.max(0, (nowNanos - startNanos) / 1_000_000_000.0); }
    public static Vec3 sampleChannel(List<Keyframe> keys, double time) {
        if (keys.isEmpty()) return Vec3.ZERO;
        if (time <= keys.get(0).time()) return keys.get(0).value();
        for (int i = 1; i < keys.size(); i++) {
            var right = keys.get(i);
            if (time < right.time()) {
                var left = keys.get(i - 1);
                if (left.interpolation() == Interpolation.STEP) return left.value();
                double t=(time-left.time())/(right.time()-left.time());
                if(left.interpolation()==Interpolation.CATMULLROM || right.interpolation()==Interpolation.CATMULLROM) {
                    Vec3 previous=i>=2?keys.get(i-2).value():left.value();
                    Vec3 next=i+1<keys.size()?keys.get(i+1).value():right.value();
                    return new Vec3(catmull(previous.x(),left.value().x(),right.value().x(),next.x(),t),
                        catmull(previous.y(),left.value().y(),right.value().y(),next.y(),t),
                        catmull(previous.z(),left.value().z(),right.value().z(),next.z(),t));
                }
                if(left.interpolation()==Interpolation.BEZIER || right.interpolation()==Interpolation.BEZIER)
                    return new Vec3(bezier(left,right,time,0),bezier(left,right,time,1),bezier(left,right,time,2));
                return left.value().lerp(right.value(), t);
            }
        }
        return keys.get(keys.size()-1).value();
    }
    private static double catmull(double p0,double p1,double p2,double p3,double t) {
        double v0=(p2-p0)*.5,v1=(p3-p1)*.5,t2=t*t,t3=t2*t;
        return (2*p1-2*p2+v0+v1)*t3+(-3*p1+3*p2-2*v0-v1)*t2+v0*t+p1;
    }
    private static double clamp(double value,double min,double max) {return Math.min(max,Math.max(min,value));}
    private static double axis(Vec3 v,int axis) {return axis==0?v.x():axis==1?v.y():v.z();}
    private static double cubic(double p0,double p1,double p2,double p3,double t) {
        double inverse=1-t;
        return inverse*inverse*inverse*p0+3*inverse*inverse*t*p1+3*inverse*t*t*p2+t*t*t*p3;
    }
    /** Matches Blockbench getBezierLerp: 200-segment curve, two nearest time samples. */
    private static double bezier(Keyframe left,Keyframe right,double time,int axis) {
        double gap=right.time()-left.time(),p0=axis(left.value(),axis),p3=axis(right.value(),axis);
        double x1=left.time()+clamp(axis(left.handles().rightTime(),axis),0,gap);
        double x2=right.time()+clamp(axis(right.handles().leftTime(),axis),-gap,0);
        double p1=p0+axis(left.handles().rightValue(),axis),p2=p3+axis(right.handles().leftValue(),axis);
        int first=-1,second=-1;double firstDiff=Double.POSITIVE_INFINITY,secondDiff=Double.POSITIVE_INFINITY;
        for(int i=0;i<=200;i++) {
            double x=cubic(left.time(),x1,x2,right.time(),i/200.0),diff=Math.abs(x-time);
            if(diff<firstDiff){second=first;secondDiff=firstDiff;first=i;firstDiff=diff;}
            else if(diff<secondDiff){second=i;secondDiff=diff;}
        }
        double a=first/200.0,b=second/200.0;
        double xa=cubic(left.time(),x1,x2,right.time(),a),xb=cubic(left.time(),x1,x2,right.time(),b);
        double ya=cubic(p0,p1,p2,p3,a),yb=cubic(p0,p1,p2,p3,b);
        return ya+(yb-ya)*clamp((time-xa)/(xb-xa),0,1);
    }
}
