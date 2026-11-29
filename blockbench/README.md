# Blockbench 插件源码

作者：Cha_Shao · AGPL-3.0-only。

使用者安装 `authoring/item_inspects_workbench.js`，无需安装此目录。创作步骤见 [创作流程](../docs/authoring.md)。

## 源码和生成文件

```text
blockbench/src/item_inspects_workbench.js  BB 界面、模型创建、参照加载、IK 烘焙
blockbench/item_inspects_core.cjs          命名、数字验证、JSON 导出
blockbench/src/starter-rig.json           初始骨架、手臂预览数据、默认皮肤

tools/build-workbench.mjs                 将以上内容合并成单个 JS
authoring/item_inspects_workbench.js       生成的 AIO 安装文件
```

核心 CJS 与初始骨架在打包时内嵌，运行时不读取 `blockbench` 目录。`path`、`fs` 和 Blockbench API 由桌面环境提供。物品素材由使用者选择的 JAR 提供，不随插件附带客户端 JAR。

素材 JAR 应由使用者从自己的合法安装中选择，读取用途为本地创作预览。公开分发插件、初始骨架或 BB 工程前，应检查内嵌皮肤与贴图的来源，只保留已获相应分发许可的素材；AGPL-3.0 仅覆盖本项目原创代码，不替第三方素材授权。完整资源使用说明见 [项目分发说明](../README.md#维护与分发)。

## 开发步骤

1. 修改源码，而不是直接编辑 AIO 安装文件。
2. 在项目根目录执行 `node tools/build-workbench.mjs`。
3. 执行 `node --check authoring/item_inspects_workbench.js` 和 `node --test tools/workbench.test.cjs`。
4. 在 BB 重新加载安装文件，检查现有工程没有丢失关键帧。
5. 用临时资源包验证实际导出，再进游戏验证动作。

生成文件与源码一起提交，方便创作者直接安装。新建格式使用 `ModelFormat`；界面使用原生 `InputForm` 和 `Dialog`，字段说明由原生问号组件展示；目录选择使用 `Blockbench.pickDirectory`。

## 约定

- `hand` / `offhand` 为主副手；`item_*` 为独立物品动作组。
- 内部物品参照组的完整 ID 决定模型绑定；动画名决定触发物品和随机权重。
- 动作轨道以 UUID 绑定，普通组名变化不会改变轨道身份。
- 双臂模型只用于预览，游戏用原版玩家模型。
- 导出时每次选择资源包根目录，检查 `pack.mcmeta`；不读取旧的 resource-pack.json。
- IK 导出为 60 FPS 的最终局部旋转，工程中保留 IK。
- 插件更改工程内容时使用可撤销的 BB Undo 操作；导出校验和烘焙应保留原始关键帧。
- 当前第一人称预览为 FOV 70°、16:9，不随世界 FOV 设置改变。

命名和格式详见 [动画规范](../docs/animation-contract.md)。
