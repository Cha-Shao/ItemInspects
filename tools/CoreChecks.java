import com.google.gson.*;
import dev.iteminspects.animation.*;
import dev.iteminspects.animation.AnimationPlayer.*;
import dev.iteminspects.client.RigTransforms;
import java.nio.file.*;
import java.util.*;
import org.joml.Vector3f;

public class CoreChecks {
    private static void check(boolean condition,String message){if(!condition)throw new AssertionError(message);}
    private static InspectAnimation variant(InspectAnimation a,String name,double weight){return new InspectAnimation(a.name()+"#"+name,a.item(),name,weight,a.clip(),a.rest(),a.hands(),a.authoredLeft(),a.camera());}
    public static void main(String[] args)throws Exception{
        var json=JsonParser.parseString(Files.readString(Path.of(args[0]))).getAsJsonObject();
        if(args.length>2){
            var multi=InspectAnimation.parse(JsonParser.parseString(Files.readString(Path.of(args[2]))).getAsJsonObject());
            check(multi.objects().size()==2,"two independent item objects");
            var first=multi.objects().get(0);var second=multi.objects().get(1);
            check(second.item().equals("minecraft:diamond_sword"),"bound model differs from trigger");
            var w1=RigTransforms.world(multi,first.bone(),null);var w2=RigTransforms.world(multi,second.bone(),null);
            check(Math.abs(w2.m30()-w1.m30()-8)<1e-5,"static object separation");
            var animated=RigTransforms.world(multi,second.bone(),bone->new Pose(bone.equals("object_multi-item-2")?new Vec3(0,4,0):Vec3.ZERO,Vec3.ZERO));
            check(Math.abs(animated.m31()-w2.m31()-4)<1e-5,"child follows object animation");
            var invalid=JsonParser.parseString(Files.readString(Path.of(args[2]))).getAsJsonObject();
            invalid.getAsJsonObject("parents").addProperty("object_multi-item-2","object_multi-ref-2");
            boolean cycle=false;try{InspectAnimation.parse(invalid);}catch(IllegalArgumentException e){cycle=true;}check(cycle,"cycle rejected");
            System.out.println("PASS: format1 multiple items, filename binding, stable hierarchy, independent transforms");
        }
        for(int unsupported:new int[]{2,3}) {
            var invalidFormat=json.deepCopy();invalidFormat.addProperty("format",unsupported);
            boolean rejectedFormat=false;try{InspectAnimation.parse(invalidFormat);}catch(IllegalArgumentException e){rejectedFormat=true;}
            check(rejectedFormat,"only format 1 is accepted");
        }
        var a=InspectAnimation.parse(json);
        var read=dev.iteminspects.client.AnimationRepository.class.getDeclaredMethod("read",Map.class,java.io.Reader.class,String.class);
        read.setAccessible(true);
        Map<String,InspectAnimation> renamed=new HashMap<>();
        read.invoke(null,renamed,new java.io.StringReader(json.toString()),"inspects/some_mod/tools/sword.spin.random7.5.json");
        var filenameAnimation=renamed.values().iterator().next();
        check(filenameAnimation.item().equals("some_mod:tools/sword") && filenameAnimation.variant().equals("spin") && filenameAnimation.weight()==7.5,"filename overrides JSON identity and probability");
        renamed.clear();read.invoke(null,renamed,new java.io.StringReader(json.toString()),"minecraft/apple.json");
        check(renamed.values().iterator().next().weight()==null,"default filename");
        renamed.clear();read.invoke(null,renamed,new java.io.StringReader(json.toString()),"inspects/minecraft/apple.multi.random50.json");
        var modern=renamed.values().iterator().next();
        check(modern.item().equals("minecraft:apple") && modern.variant().equals("multi") && modern.weight()==50,"modern filename identity and weight");
        renamed.clear();read.invoke(null,renamed,new java.io.StringReader(json.toString()),"inspects/minecraft/apple.spin.high.random0.5.json");
        check(renamed.values().iterator().next().variant().equals("spin.high") && renamed.values().iterator().next().weight()==.5,"dotted comment with fractional weight");
        renamed.clear();read.invoke(null,renamed,new java.io.StringReader(json.toString()),"inspects/minecraft/diamond_sword/_offhand_/minecraft/apple.spin.random5.json");
        check(renamed.values().iterator().next().item().equals("minecraft:diamond_sword+minecraft:apple"),"modern paired filename");
        renamed.clear();read.invoke(null,renamed,new java.io.StringReader(json.toString()),"inspects/minecraft/apple.json");
        check(renamed.values().iterator().next().variant()==null,"modern default filename");
        check(a.hands().isEmpty(),"native player model supplies arm geometry");
        check(a.item().equals("minecraft:apple"),"namespaced identity");
        renamed.clear();read.invoke(null,renamed,new java.io.StringReader(json.toString()),"inspects/minecraft/diamond_sword/_offhand_/minecraft/apple.json");
        var pairAnimation=renamed.values().iterator().next();
        check(pairAnimation.item().equals("minecraft:diamond_sword+minecraft:apple"),"paired filename trigger");
        var repository=new dev.iteminspects.client.AnimationRepository();
        var loadedField=repository.getClass().getDeclaredField("loaded");loadedField.setAccessible(true);loadedField.set(repository,true);
        var poolsField=repository.getClass().getDeclaredField("pools");poolsField.setAccessible(true);
        poolsField.set(repository,Map.of("minecraft:diamond_sword",new AnimationPool(List.of(a)),pairAnimation.item(),new AnimationPool(List.of(pairAnimation))));
        check(repository.choose(null,"minecraft:diamond_sword","minecraft:apple")==pairAnimation,"pair priority");
        check(repository.choose(null,"minecraft:diamond_sword","minecraft:carrot")==a,"main-only fallback");
        var rare=variant(a,"rare",1);var pool=new AnimationPool(List.of(a,rare));
        check(pool.choose(.989)==a,"99% default");check(pool.choose(.999)==rare,"1% variant");
        var half=variant(a,"multi",50);var halfPool=new AnimationPool(List.of(a,half));
        int defaults=0,variants=0;
        for(int i=0;i<100;i++){var result=halfPool.choose((i+.5)/100);if(result==a)defaults++;if(result==half)variants++;}
        check(defaults==50 && variants==50,"50 percent variant and 50 percent default");
        var x=variant(a,"x",80);var y=variant(a,"y",80);pool=new AnimationPool(List.of(a,x,y));
        check(pool.choose(.49)==x&&pool.choose(.51)==y,"over-100 normalization");
        check(new AnimationPool(List.of(rare)).choose(.5)==null,"missing default means no inspection");
        boolean rejected=false;try{new AnimationPool(List.of(x,variant(a,"x",2)));}catch(IllegalArgumentException e){rejected=true;}check(rejected,"duplicate variant rejected");
        var player=new AnimationPlayer();var keys=List.of(new Keyframe(0,Vec3.ZERO,Interpolation.LINEAR),new Keyframe(1,new Vec3(0,4,0),Interpolation.LINEAR),new Keyframe(2,Vec3.ZERO,Interpolation.LINEAR));
        player.play(new Clip("test",2,Map.of("item",new Track(keys,List.of()))),0);
        check(player.sample("item",500_000_000L).position().y()==2,"interpolated pose");
        check(player.sample("item",1_500_000_000L).position().y()==2,"author-controlled return");
        check(!player.isPlaying(2_000_000_000L),"exact end, no added blend");
        var restartClip=new Clip("restart",2,Map.of("item",new Track(keys,List.of())));
        player.play(restartClip,0);
        check(player.sample("item",500_000_000L).position().y()==2,"restart setup progressed");
        player.play(restartClip,500_000_000L);
        check(player.isPlaying(500_000_000L) && player.sample("item",500_000_000L).position().y()==0,"retrigger restarts at zero and remains playing");
        check(player.sample("item",1_000_000_000L).position().y()==2,"restart advances from new start time");
        var nativeHands=json.deepCopy();nativeHands.remove("hand_rig");
        check(InspectAnimation.parse(nativeHands).hands().isEmpty(),"no hand model is required in animation data");
        var baseline=RigTransforms.world(a,"item",null);var origin=a.rest().get("item").origin();
        var actual=new Vector3f().mulPosition(baseline);
        check(actual.distance((float)origin.x(),(float)origin.y(),(float)origin.z())<1e-5,"parent-relative origin");
        var moved=RigTransforms.world(a,"item",bone->new Pose(bone.equals("root")?new Vec3(1,2,3):Vec3.ZERO,Vec3.ZERO));
        actual=new Vector3f().mulPosition(moved);
        check(actual.distance((float)origin.x()+1,(float)origin.y()+2,(float)origin.z()+3)<1e-5,"root motion affects item");
        if(args.length>1){
            var cases=JsonParser.parseString(Files.readString(Path.of(args[1]))).getAsJsonArray();
            double maxError=0;int sampleCount=0;
            for(var element:cases){
                var test=element.getAsJsonObject();var animatedJson=json.deepCopy();var tracks=new JsonObject();var item=new JsonObject();
                item.add("position",test.getAsJsonArray("keys"));item.add("rotation",new JsonArray());tracks.add("item",item);animatedJson.add("tracks",tracks);animatedJson.addProperty("length_seconds",3);
                var animation=InspectAnimation.parse(animatedJson);
                for(var sampleElement:test.getAsJsonArray("samples")){
                    var sample=sampleElement.getAsJsonObject();var value=AnimationPlayer.sampleChannel(animation.clip().tracks().get("item").position(),sample.get("time").getAsDouble());
                    double[] axes={value.x(),value.y(),value.z()};var expected=sample.getAsJsonArray("value");
                    for(int axis=0;axis<3;axis++)maxError=Math.max(maxError,Math.abs(axes[axis]-expected.get(axis).getAsDouble()));
                    sampleCount++;
                }
            }
            check(maxError<1e-8,"BB curve mismatch: "+maxError);
            System.out.println("PASS: "+sampleCount+" native Blockbench Catmull-Rom/Bezier samples, max error "+maxError);
        }
        System.out.println("PASS: format1, runtime skin rig, probability, interpolation, exact end, parent transforms");
    }
}
