param([string]$Animation='')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
if(-not $Animation){$Animation=Join-Path $root 'tools\fixtures\apple.json'}
$envData=Get-Content -LiteralPath (Join-Path $root '.build-cache\last-build.json') -Raw | ConvertFrom-Json
$cp=$envData.classpath+';'+$envData.classes
& (Join-Path $envData.jdk 'bin\javac.exe') -proc:none -classpath $cp -d $envData.classes (Join-Path $PSScriptRoot 'CoreChecks.java')
if($LASTEXITCODE -ne 0){throw 'Test compilation failed'}
& (Join-Path $envData.jdk 'bin\java.exe') -classpath $cp CoreChecks $Animation (Join-Path $PSScriptRoot 'fixtures\curve-golden.json') (Join-Path $PSScriptRoot 'fixtures\multi-item.json')
if($LASTEXITCODE -ne 0){throw 'Core checks failed'}

