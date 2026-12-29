# 安装与使用

## 安装模组

在 [GitHub Release](https://github.com/Cha-Shao/ItemInspects/releases/tag/1.0.1) 中选择与游戏版本、加载器完全匹配的文件。支持 Minecraft Java 1.20.1 至 26.3，Java 和 NeoForge 版本可查阅[版本表](../multiversion/versions.json)。下表以 Minecraft 26.3 为例。

| 游戏环境 | 使用的文件 | 当前构建目标 |
| --- | --- | --- |
| Fabric | `item-inspects-fabric-1.0.1+26.3.jar` | Fabric Loader 0.20.1 |
| NeoForge | `item-inspects-neoforge-1.0.1+26.3.jar` | NeoForge 26.3.0.118 |

把与你的加载器匹配的一份 JAR 放入游戏实例的 `mods` 文件夹，然后重启游戏。不要同时安装两个版本。这是客户端模组；Fabric 版当前不依赖 Fabric API。自行构建的文件位于项目 `build/libs`；Gradle 构建产物位于各加载器的 `build/libs`。

模组支持简体中文和英语，按键名称随游戏语言切换；英文分类名为 Item Inspects，中文为“物品检视”。英文使用说明见 [English README](../README.en.md)。

## 播放动画

拿着有对应动画的物品，切到第一人称，按 **R**。可在“选项 → 控制 → 按键绑定 → 物品检视 → 检视手中物品”中更改检视键；修改会随原版设置保存。

每次按 R 都重新抽取动画，并从第 0 秒播放。攻击、使用物品、切换物品、打开界面、离开第一人称或退出世界会停止检视。没有动画时不弹提示。

## 安装动画资源包

把资源包文件夹或 ZIP 放进当前实例的 `resourcepacks` 文件夹，在游戏的资源包界面启用。文件夹根目录应直接包含 `pack.mcmeta` 和 `assets`；ZIP 内也一样，不要多套一层文件夹。

动画示例：

```text
pack.mcmeta
assets/item_inspects/inspects/minecraft/apple.json
assets/item_inspects/inspects/minecraft/apple.multi.random50.json
```

修改外置资源包后按 **F3+T**，等重载完成，再按 R。没有 F8 重载键。更新 JAR 内置动画需要重新构建并重启游戏。

高级调试也可将动画放进当前实例的 `config/item-inspects/animations`，保留 `minecraft/apple.json` 这样的相对路径。该目录同样在 F3+T 后刷新。

## 覆盖规则

本地 `config` 动画优先于资源包；资源包按游戏中的启用顺序覆盖；同一资源路径的启用资源包可覆盖 JAR 内置动画。随机变体以“触发物品 + 注释”区分身份，改权重时请移除旧概率文件，避免重复。

遇到加载错误，查看实例的 `logs/latest.log`，搜索 `ItemInspects`。错误文件会被记录并跳过。
