#!/usr/bin/env python3
"""Build pinned release targets; retain logs and verify each distributable JAR."""
# SPDX-License-Identifier: AGPL-3.0-only
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import sys
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parent.parent
VERSION = re.search(r"ext\.modVersion\s*=\s*'([^']+)'", (ROOT/'build.gradle').read_text()).group(1)
MATRIX = json.loads((ROOT / 'multiversion/versions.json').read_text())


def gradle8():
    cache = ROOT / '.build-cache'
    cache.mkdir(exist_ok=True)
    archive = cache / 'gradle-8.14.3-bin.zip'
    url = 'https://services.gradle.org/distributions/gradle-8.14.3-bin.zip'
    if not archive.exists():
        urllib.request.urlretrieve(url, archive)
    expected = urllib.request.urlopen(url + '.sha256', timeout=30).read().decode().strip()
    if hashlib.sha256(archive.read_bytes()).hexdigest() != expected:
        raise RuntimeError('Gradle distribution checksum mismatch')
    distribution = cache / 'gradle-8.14.3'
    if not distribution.exists():
        with zipfile.ZipFile(archive) as content:
            content.extractall(cache)
    return distribution / 'bin' / ('gradle.bat' if os.name == 'nt' else 'gradle')


def verify(path, loader, target):
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)):
            raise RuntimeError('Duplicate ZIP entries')
        if not any(n.endswith('InspectRenderer.class') for n in names):
            raise RuntimeError('Missing inspection renderer')
        if any(n.startswith('net/minecraft/') for n in names):
            raise RuntimeError('Minecraft classes must not be distributed')
        if 'GNU AFFERO GENERAL PUBLIC LICENSE' not in archive.read('LICENSE').decode():
            raise RuntimeError('Missing AGPL license')
        if loader == 'fabric':
            metadata = json.loads(archive.read('fabric.mod.json'))
            if metadata['depends']['minecraft'] != target['minecraft']:
                raise RuntimeError('Incorrect Minecraft dependency')
            if metadata['version'] != VERSION + '+' + target['minecraft']:
                raise RuntimeError('Incorrect Fabric mod version')
            if metadata['license'] != 'AGPL-3.0-only':
                raise RuntimeError('Incorrect license metadata')
            mixins = metadata['mixins']
        else:
            name = next(n for n in names if n in ('META-INF/mods.toml', 'META-INF/neoforge.mods.toml'))
            text = archive.read(name).decode('utf-8-sig')
            if 'AGPL-3.0-only' not in text or target['minecraft'] not in text:
                raise RuntimeError('Incorrect NeoForge metadata')
            if f'version="{VERSION}+{target["minecraft"]}"' not in text:
                raise RuntimeError('Incorrect NeoForge mod version')
            mixins = re.findall(r'config="([^"]+\.json)"', text)
            if target['minecraft'] == '1.20.1':
                mixins = ['item_inspects.compat.mixins.json']
                refmap = json.loads(archive.read('item_inspects.refmap.json'))
                if not refmap.get('mappings'):
                    raise RuntimeError('Missing legacy Mixin SRG refmap')
        for name in mixins:
            config = json.loads(archive.read(name))
            if config['compatibilityLevel'] != f'JAVA_{target["java"]}':
                raise RuntimeError('Incorrect Mixin Java level')
            for mixin in config['client']:
                if config['package'].replace('.', '/') + '/' + mixin + '.class' not in names:
                    raise RuntimeError('Missing packaged Mixin: ' + mixin)
            if loader == 'fabric' and target['minecraft'].startswith('1.'):
                refmap = json.loads(archive.read(config['refmap']))
                mappings = refmap.get('mappings', {})
                for mixin in config['client']:
                    key = config['package'].replace('.', '/') + '/' + mixin
                    if not mappings.get(key):
                        raise RuntimeError('Missing intermediary Mixin refmap entry: ' + mixin)
        if loader == 'fabric' and target['minecraft'].startswith('1.'):
            renderer = archive.read('dev/iteminspects/client/InspectRenderer.class')
            if b'net/minecraft/class_' not in renderer:
                raise RuntimeError('Fabric artifact was not remapped to intermediary')
        for name in names:
            if name.endswith('.class'):
                data = archive.read(name)
                if int.from_bytes(data[6:8], 'big') > target['java'] + 44:
                    raise RuntimeError('Class requires a newer Java version: ' + name)


