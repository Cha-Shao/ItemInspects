# 动画文件规范

## 命名

| 用途 | BB 动画名 | inspects 下的文件 |
| --- | --- | --- |
| 默认苹果动画 | `minecraft:apple` | `minecraft/apple.json` |
| 苹果 50 权重变体 | `minecraft:apple.multi.random50` | `minecraft/apple.multi.random50.json` |
| 苹果 0.5 权重变体 | `minecraft:apple.spin.random0.5` | `minecraft/apple.spin.random0.5.json` |
| 主手剑、副手苹果 | `minecraft:diamond_sword+minecraft:apple` | `minecraft/diamond_sword/_offhand_/minecraft/apple.json` |
| 上述组合的随机变体 | `minecraft:diamond_sword+minecraft:apple.spin.random5` | `minecraft/diamond_sword/_offhand_/minecraft/apple.spin.random5.json` |

完整资源路径为 `assets/<资源包命名空间>/inspects/<表中的文件>`。插件当前使用 `item_inspects` 作为资源包命名空间；物品本身仍可属于任意模组。

只写主手 ID 时副手不限；写 `+minecraft:air` 要求副手为空。存在精确双手组合池时优先使用它；不存在组合池才回退到主手池，不会在一次抽签失败后再抽一次主手池。

random0 与不写 random 都代表默认。注释区分同一物品的随机变体，同一注释不要同时保留多个概率文件。概率必须是有限、非负数字。文件名是配置来源，运行时会覆盖 JSON 中重复的名称和权重字段。

注释可含小写字母、数字、点、横线、下划线。随机后缀放在末尾；物品 ID 自身含点号时与注释有分隔歧义，当前按物品段首个点号作为注释起点，普通原版物品不受影响。

## 概率

| 随机权重总和 | 默认动画 | 随机动画 |
| --- | --- | --- |
| 小于 100 | 分配剩余概率 | 按标注数值作为百分比 |
| 等于 100 | 不播放默认 | 按标注数值分配 |
| 大于 100 | 禁用默认 | 各自权重除以总权重 |

例如 multi=50 时，默认和 multi 各 50%；a=80、b=80 时，默认为 0，a 和 b 各 50%。缺少默认动画时，默认对应的概率分支不播放。每次按 R 重新抽签并从零开始。

## 数据与播放

当前首发动画格式统一为 `format: 1`。导出器与模组使用同一套结构，不保留开发期间其他版本的解析分支。关键字段：

- `rest`：组的基准原点与旋转。
- `tracks`：位置、旋转关键帧，含插值方式与逐轴 Bezier 控制柄。
- `parents`：父子关系；`objects`：物品对象、完整 ID 与参照基准。
- `hand_rig.source=runtime_player_model`：使用游戏玩家手臂，不提供手臂模型。
- `preview`：创作坐标基准与主副手方向。

普通组使用 UUID 派生的稳定键；双臂在运行时映射为 right_hand / left_hand。手臂皮肤与物品贴图不写入动画 JSON。动画不包含手臂几何。

只支持数值位置、旋转，不支持表达式、缩放或双数据点关键帧。IK 在 BB 导出时以 60 FPS 烘焙，包含准确的结束时间。模组按动画时长结束，不额外平滑归位，作者需自己制作返回姿势。

当前只使用上文的命名与 format: 1 结构。开发期间导出的其他格式请用当前插件重新导出。
