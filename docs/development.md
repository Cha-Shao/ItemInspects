# 模组二次开发

作者：Cha_Shao。代码采用 AGPL-3.0-only。开始前先阅读 [项目结构](../README.md) 和 [动画规范](animation-contract.md)。

## 环境

- JDK **25**。
- 修改 BB 插件时需要 Node.js；插件打包与测试只使用 Node 内置模块，不需要 npm install。
- Gradle 构建需要访问 Fabric、NeoForge 和 Maven 仓库。
- 使用本地构建脚本时还需要已安装且依赖完整的 Minecraft 26.3 实例，以及 PowerShell 7。

## 修改代码的位置

| 想改什么 | 从哪里看 |
| --- | --- |
| 关键帧、平滑插值、播放时间 | `common/src/main/java/dev/iteminspects/animation/AnimationPlayer.java` |
| 动画 JSON 解析 | 同目录的 `InspectAnimation.java` |
| 随机权重 | 同目录的 `AnimationPool.java` |
| 查找动画、资源包重载、覆盖规则 | `shared-client/src/main/java/dev/iteminspects/client/AnimationRepository.java` |
| R 键触发、取消条件 | 同目录的 `InspectClient.java` |
| 第一人称物品与原版手臂渲染 | 同目录的 `InspectRenderer.java`、`RigTransforms.java` |
| 原版方法注入 | `shared-client/src/main/java/dev/iteminspects/mixin` |
| 加载器入口 | `fabric/src/main/java`、`neoforge/src/main/java` |

共用运行时代码放在 `common` 与 `shared-client`；只把加载器相关的注册放入各加载器目录，避免维护两套播放逻辑。

## Gradle 构建

从 1.20.1 起的 Fabric／NeoForge 逐版本构建使用 [多版本构建指南](multiversion.md) 和 `tools/build-versions.py`。下面的根目录 Gradle 命令默认仍构建 26.3。

在项目根目录运行：

```powershell
./gradlew.bat :fabric:build :neoforge:build
```

对应产物通常位于 `fabric/build/libs` 与 `neoforge/build/libs`。版本号当前在根目录 `build.gradle`，加载器版本在各子项目构建脚本中。

**验证状态：**多版本 Gradle 路线已完成矩阵内各目标的编译、动画核心、Mixin 静态检查和 JAR 检查；下面的本地构建路线也已验证。逐版本客户端启动、游戏视觉效果和其他渲染模组兼容性仍需补充，构建通过不表示这些运行测试已经完成。

## 使用已有游戏依赖构建（Windows）

这个脚本从游戏实例的版本 JSON、客户端 JAR 和 libraries 收集编译依赖。不会把 Minecraft 类打入模组。

把下面示例路径换成自己的实际位置：

```powershell
./tools/build-local.ps1 `
  -MinecraftRoot 'D:/Games/Minecraft/.minecraft' `
  -VersionFolder '26.3-Fabric 0.20.1' `
  -JdkHome 'C:/Java/jdk-25'

./tools/test-local.ps1
```

`MinecraftRoot` 下必须有 `versions` 和 `libraries`，`VersionFolder` 指向对应版本文件夹。默认 MinecraftRoot 为 %APPDATA%/.minecraft，JdkHome 取 JAVA_HOME；非标准安装请显式传参。缺失的编译期 FML、mergetool、NeoForge 和事件总线依赖会下载到 `.build-cache`。

本地构建产物：

```text
build/libs/item-inspects-fabric-1.0.1+26.3.jar
build/libs/item-inspects-neoforge-1.0.1+26.3.jar
```

`test-local.ps1` 使用上一次本地构建记录，因此先构建再测试。它检查解析、随机分配、重播、插值、结束边界和多物品父子变换，不代替游戏启动测试。

## 更新内置动画

两个加载器都会把 `authoring/resourcepack/assets/item_inspects/inspects` 的动画复制到 JAR 中。BB 导出时选择 `authoring/resourcepack`，再重新构建。

项目动画统一为 format: 1。`shared-client/src/main/resources` 中也有内置动画，构建时由 authoring 中同路径的文件覆盖。日常创作统一向 authoring/resourcepack 导出。

生成单独的动画资源包 ZIP：

```powershell
./tools/build-resource-pack.ps1
```

默认读取 `authoring/resourcepack/assets/item_inspects/inspects`，输出 `build/libs/item-inspects-animations-26.3.zip`。

## 修改 BB 插件

修改 `blockbench` 中的源码，然后运行：

```powershell
node tools/build-workbench.mjs
node --check authoring/item_inspects_workbench.js
node --test tools/workbench.test.cjs
```

在 BB 插件窗口重新加载 `authoring/item_inspects_workbench.js`。不要只改生成文件，否则下一次打包会覆盖修改。

## 提交和发布

提交代码、文档、Gradle Wrapper、插件源码和生成的 AIO JS；动画源工程是否发布由作者决定。不要提交 Minecraft 客户端 JAR、本地缓存、日志和游戏实例；相应目录已加入 `.gitignore`。

修改 JSON 格式时同时检查 JS 导出器、Java 解析器与测试。发布前至少验证：R 连按重新抽取、默认／随机权重、资源包重载、左右撇子、粗细手臂、多物品、切换物品和攻击取消。

分发修改版时保留 AGPL 声明，按 AGPL-3.0 提供相应源码。项目自身没有替你授权 Minecraft、Blockbench 或第三方资源素材；它们各自的许可证继续有效。
