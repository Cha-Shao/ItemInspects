# 多版本构建

构建矩阵从 Minecraft **1.20.1 到 26.3**，仅包含正式游戏版本，为每个版本分别生成 **Fabric 和 NeoForge** JAR。加载器本身在部分短期游戏版本上只有 Beta 发布，因此对应的 NeoForge 依赖仍可能带 `-beta`。

精确游戏版本、Java 版本和固定 NeoForge 依赖见 [`multiversion/versions.json`](../multiversion/versions.json)。不把一个版本的 JAR 改名后用于其他版本，也不把 Forge 文件标记为 NeoForge。

## Windows 构建

需要 Python 3、Node.js，以及 JDK 17、21、25。JDK 17 用于旧版 NeoForge 的游戏依赖处理，Gradle 8 本身用 JDK 21 启动；26.x 使用 JDK 25 和项目现有 Gradle Wrapper。脚本会从 Gradle 官方下载 Gradle 8.14.3 并校验 SHA-256，所有下载与缓存都留在忽略目录中。

```powershell
python tools/build-versions.py `
  --jdk17 'C:/Java/jdk-17' `
  --jdk21 'C:/Java/jdk-21' `
  --jdk25 'C:/Java/jdk-25'
```

也可以通过 `JAVA17_HOME`、`JAVA_HOME`、`JAVA25_HOME` 指定这三个 JDK。已在本地准备 JDK 17 时，脚本也可读取 `.build-cache/jdk17-home.txt` 中的路径。

只构建指定目标：

```powershell
python tools/build-versions.py --versions 1.20.1 1.21.1 --loaders fabric neoforge
```

输出位置：

- `build/libs/<游戏版本>/item-inspects-<加载器>-1.0.1+<游戏版本>.jar`：可安装的模组。
- 同目录的 `-sources.jar`：Java 源码附件，不要当作模组安装；完整构建源码、脚本和资源以仓库为准。
- `build/multiversion/logs/`：逐目标 Gradle 日志。
- `build/multiversion/results-*.json`：成功／失败、校验和及验证状态。
- `build/multiversion/REPORT.md` 和 `build/libs/SHA256SUMS.txt`：汇总表和模组 JAR 校验和。

依赖下载遇到 TLS 连接中断或超时会有限重试；编译和验证错误不会按网络问题重试。Windows 构建进程还会针对部分 JDK 的 Unix domain socket 回环问题设置局部 JVM 参数，不修改全局系统设置。

## 适配结构

- `common`：共享动画解析、随机池和插值，使用 Java 17 兼容 API。
- `shared-client`：26.3 运行时，同时提供旧版可复用的资源加载、骨架变换和部分 Mixin。
- `compat`：旧渲染接口所需的客户端、手臂／物品、地图、相机和 HUD 适配模板。
- `tools/generate-compat.mjs`：根据实际接口变化生成各目标源码，产物留在各项目 `build` 目录；不要直接修改生成文件。
- `multiversion`：旧版 Fabric、NeoForge 1.20.1、NeoGradle 旧版和 ModDevGradle 新版构建入口。

Fabric 1.20.1～1.21.11 通过 Loom 重映射为 intermediary；NeoForge 1.20.1 通过 legacy ModDevGradle 重混淆为 SRG 并生成 Mixin refmap。其他 NeoForge 目标使用 Mojang 命名。26.1～26.2 仍使用旧手持渲染器适配，26.3 保留原有独立渲染状态实现。

资源重载监听器由各加载器注册。NeoForge 1.21.4 及以上使用模组事件总线的 `AddClientReloadListenersEvent`，旧版使用 `RegisterClientReloadListenersEvent`。部分 NeoForge 版本在事件结束后会冻结监听器列表，因此 Minecraft 构造函数尾部的注册逻辑仅用于 Fabric。

## 验证范围

每个 `build` 都执行已有动画核心检查（随机权重、结束边界、多物品、父子变换和 Blockbench 曲线样本），以及 Mixin 静态检查（目标类、字段、注入方法参数、INVOKE 点和地图 invoker）。打包后继续检查许可证、版本声明、Java 字节码版本、ZIP 重复项及是否意外包含 Minecraft 类。

NeoForge 1.21.8 的构建还会运行 `verifyClientReload`。它在无窗口环境中通过模组事件总线注册监听器，检查排序后的监听器列表，再连续重载两次资源，验证动画播放已停止且缓存已失效。

这些检查不代替游戏内测试。报告中的 `runtime: not-tested` 表示构建脚本未验证该目标的客户端启动、动画视觉效果及与其他渲染模组的兼容性，发布前仍需在对应游戏版本中检查。
