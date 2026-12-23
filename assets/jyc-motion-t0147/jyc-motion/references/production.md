# 动作配方

**验收台随动作自动生成。** 在 config 写 `show` 和 `detail`，沿用统一模板。帧号取本地 0 起，局部框用原片绝对坐标 `[左,上,宽,高]`。交互与拼图、接缝共用这些标注。详见[验收台约定](viewer.md)。

新动作先看项目根目录 `projects/fixture/action.cjs`。放在 `projects/<小写动作名>/action.cjs`，导出 config、pose、label。可附 select、refine、assign、control。不要把素材绝对路径、账号、HTTP 入口或游戏配置复制进配方。

**视频入口（S1）**　先读[大肥鱼采帧抠图](film.md)。`survey` 做原片相位诊断，`sample` 用同一个 T0143 解码器录下制作区间和额外一个参照终点，原始 RGBA 保存在 input。普通绿幕新配方默认 `videoMatte:"sprite"`。不需要 material、refine，也不要重复去绿。采样时自动测色和清边，按原尺寸存 `input/sprite/0.rgba` 等直通 RGBA8 帧，最后的比较终点不参与抠像。检查 `sample.json` 的 videoMatte、spriteMatte、spriteSource。拆件和检查使用同一份经指纹核对的透明帧。按宽×高×4×播放帧数估计透明缓存字节，原片缓冲另算。普通动作一次原尺寸引用帧限 1500 MiB，过长时先选短段。

**兼容**　有自定义 material 或 refine 的旧配方默认 `videoMatte:"recipe"`，沿用其特殊材质。迁移时新建副本，移除旧 refine 和材质覆盖后再选 sprite。明确选择 sprite 又提供 refine 会报错。fixture 为自测图形。龙铠另用 `film` 和 `after-uncover`，先去旧武器再抠图。旧批次继续用原工具审片。

1. **范围**　config 指定原片相对路径 source、sha256、width、height、fps、start、frames。需要一个额外的原片终点只用来评分；播放末尾回到起点。bounds 为原画半开矩形 [左,上,右,下]，宽高均取偶数，含刀尖与发梢。锁定 H、body、head、ground、neck、手别、遮挡及局部 ROI。原片坐标 x 向右、y 向下。头高与接地不同的片子分别标定。
2. **选姿势**　sample 在原尺寸逐帧计绿差前景并以两像素步长累计相邻帧 RGB 平均差、轮廓变化和大差异比例。超过任一 motion 阈值即候选。events 是不可丢的本地帧号，首帧必选。按接地、极限、发梢回转、手背翻向、眨眼和遮挡补充。可传 keys 或 select(summary,candidates) 明确最终列表。查看 `input/sheetNN.png` 和 sample.json。分镜从左到右、从上到下。停顿时复用姿势，保留源时长。若有独立留出实验，先锁算法及帧号，不能把已见或制作过的帧叫作未见。
3. **整人定姿**　pose(f,{raw,data}) 返回 points、parts、joints、hidden。先比头颈领口、肩胯、身体重心和持械手，在远手遮挡、领口、衣摆交错时标缺失点。points 为共享二维坐标，光学测量点与安装点要区分。人物前身 A/B 命名需在配方中写清，不按画面左右猜持刀手。
4. **部位与层序**　parts 从后到前。每项给 id、from、to、kind、masks。kind 取 hard、joint、cloth 或 light。masks 为多边形数组；重叠由后列的前景取得。under 只在指定完全不透明的小范围保留底色供接缝遮挡。joints 每项为 [共享点,部位一,部位二]。两个部位都必须声明此安装点。硬件只许整段相似变换。布片可加第三点 pivot 做仿射，发束与衣摆拆多段。不要把整条手臂或甲片做成一条软带。未分配的可见像素会阻止装配。图集留 2 px 间隔，单边不超过 4096。
5. **旧材质分支**　仅在 recipe 模式配置 material.screen.bands 两侧取样带或 .rgb 纯绿值。材料模板沿用邻域支持、深色细线与溢色抑制。refine(f,data,raw,flame) 可按镜头处理地面、抠像和特殊光效；assign 可在命名遮罩交叠处限定归属。不要给整块涂深色来遮缝。画面里已有的肤色、甲缘和反光优先保留。去绿前确认视频中真正的绿色物件。
6. **骨架与动态**　keys 指向独立图集，timeline 按帧选择 key，可通过 control(f,key,views) 写目标 points、hand 与 hold。未覆盖点使用姿势源绑定。每一槽绕两个安装点从源坐标变到目标，三点软片用仿射。32 次子采样检查插值，整数时刻按源曝光显示。硬切遮挡只有在原片也确实跳切时才用 hold。骨架与图集可独立编辑。使用 player 的 draw 选项 hidden 或 replace 检查分件替换，不将整人图当作槽位。
7. **核验**　label(f) 为所有时刻（含终点）给出 body、head、regions、solid、open、feet、floor、markers、neck、hand；可加 occluded、materials、collar。未独立标记设 independentLabels=false。show、detail 规定对照图帧号、标签及原片局部 [x,y,宽,高]。点位、露颈与裁切的解释见[判据](measurement.md)。只在授权动作上迭代，改配方后用新批次重建并回写反例。

## 可编辑的关节层级

配方可加 `config.parent`，按父在前、子在后的顺序列全体安装点和辅助点，一个根指向 null。构建时拒绝多根、重复路径和缺点。每个制作姿势的 `views[键].points` 记录分件的绑定坐标，播放使用 `timeline[帧].local`。根记录全局位置，子节点记录相对父点的位移。可直接调局部矢量，或用 `timeline[帧].angles` 为命名关节加相对旋转（度，画面 y 向下）。`pose(时刻,{grip:-8})` 仅临时旋转该点以下的分支。时间线可加绝对坐标 points 覆盖，使用时须自行维护子链。无 parent 的旧配方继续读取绑定点和覆盖值。

实例可查[持刀待机](idle.md)。每帧单独一组贴图会提高体积，须如实记录。不要把图集页数当成骨数，也不要用连续采样的拟合帧作为稀疏补间验证。配置 `editProbe` 时指定根、末端、增量角度、应随动的后代点列表；工具以实际出图检查同一时刻隐藏装备后身体不变、修改前后有效运动和接缝。换另一套衣甲还要单测新贴图和被遮部分。
