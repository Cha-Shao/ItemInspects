# 动画文件规范

## 命名

| 用途 | BB 动画名 | inspects 下的文件 |
| --- | --- | --- |
| 默认苹果动画 | `minecraft:apple` | `minecraft/apple.json` |
| 苹果 50 权重变体 | `minecraft:apple#multi?random=50` | `minecraft/apple.multi.random50.json` |
| 苹果 0.5 权重变体 | `minecraft:apple#spin?random=0.5` | `minecraft/apple.spin.random0.5.json` |
| 主手剑、副手苹果 | `minecraft:diamond_sword+minecraft:apple` | `minecraft/diamond_sword/_offhand_/minecraft/apple.json` |
| 上述组合的随机变体 | `minecraft:diamond_sword+minecraft:apple#spin?random=5` | `minecraft/diamond_sword/_offhand_/minecraft/apple.spin.random5.json` |

完整资源路径为 `assets/<资源包命名空间>/inspects/<表中的文件>`。插件当前使用 `item_inspects` 作为资源包命名空间；物品本身仍可属于任意模组。

只写主手 ID 时副手不限；写 `+minecraft:air` 要求副手为空。存在精确双手组合池时优先使用它；不存在组合池才回退到主手池，不会在一次抽签失败后再抽一次主手池。

BB 动画名使用 `物品ID#comment?random=50`；主副手组合和 `~` 通配可照常使用。`?random=0` 与不写 random 都代表默认。BB 动画名只使用上述格式；导出文件名继续使用 `.comment.random50.json`，无需更新 mod。注释区分同一物品的随机变体，同一注释不要同时保留多个概率文件。概率必须是有限、非负数字。文件名是配置来源，运行时会覆盖 JSON 中重复的名称和权重字段。

注释可含小写字母、数字、点、横线、下划线。`#` 分隔触发物品与注释，`?random=` 后填写权重；正权重必须填写注释。新 BB 命名格式可明确区分含点号的物品 ID 与注释。资源文件路径仍沿用旧格式，含点号的物品路径与变体名组合仍可能存在歧义。

## 物品前缀通配

触发物品支持末尾 `~`，表示匹配同一命名空间下、名称以指定前缀开头的所有物品。例如 `minecraft:music_disc~` 匹配 `minecraft:music_disc_13`、`minecraft:music_disc_cat` 等，也匹配与前缀本身同名的物品。`~` 只能出现一次且位于每个物品路径末尾，前面必须有名称前缀；命名空间不支持通配。内部参照组使用具体物品 ID 或 current，不能直接使用通配符。

| BB 动画名称 | 导出路径 |
| --- | --- |
| `minecraft:music_disc~` | `minecraft/_patterns_/music_disc.json` |
| `minecraft:music_disc~#spin?random=50` | `minecraft/_patterns_/music_disc.spin.random50.json` |
| `minecraft:music_disc~+minecraft:apple` | `minecraft/_patterns_/music_disc/_offhand_/minecraft/apple.json` |

`_patterns_` 和 `_offhand_` 为保留路径段，不能用于普通触发物品路径。通配符不直接写入资源文件名；加载器从 `_patterns_` 路径恢复末尾 `~`，文件路径仍是配置来源。

匹配优先级：精确主副手组合、精确主手、匹配的通配条件。多个通配条件匹配时，固定字符总数更多的优先；相同时先选主副手组合，再按条件字典序决定。只对选中的动画池抽签一次，抽到空分支不会继续尝试其他条件。每个通配条件有独立的默认和随机动画池。

通配条件只决定何时触发；显示物品由各参照组绑定决定。要显示实际手持物品，请使用 `current`。

### 动态主手物品 current

先加载具体物品作为 BB 参照，再把物品控制组内部的参照组（例如 `minecraft:apple`）改名为 `current`。BB 保留已有模型、贴图和持物基准，改名不加载素材。导出对象的 `item` 为 `current`；游戏使用实际主手 ItemStack 渲染，保留组件、附魔光效等状态。

`current` 始终表示主手，适用于精确或通配触发。多个独立物品控制组可各自包含 `current`，同时显示主手物品的视觉副本，不生成真实物品。动画继续制作在父级 `item` / `item_*` 上。

例如动画名为 `minecraft:music_disc~`、参照组名为 `current`：BB 显示创作时的参照唱片，游戏显示实际拿着的具体唱片。

## 概率分配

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

`camera` 为保留的镜头控制节点，导出键也为 `camera`。它位于 root 下，但播放时仅使用其自身局部位置／旋转增量，独立于 root 动画；位置 16 单位等于游戏 1 格，旋转为度，采用 ZYX 欧拉旋转。预览与运行时使用相对静止旋转的镜头增量，未提供 camera 时保持原视角。游戏将镜头增量应用到世界摄像机，并把其逆变换应用到手与物品；不改变玩家实际位置、朝向或 FOV。作者应将镜头关键帧在结尾归零。

只支持数值位置、旋转，不支持表达式、缩放或双数据点关键帧。IK 在 BB 导出时以 60 FPS 烘焙，包含准确的结束时间。模组按动画时长结束，不额外平滑归位，作者需自己制作返回姿势。

当前只使用上文的命名与 format: 1 结构。开发期间导出的其他格式请用当前插件重新导出。
