# Item Inspects

![iron_hoe animation](./docs/showcase1.gif)
![apple animation](./docs/showcase2.gif)

[简体中文](README.md) | [English](README.en.md) · 1.0.1

为 Minecraft Java 1.20.1 至 26.3 制作的客户端物品检视模组，提供 Fabric 和 NeoForge 两个版本。使用配套 Blockbench 插件制作第一人称动画，按 **R** 播放；再次按 R 会重新抽取动画并从头播放。

本项目不是 Minecraft 官方产品，未经 Mojang 或 Microsoft 批准，亦不与其关联。

## 从哪里开始

[下载 1.0.1](https://github.com/Cha-Shao/ItemInspects/releases/tag/1.0.1)。请按游戏版本和加载器选择一个 JAR。自行编译请参阅[多版本构建指南](docs/multiversion.md)。

- 只想安装模组：[安装与使用](docs/installation.md)。
- 想制作动画：[创作流程](docs/authoring.md)，从安装 BB 插件开始。
- 想修改模组：[模组二次开发](docs/development.md)。
- 想修改 BB 插件：[插件开发说明](blockbench/README.md)。
- 想了解命名与数据：[动画文件规范](docs/animation-contract.md)。

## 目录

```text
blockbench/                BB 插件源码、导出逻辑、内置骨架源数据
  src/
  item_inspects_core.cjs
authoring/
  item_inspects_workbench.js  可直接安装的 AIO 插件
  source/                    动画创作工程
  resourcepack/              要随模组打包的动画资源包
common/                    动画解析、插值和随机抽取
shared-client/             两个加载器共用的客户端渲染、按键和 Mixin
fabric/                    Fabric 入口和构建配置
neoforge/                  NeoForge 入口和构建配置
tools/                     插件打包、模组本地构建和测试工具
docs/                      使用、创作和开发文档
```

本地还可能有 `build`、`.build-cache`、`logs`、`run-smoke` 等生成目录，它们已加入 Git 忽略规则。Minecraft 客户端 JAR 不应提交到仓库。`authoring/item_inspects_workbench.js` 是用于分发的文件，应随源码提交。

## 支持的行为

- 原版和模组物品 ID、主副手组合触发、多个物品同时出现在动画里。
- 默认动画与随机变体；超过 100 的随机权重自动归一。
- 位置和旋转关键帧，支持 linear、step、Catmull-Rom、Bezier；IK 在导出时烘焙。
- 游戏使用原版物品渲染与玩家手臂模型，适配粗臂／细臂、玩家皮肤和袖层。
- 动画可随 JAR 内置，也可由资源包覆盖；F3+T 后更新，无动画时静默。

当前 BB 自动参照加载支持单层、方形、静态贴图的 generated/handheld 平面物品。方块、多层、染色和动态特殊模型不能直接自动生成参照。正式动画的游戏内视觉效果仍需要作者验证，尤其是其他渲染模组的兼容性。

## 维护与分发

修改源码后请重新生成 AIO 插件，并运行相关检查，具体命令见开发文档。分发修改后的代码或二进制时请遵守 [AGPL-3.0](LICENSE)，并保留作者和许可证信息。许可证覆盖本项目原创代码；Minecraft、Blockbench、加载器及第三方素材仍遵循各自许可。

请自行通过官方启动器合法安装 Minecraft: Java Edition，并选择本机客户端 JAR。插件读取其中的模型和贴图，仅用于本地动画创作预览。本项目不提供 Minecraft 客户端或原版资源下载。分享 BB 工程前，请移除未获再分发许可的内嵌素材；客户端 JAR、提取出的原版素材及含有这些素材的工程，不应随仓库或发布包分发，除非已获得相应许可。

AGPL-3.0 不授予 Minecraft 代码、贴图、模型或其他第三方素材的使用和再分发权利。使用 Minecraft 及其资源仍须遵守 [Minecraft EULA](https://www.minecraft.net/en-us/eula) 和 [Minecraft 使用指南](https://www.minecraft.net/en-us/usage-guidelines)。
