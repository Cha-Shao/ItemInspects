// SPDX-License-Identifier: AGPL-3.0-only
import java.nio.file.*;
import java.util.*;
import java.util.jar.JarFile;
import org.objectweb.asm.*;
import org.objectweb.asm.tree.*;

/** Checks named development bytecode without loading Minecraft or initializing graphics. */
public final class MixinAudit {
    static Object value(AnnotationNode annotation,String key) {
        if(annotation.values!=null)for(int i=0;i<annotation.values.size();i+=2)
            if(key.equals(annotation.values.get(i)))return annotation.values.get(i+1);
        return null;
    }
    static AnnotationNode annotation(List<AnnotationNode> list,String name) {
        if(list!=null)for(var entry:list)if(entry.desc.equals(name))return entry;
        return null;
    }
    static ClassNode read(byte[] bytes) {
        var node=new ClassNode();new ClassReader(bytes).accept(node,0);return node;
    }
    static ClassNode find(String name,List<Path> classpath) throws Exception {
        for(var path:classpath) {
            if(Files.isDirectory(path)) {
                var file=path.resolve(name+".class");if(Files.exists(file))return read(Files.readAllBytes(file));
            } else if(Files.isRegularFile(path) && path.toString().endsWith(".jar")) {
                try(var jar=new JarFile(path.toFile())) {
                    var entry=jar.getJarEntry(name+".class");
                    if(entry!=null)try(var stream=jar.getInputStream(entry)){return read(stream.readAllBytes());}
                }
            }
        }
        throw new AssertionError("Missing Mixin target: "+name);
    }
    static void check(boolean condition,String text) {if(!condition)throw new AssertionError(text);}
    @SuppressWarnings("unchecked")
    public static void main(String[] args) throws Exception {
        var directories=Arrays.stream(args[0].split(java.io.File.pathSeparator)).map(Path::of).toList();
        var classpath=Arrays.stream(args[1].split(java.io.File.pathSeparator)).map(Path::of).toList();
        boolean fabric=directories.stream().anyMatch(dir->Files.exists(dir.resolve("dev/iteminspects/fabric/ItemInspectsFabric.class")));
        int count=0;
        for(var directory:directories) {
            if(!Files.exists(directory))continue;
            try(var files=Files.walk(directory)) {
                for(var file:files.filter(p->p.getParent().endsWith("mixin") && p.toString().endsWith(".class")).toList()) {
                    var mixin=read(Files.readAllBytes(file));
                    var declaration=annotation(mixin.invisibleAnnotations,"Lorg/spongepowered/asm/mixin/Mixin;");
                    if(declaration==null)declaration=annotation(mixin.visibleAnnotations,"Lorg/spongepowered/asm/mixin/Mixin;");
                    check(declaration!=null,"Missing @Mixin on "+mixin.name);
                    var targets=(List<Type>)value(declaration,"value");
                    check(targets!=null && targets.size()==1,"Expected one class target: "+mixin.name);
                    var target=find(targets.get(0).getInternalName(),classpath);count++;
                    for(var field:mixin.fields) {
                        if(annotation(field.visibleAnnotations,"Lorg/spongepowered/asm/mixin/Shadow;")==null && annotation(field.invisibleAnnotations,"Lorg/spongepowered/asm/mixin/Shadow;")==null)continue;
                        check(target.fields.stream().anyMatch(f->f.name.equals(field.name)&&f.desc.equals(field.desc)),"Shadow does not exist: "+target.name+"."+field.name+field.desc);
                    }
                    for(var method:mixin.methods) {
                        var annotations=new ArrayList<AnnotationNode>();
                        if(method.visibleAnnotations!=null)annotations.addAll(method.visibleAnnotations);
                        if(method.invisibleAnnotations!=null)annotations.addAll(method.invisibleAnnotations);
                        for(var ann:annotations) {
                            if(ann.desc.equals("Lorg/spongepowered/asm/mixin/gen/Invoker;")) {
                                var name=(String)value(ann,"value");
                                check(target.methods.stream().anyMatch(m->m.name.equals(name)&&m.desc.equals(method.desc)),"Invoker does not exist: "+target.name+"."+name+method.desc);
                            }
                            if(!ann.desc.equals("Lorg/spongepowered/asm/mixin/injection/Inject;"))continue;
                            var names=(List<String>)value(ann,"method");
                            for(var name:names) {
                                if(target.name.equals("net/minecraft/client/Minecraft") && name.startsWith("<init>"))
                                    check(fabric,"NeoForge must register reload listeners on the mod bus, outside the Minecraft constructor");
                                var methods=target.methods.stream().filter(m->m.name.equals(name)||name.equals(m.name+m.desc)).toList();
                                check(!methods.isEmpty(),"Injection target does not exist: "+target.name+"."+name);
                                var captured=Type.getArgumentTypes(method.desc);
                                check(methods.stream().anyMatch(m->{
                                    var expected=Type.getArgumentTypes(m.desc);
                                    if(captured.length==1)return true;
                                    if(expected.length!=captured.length-1)return false;
                                    for(int i=0;i<expected.length;i++)if(!expected[i].equals(captured[i]))return false;
                                    return true;
                                }),"Injection argument mismatch: "+target.name+"."+name+" handler "+method.desc);
                                var points=(List<AnnotationNode>)value(ann,"at");
                                if(points!=null)for(var point:points) {
                                    if(!"INVOKE".equals(value(point,"value")))continue;
                                    String invoke=(String)value(point,"target");
                                    check(methods.stream().anyMatch(m->{
                                        for(var instruction:m.instructions)if(instruction instanceof MethodInsnNode call && invoke.equals("L"+call.owner+";"+call.name+call.desc))return true;
                                        return false;
                                    }),"INVOKE point does not exist: "+target.name+"."+name+" -> "+invoke);
                                }
                            }
                        }
                    }
                }
            }
        }
        check(count==(fabric?7:6),"Unexpected mixin count: "+count);
        System.out.println("Verified "+count+" Mixin targets, shadow fields, invokers and injection descriptors.");
    }
}
