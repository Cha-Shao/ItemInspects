# 运行时结构

当前动画数据统一为 `format: 1`。字段和命名见 [动画规范](animation-contract.md)，构建与检查见 [开发文档](development.md)。

1. OptionsMixin 在原版设置读取之前注册检视按键，放入 Item Inspects 分类。
2. InspectClient 每次收到检视键重新抽取并从头播放；交互、界面和视角变化按条件取消。
3. AnimationRepository 从资源包和本地 config 收集当前命名的 JSON，按触发物品组成随机池；随 F3+T 失效并重新加载。
4. InspectAnimation 解析 format: 1 的基准、关键帧、父子关系和物品绑定，并校验无效数据。
5. AnimationPlayer 根据时间与插值类型采样；RigTransforms 按完整父链计算变换。
6. InspectRenderer 在第一人称手持阶段提交原版物品与玩家手臂，使用玩家模型和皮肤；动画不提供手臂模型。

动画在精确结束时刻交还原版，不附加平滑。BB 的 IK 在导出时烘焙，模组不运行 IK 求解器。
