param(
    [string]$MinecraftRoot=(Join-Path $env:APPDATA '.minecraft'),
    [string]$VersionFolder='26.3-Fabric 0.20.1',
    [string]$JdkHome=$env:JAVA_HOME
)
$ErrorActionPreference='Stop'
if(-not $JdkHome){throw 'Set JAVA_HOME to JDK 25 or pass -JdkHome.'}
$projectRoot=Split-Path -Parent $PSScriptRoot
$versionMatch=[regex]::Match((Get-Content -LiteralPath (Join-Path $projectRoot 'build.gradle') -Raw), "(?m)^ext\.modVersion\s*=\s*'([^']+)'")
if(-not $versionMatch.Success){throw 'Missing project version in build.gradle'}
$modVersion=$versionMatch.Groups[1].Value+'+26.3'
$versionRoot=Join-Path (Join-Path $MinecraftRoot 'versions') $VersionFolder
$versionFile=Join-Path $versionRoot ($VersionFolder+'.json')
$clientJar=Join-Path $versionRoot ($VersionFolder+'.jar')
$javac=Join-Path $JdkHome 'bin\javac.exe'
$jarTool=Join-Path $JdkHome 'bin\jar.exe'
foreach($required in @($versionFile,$clientJar,$javac,$jarTool)){if(-not(Test-Path -LiteralPath $required)){throw "Missing required file: $required"}}
$metadata=Get-Content -LiteralPath $versionFile -Raw | ConvertFrom-Json
$cache=Join-Path $projectRoot '.build-cache'
New-Item -ItemType Directory -Path $cache -Force | Out-Null
$fml=Join-Path $cache 'fml-loader-12.0.17.jar'
if(-not(Test-Path -LiteralPath $fml)){Invoke-WebRequest -Uri 'https://maven.neoforged.net/releases/net/neoforged/fancymodloader/loader/12.0.17/loader-12.0.17.jar' -OutFile $fml -TimeoutSec 90}
$dist=Join-Path $MinecraftRoot 'libraries\net\neoforged\mergetool\2.0.0\mergetool-2.0.0-api.jar'
if(-not(Test-Path -LiteralPath $dist)){$dist=Join-Path $cache 'mergetool-2.0.0-api.jar';if(-not(Test-Path -LiteralPath $dist)){Invoke-WebRequest -Uri 'https://maven.neoforged.net/releases/net/neoforged/mergetool/2.0.0/mergetool-2.0.0-api.jar' -OutFile $dist -TimeoutSec 90}}
$classpath=[Collections.Generic.List[string]]::new()
$classpath.Add($clientJar);$classpath.Add($fml);$classpath.Add($dist)
# Compile the NeoForge client event handler against the same API as the Gradle build.
foreach($relative in @('net/neoforged/bus/8.0.5/bus-8.0.5.jar',
                       'net/neoforged/neoforge/26.3.0.118/neoforge-26.3.0.118-universal.jar')){
    $library=Join-Path (Join-Path $MinecraftRoot 'libraries') $relative
    if(-not(Test-Path -LiteralPath $library)){
        $library=Join-Path $cache (Split-Path -Leaf $relative)
        if(-not(Test-Path -LiteralPath $library)){
            Invoke-WebRequest -Uri "https://maven.neoforged.net/releases/$relative" -OutFile $library -TimeoutSec 90
        }
    }
    $classpath.Add($library)
}
foreach($lib in $metadata.libraries){
    $relative=$lib.downloads.artifact.path
    if(-not $relative){$n=$lib.name.Split(':');$relative=$n[0].Replace('.','/')+'/'+$n[1]+'/'+$n[2]+'/'+$n[1]+'-'+$n[2]+'.jar'}
    $full=Join-Path (Join-Path $MinecraftRoot 'libraries') $relative
    if(Test-Path -LiteralPath $full){$classpath.Add($full)}
}
$build=Join-Path $projectRoot ('build\local-'+[Guid]::NewGuid().ToString('N'))
$classes=Join-Path $build 'classes'
New-Item -ItemType Directory -Path $classes -Force | Out-Null
$sources=@()
foreach($dir in @('common\src\main\java','shared-client\src\main\java','fabric\src\main\java','neoforge\src\main\java')){
    $sources+=Get-ChildItem -LiteralPath (Join-Path $projectRoot $dir) -Filter '*.java' -Recurse -File | ForEach-Object {$_.FullName}
}
$argsFile=Join-Path $build 'compile.args'
(@('--release','25','-encoding','UTF-8','-proc:none','-classpath',($classpath -join ';'),'-d',$classes)+$sources) |
    ForEach-Object {'"'+$_.Replace('\','/')+'"'} | Set-Content -LiteralPath $argsFile -Encoding utf8
& $javac ('@'+$argsFile)
if($LASTEXITCODE -ne 0){throw 'Java compilation failed'}
@{classes=$classes;classpath=($classpath -join ';');jdk=$JdkHome} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $cache 'last-build.json') -Encoding utf8
$output=Join-Path $projectRoot 'build\libs'
New-Item -ItemType Directory -Path $output -Force | Out-Null
foreach($loader in @('fabric','neoforge')){
    $stage=Join-Path $build $loader
    $package=Join-Path $stage 'dev\iteminspects'
    New-Item -ItemType Directory -Path $package -Force | Out-Null
    foreach($part in @('animation','client','mixin',$loader)){Copy-Item -LiteralPath (Join-Path $classes ('dev\iteminspects\'+$part)) -Destination $package -Recurse}
    Copy-Item -Path (Join-Path $projectRoot 'shared-client\src\main\resources\*') -Destination $stage -Recurse
    $packRoot=Join-Path $projectRoot 'authoring\resourcepack'
    if(Test-Path -LiteralPath $packRoot){
        if(-not(Test-Path -LiteralPath (Join-Path $packRoot 'pack.mcmeta'))){throw "Invalid resource pack root: $packRoot"}
        $packAnimations=Join-Path $packRoot 'assets\item_inspects\inspects'
        if(Test-Path -LiteralPath $packAnimations){
            $target=Join-Path $stage 'assets\item_inspects\inspects'
            New-Item -ItemType Directory -Path $target -Force | Out-Null
            Copy-Item -Path (Join-Path $packAnimations '*') -Destination $target -Recurse -Force
        }
    }
    Copy-Item -Path (Join-Path $projectRoot ($loader+'\src\main\resources\*')) -Destination $stage -Recurse
    Copy-Item -LiteralPath (Join-Path $projectRoot 'LICENSE') -Destination $stage
    $noticePath=Join-Path $projectRoot 'NOTICE'
    if(Test-Path -LiteralPath $noticePath){Copy-Item -LiteralPath $noticePath -Destination $stage}
    $file=if($loader -eq 'fabric'){Join-Path $stage 'fabric.mod.json'}else{Join-Path $stage 'META-INF\neoforge.mods.toml'}
    $text=(Get-Content -LiteralPath $file -Raw).Replace('${version}',$modVersion).Replace('${minecraft}','26.3').Replace('${neoforge}','26.3.0.118')
    Set-Content -LiteralPath $file -Value $text -Encoding utf8NoBOM
    $artifact=Join-Path $output ('item-inspects-'+$loader+'-'+$modVersion+'.jar')
    & $jarTool --create --file $artifact -C $stage .
    if($LASTEXITCODE -ne 0){throw "Packaging failed: $loader"}
    Write-Output $artifact
}