def summarize():
    results = {}
    for report in (ROOT/'build/multiversion').glob('results-*.json'):
        for row in json.loads(report.read_text()):
            if f'-{VERSION}+' in row.get('artifact', ''):
                results[(row['minecraft'],row['loader'])] = row
    rows = []
    hashes = []
    for target in MATRIX:
        states = []
        for loader in ('fabric','neoforge'):
            row = results.get((target['minecraft'],loader), {})
            states.append('通过' if row.get('status') == 'built' else '未通过')
            if row.get('status') == 'built':
                hashes.append(row['sha256'] + '  ' + Path(row['artifact']).relative_to('build/libs').as_posix())
        rows.append(f'| {target["minecraft"]} | {target["java"]} | {states[0]} | {states[1]} |')
    report = f'# Item Inspects {VERSION} 多版本构建\n\n通过表示编译、动画核心检查、Mixin 静态检查及 JAR 检查成功。游戏内验证另行记录。\n\n| Minecraft | Java | Fabric | NeoForge |\n| --- | --- | --- | --- |\n' + '\n'.join(rows) + '\n'
    (ROOT/'build/multiversion/REPORT.md').write_text(report, encoding='utf-8')
    (ROOT/'build/libs/SHA256SUMS.txt').write_text('\n'.join(hashes)+'\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--versions', nargs='+', default=[row['minecraft'] for row in MATRIX])
    parser.add_argument('--loaders', nargs='+', choices=['fabric', 'neoforge'], default=['fabric', 'neoforge'])
    parser.add_argument('--jdk21', default=os.environ.get('JAVA_HOME'))
    parser.add_argument('--jdk17', default=(ROOT/'.build-cache/jdk17-home.txt').read_text() if (ROOT/'.build-cache/jdk17-home.txt').exists() else os.environ.get('JAVA17_HOME'))
    parser.add_argument('--jdk25', default=os.environ.get('JAVA25_HOME'))
    args = parser.parse_args()
    unknown = set(args.versions) - {row['minecraft'] for row in MATRIX}
    if unknown:
        parser.error('Unknown versions: ' + ', '.join(sorted(unknown)))
    gradle = gradle8()
    failed = False
    logs = ROOT / 'build/multiversion/logs'
    logs.mkdir(parents=True, exist_ok=True)
    for row in MATRIX:
        game = row['minecraft']
        if game not in args.versions:
            continue
        for loader in args.loaders:
            results_file = ROOT/'build/multiversion'/f'results-{loader}.json'
            env = os.environ.copy()
            env['CI'] = 'true'
            jdk = args.jdk25 if row['java'] == 25 else args.jdk21
            if not jdk:
                raise RuntimeError('Specify --jdk25 / JAVA25_HOME for Minecraft 26.x')
            env['JAVA_HOME'] = jdk
            env['JAVA_TOOL_OPTIONS'] = env.get('JAVA_TOOL_OPTIONS', '') + ' -Djdk.net.unixdomain.tmpdir="' + str(ROOT / '.build-cache/no-unix-sockets') + '"'
            if row['java'] == 25:
                project = ROOT
                command = [str(ROOT/'gradlew.bat'), f':{loader}:build', f'-Pminecraft_version={game}', f'-Pneoforge_version={row["neoforge"]}']
                artifacts = ROOT / loader / 'build/libs'
            else:
                folder = 'multiversion' if loader == 'fabric' else 'multiversion/neo-legacy' if game == '1.20.1' else 'multiversion/neo-old' if row['java'] == 17 or game == '1.20.5' else 'multiversion/neo-modern'
                project = ROOT / folder
                command = [str(gradle), '-p', str(project), 'build', f'-Pminecraft_version={game}', f'-Pneoforge_version={row["neoforge"]}']
                artifacts = project / 'build' / ('' if folder.endswith('neo-legacy') else game) / 'libs'
            command += ['--console=plain', '-Dorg.gradle.internal.http.connectionTimeout=15000', '-Dorg.gradle.internal.http.socketTimeout=30000']
            homes = [str(Path(home).resolve()) for home in (args.jdk17,args.jdk21,args.jdk25) if home]
            command.append('-Porg.gradle.java.installations.paths=' + ','.join(homes))
            log = logs / f'{game}-{loader}.log'
            print(f'Building {game} {loader}...', flush=True)
            for attempt in range(3):
                with log.open('w' if attempt == 0 else 'a', encoding='utf-8') as out:
                    process = subprocess.run(command, cwd=ROOT, env=env, stdout=out, stderr=subprocess.STDOUT)
                text = log.read_text(encoding='utf-8', errors='replace')
                transient = any(message in text for message in ('Remote host terminated the handshake', 'Read timed out', 'Connection reset', 'Connection timed out'))
                if process.returncode == 0 or not transient or attempt == 2:
                    break
                print(f'Retrying dependency download for {game} {loader} ({attempt + 1}/2)...', flush=True)
            result = dict(minecraft=game, loader=loader, status='failed', log=str(log.relative_to(ROOT)))
            try:
                if process.returncode:
                    raise RuntimeError(f'Gradle exited {process.returncode}')
                artifact = artifacts / f'item-inspects-{loader}-{VERSION}+{game}.jar'
                verify(artifact, loader, row)
                destination = ROOT / 'build/libs' / game / artifact.name
                destination.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(artifact, destination)
                result.update(status='built', artifact=str(destination.relative_to(ROOT)), sha256=hashlib.sha256(destination.read_bytes()).hexdigest(), checks=['animation-core','mixin-targets','archive'], runtime='not-tested')
                sources = artifact.with_name(artifact.stem + '-sources.jar')
                if sources.exists():
                    shutil.copy2(sources, destination.with_name(sources.name))
            except Exception as error:
                failed = True
                result['error'] = str(error)
            results = json.loads(results_file.read_text()) if results_file.exists() else []
            results = [old for old in results if (old['minecraft'],old['loader']) != (game,loader)] + [result]
            temporary = results_file.with_suffix(f'.{os.getpid()}.tmp')
            temporary.write_text(json.dumps(results, indent=2)+'\n')
            temporary.replace(results_file)
            summarize()
            print(f'{game} {loader}: {result["status"]}' + (': '+result['error'] if 'error' in result else ''), flush=True)
    return int(failed)


if __name__ == '__main__':
    sys.exit(main())
