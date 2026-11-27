param([string]$AnimationsDirectory='',[string]$OutputPath='')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
if(-not $AnimationsDirectory){$AnimationsDirectory=Join-Path $root 'authoring\resourcepack\assets\item_inspects\inspects'}
if(-not(Test-Path -LiteralPath $AnimationsDirectory)){throw "Animation directory does not exist: $AnimationsDirectory"}
$files=@(Get-ChildItem -LiteralPath $AnimationsDirectory -Filter '*.json' -Recurse -File)
if($files.Count -eq 0){throw 'No animation JSON found. Export completed animations before building a resource pack.'}
$stage=Join-Path $root ('build\resource-pack-'+[Guid]::NewGuid().ToString('N'))
$assets=Join-Path $stage 'assets\item_inspects\inspects'
New-Item -ItemType Directory -Path $assets -Force | Out-Null
foreach($file in $files){
    $relative=[IO.Path]::GetRelativePath((Resolve-Path -LiteralPath $AnimationsDirectory).Path,$file.FullName)
    $destination=Join-Path $assets $relative
    New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
    Copy-Item -LiteralPath $file.FullName -Destination $destination
}
$metadata=@{pack=@{description='Item Inspects animation overrides for Minecraft 26.3';min_format=@(97,1);max_format=@(97,1)}}
$metadata|ConvertTo-Json -Depth 5|Set-Content -LiteralPath (Join-Path $stage 'pack.mcmeta') -Encoding utf8NoBOM
$output=if($OutputPath){[IO.Path]::GetFullPath($OutputPath)}else{Join-Path $root 'build\libs\item-inspects-animations-26.3.zip'}
New-Item -ItemType Directory -Path (Split-Path -Parent $output) -Force | Out-Null
if(Test-Path -LiteralPath $output){Remove-Item -LiteralPath $output}
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$output)
Write-Output $output
