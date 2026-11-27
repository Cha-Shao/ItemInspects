import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, join, dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import core from '../blockbench/item_inspects_core.cjs';

export const exportAnimations = core.exportProject;
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [source, flag, destination] = process.argv.slice(2);
  if (!source || flag !== '--output' || !destination) {
    console.error('Usage: node tools/export-animation.mjs file.bbmodel --output directory');
    process.exitCode = 1;
  } else {
    const model = JSON.parse((await readFile(source, 'utf8')).replace(/^\uFEFF/, ''));
    const animations = core.exportProject(model);
    for (const animation of animations) {
      const target = join(destination, animation.file);
      await mkdir(dirname(target), {recursive: true});
      await writeFile(target, JSON.stringify(animation.data, null, 2) + '\n');
      console.log(target);
    }
  }
}
