param(
 [Parameter(Mandatory=$true)][string]$WindowsZip,
 [Parameter(Mandatory=$true)][string]$OutDir,
 [string]$NodeZip,
 [switch]$TestBuild,
 [switch]$Universal
)
$ErrorActionPreference='Stop'
$windows=(Resolve-Path -LiteralPath $WindowsZip).Path
$out=[IO.Path]::GetFullPath($OutDir)
[IO.Directory]::CreateDirectory($out) | Out-Null
$base=Join-Path $out ('build-'+[guid]::NewGuid().ToString('N'))
$stage=Join-Path $base 'stage'
$runtime=Join-Path $stage 'app\runtime'
[IO.Directory]::CreateDirectory($runtime) | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem
if(!$NodeZip){
 $NodeZip=Join-Path $base 'node-v24.24.0-win-x64.zip'
 Invoke-WebRequest -UseBasicParsing -Uri 'https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip' -OutFile $NodeZip
}
if((Get-FileHash -Algorithm SHA256 -LiteralPath $NodeZip).Hash -ne '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'){throw 'Unexpected Node.js archive'}
$zip=[IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $NodeZip).Path)
try{
 foreach($n in 'node.exe','LICENSE'){
  [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry('node-v24.24.0-win-x64/'+$n),(Join-Path $runtime $n))
 }
}finally{$zip.Dispose()}
if((Get-AuthenticodeSignature -FilePath (Join-Path $runtime 'node.exe')).Status -ne 'Valid'){throw 'Node.js signature failed'}
[IO.Compression.ZipFile]::ExtractToDirectory($windows,(Join-Path $stage 'app'))
$lua=Join-Path $stage 'app\lane.lua'
$content=[IO.File]::ReadAllText($lua)
$modified=$content.Replace('local exe="C:\\Program Files\\nodejs\\node.exe"','local exe=dir.."runtime\\node.exe"')
if($content -eq $modified){throw 'Unexpected Lua entry point'}
[IO.File]::WriteAllText($lua,$modified,[Text.UTF8Encoding]::new($false))
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'register.cjs') -Destination $stage
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'live.html') -Destination (Join-Path $stage 'app\Lane Brawl.html')
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$argsBase=@('/nologo','/optimize+','/codepage:65001','/platform:x64',('/win32icon:'+(Join-Path $PSScriptRoot 'lane.ico')),'/reference:System.Web.Extensions.dll','/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll')
$src=Join-Path $PSScriptRoot 'Setup.cs'
& $csc @argsBase '/target:winexe' '/define:REMOVE' ('/out:'+(Join-Path $stage 'Uninstall.exe')) $src
if($LASTEXITCODE -ne 0){throw 'Uninstall compile error'}
$payload=Join-Path $base 'setup.zip'
$flags=@('/target:winexe')
$name='LaneBrawl-BrowserSetup-v1.0.7.exe'
if($TestBuild){$flags=@('/target:exe','/define:QA');$name='QA.exe'}
& $csc @argsBase @flags ('/out:'+(Join-Path $stage 'Session.exe')) (Join-Path $PSScriptRoot 'Session.cs')
if($LASTEXITCODE -ne 0){throw 'Session compile error'}
$sources=@($src)
if($Universal){
 foreach($n in 'sl-scenes.cjs','sl-host.cjs','sl-install.cjs'){
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot $n) -Destination $stage
 }
 $tray=Join-Path $PSScriptRoot 'StreamApp.cs'
 & $csc @argsBase '/target:winexe' '/define:SLTRAY' ('/out:'+(Join-Path $stage 'StreamlabsTray.exe')) $tray
 if($LASTEXITCODE -ne 0){throw 'Streamlabs tray compile error'}
 & $csc @argsBase '/target:winexe' '/define:SLREMOVE' ('/out:'+(Join-Path $stage 'RemoveStreamlabs.exe')) $tray
 if($LASTEXITCODE -ne 0){throw 'Streamlabs removal compile error'}
 $sources+=@($tray,(Join-Path $PSScriptRoot 'TargetPicker.cs'))
 $flags+='/define:UNIVERSAL'
 if(!$TestBuild){$name='LaneBrawl-Setup-OBS-Streamlabs-v1.0.7.exe'}
}
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$payload)
& $csc @argsBase @flags ('/out:'+(Join-Path $out $name)) ('/resource:'+$payload+',setup.zip') ('/resource:'+(Join-Path $PSScriptRoot 'board.png')+',board.png') @sources
if($LASTEXITCODE -ne 0){throw 'Setup compile error'}
Write-Output $base
Get-FileHash -LiteralPath (Join-Path $out $name) | Format-List Hash,Path
