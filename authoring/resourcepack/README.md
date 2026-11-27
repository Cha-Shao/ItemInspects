# Item Inspects 示例资源包

适用于 Minecraft 26.3，需要安装 Item Inspects 模组。目录按用户指定名称保留为 exmaple。

把整个 exmaple 文件夹或旁边的 exmaple.zip 放进游戏 resourcepacks 目录，在游戏里启用，再按 F3+T。拿着苹果按 R 检视。

此包包含新制作的两秒演示动作，不是你正在 BB 编辑的正式动画：

- minecraft:apple：默认轻抬、转动物品，实际概率 95%。
- minecraft:apple#turn&random=5：转动幅度更大的演示变体，概率 5%。

动作使用 Catmull-Rom 平滑插值，末尾回到初始姿势，不依赖模组额外平滑。双臂几何与 UV 来自现有模板样例，皮肤在游戏内绑定当前玩家。这里不包含 Minecraft 图片或 BB 工程。

文件路径：

    pack.mcmeta
    assets/item_inspects/inspects/minecraft/apple/default.json
    assets/item_inspects/inspects/minecraft/apple/turn.random_5.json

想换成自己的动画：BB 点「导出到其他目录」，选择 assets/item_inspects/inspects 文件夹；保留导出器生成的 minecraft/apple 等子目录。覆盖后按 F3+T；若使用 ZIP，则先重新压缩 ZIP。

本地 config/item-inspects/animations 的同标识动画优先级更高。测试这个资源包时，确认本地没有同标识的开发覆盖。资源包无需重新编译模组。
