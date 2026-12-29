# 动作表、整图换装与已有拆件重绑

本分支用于低成本兜底和预演。日常生产默认使用原视频采帧、抠图、补图和骨骼流程。普通动作见 `production.md`，龙铠采帧见 `film.md`。已有动作可复用节奏和握持标记，穿插、变面和发丝遮挡仍需要美术复核。

在插件内使用 `jyc_motion_run`，传 `command=take` 与 `args=["任务 JSON 绝对路径","新批次名"]`。命令行从资产根执行 `node jyc-motion/scripts/motion.cjs take job.json trial01`。输出到 JYC_PROJECT 下的 work/takes/trial01，已有批次不会覆盖。所有素材先确认授权，保留原件。

## 先看第一刀

下例的 job.json 放在资产根。所有 JSON 中的相对文件路径都相对于声明它的文件。帧号沿用原动作，范围含两端。新批次名只用英文字母、数字、下划线或短横线。

```json
{"name":"第一刀","rig":"examples/attack/original/rig/jyc-attack.json","range":[14,26],"budget":6}
```

- rig 可读 production/views/display、jyc/2、jyc-motion/B2。B2 导出代表姿势和接地，不烘焙原播放器的亚帧曲线。jyc/2 的普通 events 只锁时刻，不能当伤害。未记录的脚底接触保持未知。
- budget 是建议显示几种姿势，保留原始时长。首帧、命中、换手两侧、接地变化、显式 cues 和 locks 都受保护。预算不足会报错。想明确指定用哪些帧，可改用有序 keys 数组。先检查节奏，再查肩肘、脚、发梢、剑尖和跨面。时间表允许停留，不必用重复图片补数量。
- 选择 `previewRig:true` 可同时看 B2 或 jyc/2 的原生图集。可选 focus 如 [14,26] 提供选段按钮，起点和终点后一帧都必须在分格边界。选段播放不改变动作表导出的范围。需要物理裁切请用 range。
- 手工动作可用 design 代替 rig，例如 `{"design":{"fps":24,"size":[800,800],"poses":[{"label":"后压","ticks":6,"hand":"A","points":{"belt":[390,475],"grip":[310,300],"tip":[340,85]}},{"label":"出剑","ticks":3,"hand":"A","hits":[1],"points":{"belt":[430,475],"grip":[490,400],"tip":[730,450]}}]}}`。坐标以画布左上为原点向下，至少要有 belt。建议补全 neck、chin、eye、肩肘腕、髋膝踝、soleA/B 等关节。手的 A/B 沿用源通道，不自动推断左右。

## 把换装与动作分开

先用旧验收台导出 take.json，或直接复用批次里的同名文件。新 job 只要 `{"take":"take.json","skins":["dragon.json"]}`。下例展示两张图的绑定，实际用图要覆盖全部握持通道。图像和 map 必须放在服装 JSON 同目录或其子目录中。

```json
{
  "name":"试装",
  "poses":{
    "raise":{"at":14,"file":"paint/raise.png","align":"feet","scale":0.61,
      "pins":{"soleA":[461,1160],"soleB":[1066,1149],"gripA":[478,356]}},
    "hit":{"at":24,"file":"paint/hit.png","align":"feet","map":"maps/hit.json","scale":0.62}
  },
  "use":{"22":"hit"},
  "slots":[{"from":"grip","to":"tip","file":"sword.png","pin":[110,100],"end":[530,100],"radius":20}]
}
```

- at 是这张图对应的源姿势 F。每个参考只绑定一次。其余时刻按身体相对腰部的位置、握持通道、脚底与剑尖距离匹配，changeCost 控制换图代价，默认 0.0012。匹配得到候选，不自动通过。
- 同张透明 PNG 可以含多格，给每个姿势填同一 file，另设 rect 为 [左,上,宽,高]，均用原图整数像素。格内 pins 从该格左上开始量。比如 1330 × 1182 四格图的右下格用 [665,591,665,591]。只打包一份图。若使用 cutRig 仍需单幅原画。
- align 可选 canvas（按原画布）、feet（两脚中点）、belt（腰部）。可设 offset 数组调整平移。pins 以该立绘像素为单位，也可引用含 pins 的 map。需要独立剑时设 gripA 或 gripB。slots 可挂道具，from 为枢轴，to 和 end 为可选朝向点。behind 控制前后，radius 保留拳心，minimumWidth 限制短透视的厚度。衣服轮廓遮住手或武器时仍需局部调整。
- 在验收台用“整图”检查和改选，保存 pose-fixes.json。新任务加 `"corrections":["pose-fixes.json"]`，会检查底稿和服装配置哈希，再重算拆件。文件内容与角色一致性仍需复核。合适的姿势图不存在时补画，不要将时间调节当成补图。
- 如已有 T0153 同源拆件，在服装 JSON 设置 cutRig 指向匹配的 rig/skin.json。需使用 feet 标定、完整关节点、非预测图集、原画哈希和相同 pins。程序只读视角、切件与标记，根据默认装相对关节变化重新拟合手臂、身体和站姿。建立新服装仍需绘图、标点和必要拆件。此适配器不支持任意 Spine 或 OpenBone 文件。
- 需要对照原有持剑四连斩时，在任务中设 referenceRig 为 T0153 完整交付的 rig 目录。校核关节、帧号、命中和换手后才显示原生双装。在服装 JSON 设 borrowSword 可借用参考工程的剑和刀光。通用 pack 不携带原生参考播放器，另配 slots 并设 fallback 为 true 可以在独立播放时显示替代剑。请先对比同武器，改双手戟涉及握法和攻击范围。
- 输出 take.json、bindings.json、briefs.json、guides、outfit.example.json、离线 index.html。导出姿势卡把当前位置所在格及下一格排在同一张图。按原画、导引、第一张定稿图的顺序制作整人图，备好局部补图后再决定是否拆件。工具不调用外部模型。

