# Item Inspects

![iron_hoe animation](./docs/showcase1.gif)
![apple animation](./docs/showcase2.gif)

[简体中文](README.md) | [English](README.en.md) · 1.0.1

A client-side item inspection mod for Minecraft Java 1.20.1 through 26.3, available for Fabric and NeoForge. Create first-person animations with the companion Blockbench plugin, then press **R** to inspect your held item. Pressing R again selects an animation and restarts playback.

## Installation

[Download 1.0.1](https://github.com/Cha-Shao/ItemInspects/releases/tag/1.0.1) and choose the JAR for your exact Minecraft version and loader. See the [version matrix](multiversion/versions.json) for Java and NeoForge versions. The following examples are for Minecraft 26.3.

- Fabric: `item-inspects-fabric-1.0.1+26.3.jar` (Fabric Loader 0.20.1 or later; Fabric API is not required).
- NeoForge: `item-inspects-neoforge-1.0.1+26.3.jar` (NeoForge 26.3.0.118 or later within Minecraft 26.3).
- Minecraft 26.3 requires Java 25. Install only the JAR matching your loader in the instance's `mods` folder, then restart the game.

English and Simplified Chinese keybinding labels follow the game's language. Change the inspect key under Options → Controls → Key Binds → Item Inspects. Attacking, using or switching items, opening a screen, or leaving first-person view cancels inspection. Items without a matching animation do nothing.

## Creating animations

Install `authoring/item_inspects_workbench.js` as a local Blockbench plugin and create an Item Inspects project. Select your own Minecraft client JAR for item references. The workbench provides animation creation, first-person/free-view previews, camera following, player skin references, and export to a resource pack.

The template separates hand IK parents (`hand_ik`, `offhand_ik`) from wrist rotation groups (`hand`, `offhand`). Their locators are siblings of the wrist groups, so IK does not overwrite wrist rotation. Add position keyframes to `handIK` / `offhandIK` and rotation keyframes to the wrist groups. IK is baked during export. Both the outer item control group and the inner item reference group support position and rotation animation.

Enable your exported resource pack in Minecraft and press **F3+T** after changes. Animations can also be bundled inside the mod. Updating bundled animations requires rebuilding the JAR and restarting the game. See the [authoring guide (Chinese)](docs/authoring.md) and [animation format (Chinese)](docs/animation-contract.md) for details.

## Features

- Vanilla/modded item IDs, main/offhand trigger combinations, and multiple animated item objects.
- Default animations and weighted random variants.
- Position/rotation tracks with linear, step, Catmull-Rom, and Bezier interpolation.
- Native item rendering and player skins, including slim arms, sleeves, and left-handed settings.
- Animated inspection cameras with an inversely moving crosshair that preserves the original aim direction.
- Resource-pack animation overrides; no server installation required.

Automatic Blockbench references currently support single-layer generated/handheld items with square, static textures. Blocks, multilayer textures, tinting, and special dynamic models require separate reference preparation. Validate final visuals in-game, especially with other rendering mods.

## Development and license

Run `node tools/build-workbench.mjs` to rebuild the standalone plugin and `node tools/workbench.test.cjs` for exporter checks. See the [development guide (Chinese)](docs/development.md) for mod builds and Java checks.

Original project code is licensed under [AGPL-3.0](LICENSE). Minecraft, Blockbench, loaders, and third-party assets retain their own licenses. Obtain Minecraft through the official launcher; this repository does not distribute its client JAR or extracted assets. Remove assets you lack permission to redistribute before sharing Blockbench projects.

Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
