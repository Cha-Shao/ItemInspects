# 动画创作文件

新手请直接阅读 [完整创作流程](../docs/authoring.md)。

- `item_inspects_workbench.js`：可直接安装的 AIO Blockbench 插件。
- `source`：保存可编辑的 `.bbmodel` 源工程。
- `resourcepack`：包含 `pack.mcmeta` 的资源包，模组构建固定从这里取内置动画。

导出按钮每次选择资源包根文件夹。选择其他资源包只影响这次导出，不改变构建来源。

修改插件请编辑 `blockbench` 源码并重新打包，详见 [插件开发](../blockbench/README.md)。