## 少量补图和试装

先看 `repairs.json` 或展开“补图建议”。相对腰部的加权姿势误差超过画布高度的 5% 时，先查已有的同握持姿势。若仍缺图，将相邻、同接地、同握持的近似姿势分组，每组推荐一张底稿。每组不跨越新的命中，手动改选单列。可直接点击 F 查看底稿并成组下载。命令行清单同时给出 SVG 路径和补图说明。清单只估算姿势覆盖，不检查画出来的衣摆、武器遮挡或画风。取到新图后仍要标点并复查整段。

打开本批次的 index.html，展开“新装试绘与标点”。输入 1、2 或 4 个不同的 F 编号，导出底稿。单格、左右双格或 2 × 2 四格图按阅读顺序排列。读入相同格序的透明 PNG 后点每格腰带和握点。脚底 A、B 看原骨架的通道，按腰脚定高后仍可微调。碰到手部穿插和遮住的结构，需要修图或补一格。选择“装到右侧试播”检查全段，保存 outfit.json。原 PNG 与配置放在同一目录，若沿用挂件或原格图，把配置和新增 PNG 放在原批次的 pack.json 旁边，保留 images。用下一批的 skins 指向这份配置。

同一个姿势也可局部补表情。在 poses 的一个姿势里加 overlays 数组，每项是眼周或其他局部 PNG。grid 给出列、行，等分后必须是整数像素。frames 把源 F 映射到从 0 开始的格号，未列出的时刻保留底稿。regions 在每个局部格子中取 source，在姿势原图中贴至 target，两者均为 [左,上,宽,高]。feather 为每边渐隐比例。整图按整人定位，已有切件时紧跟 part 同步运动。只对该姿势实际出场的时刻生效。若希望停留模式也能看全表情，请给关键变化加 locks。

```json
{"file":"eyes.png","grid":[2,2],"part":"head","feather":0.1,"frames":{"3":1,"4":2,"5":3,"6":2,"7":1},"regions":[{"source":[0,195,305,202],"target":[747,307,107,70]}]}
```

任务可选加 `"comparisons":[{"name":"原片","file":"idle.mp4","firstFrame":7,"fps":24}]`。MP4 只进验收台的对照下拉框，按指定起点和固定帧率静音定位。默认起点为动作的第一个 F，默认 fps 取自动作。该功能不分析视频，也不提取姿势。需浏览器支持该编码，每片不超过 32 MiB。变帧率原片请另核 PTS。

## 动作连播

仍用 take 命令，改给一份清单。每项 job 指向单动作任务。第一项应可循环，其他项可设 loop 为 false，播完回到第一项。skin 选择从 0 开始的目标服装，默认选首套。对照侧用 previewRig 或 referenceRig 的原角色，也可设 baseline 为另一个服装下标。每项的 camera 是中心横坐标、接地线纵坐标、正常站立高度，单位为该动作的显示像素。先用全段检查不截断，再决定镜头。连播使用逐拍采样，按 C 只切换外观。新生成的连播页可单独断网打开，省去对照视频、未选服装和拆件动作不需要的整图。

```json
{"name":"动作连播","skinName":"龙铠","playlist":[{"job":"idle.json","label":"待机","camera":[651,702,675]},{"job":"attack.json","label":"攻击","camera":[635,860,680],"loop":false}]}
```

## 程序接入与复核

pack.json、images 和 take-player.js 为独立预览包。将 images 里的文件按键加载为已解码图片字典，调用 `createTakePlayer(pack, images)`。按 take.fps 累计逻辑拍，用 `sample(take.sheet,tick,dense).row` 取姿势，dense 控制格内逐拍或停留。用 `draw(ctx,skin,row,true,useParts)` 绘制，useParts 仅在 skin.parts 存在时可用。给剑尖与发梢预留边距。用 `events(take.sheet)` 获取事件时刻，游戏需按经过的拍区间触发，跨循环时分段，避免渲染掉帧漏判。

视频路线可将 take.json 送给 sprite_t0143_run 的 intent 任务。可变停留表独立于项目六列图集，不可用作 T0143 正式图集的验收证明。出包需按原流程另验，勿改历史资产或安装目录。
