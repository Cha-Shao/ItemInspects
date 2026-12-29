## 简体中文

修复了部分 NeoForge 版本在启动时因注册资源重载监听器而崩溃的问题（[反馈 #2](https://github.com/Cha-Shao/ItemInspects/issues/2)）。如果你使用 NeoForge 游玩 **Minecraft 1.21.4 至 1.21.11、26.1 或 26.1.1**，请更新到 1.0.1。

在客户端 `mods` 文件夹中，用与游戏版本、加载器匹配的新 JAR 替换旧版。无需修改动画文件。按 **R** 检视物品，按 **F3 + T** 重载资源后，下一次检视会读取更新后的动画。

## English

Fixed a startup crash when registering the client resource reload listener on NeoForge ([issue #2](https://github.com/Cha-Shao/ItemInspects/issues/2)). Update to 1.0.1 if you use NeoForge on **Minecraft 1.21.4 through 1.21.11, 26.1, or 26.1.1**.

Replace the previous JAR in your client’s `mods` folder with the one matching your exact Minecraft version and loader. Existing animation files still work. Press **R** to inspect an item. After **F3 + T**, your next inspection loads the updated animations.

[Source / 源码 · AGPL-3.0-only](https://github.com/Cha-Shao/ItemInspects/tree/1.0.1)
