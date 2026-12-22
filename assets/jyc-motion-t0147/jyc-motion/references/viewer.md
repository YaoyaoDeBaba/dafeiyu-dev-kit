# 骨骼动画验收台 · 1.2

适用于本工具产出的 `jyc/2`。完整案例是工作包中的 [待机检查页面](#待机实例)。新动作直接复用同一套控件、背景、播放引擎和测量接口。只有动作的配方、分件与动画数据需要制作。

## 新动作

在配方 `config` 中设置角色名 character、标题 title、副标题 subtitle、start、frames、fps、原片尺寸与 bounds。show、detail 的首列都是从 0 开始的**本地帧号**，界面统一加 start 显示原片帧号。不要把仅用于回接评分的第 frames 帧放入播放列表。

```js
// 假设原片 1280×720，F7 起播 52 帧
show: [[0, '起势 · 左手持刀'], [6, '闭眼 · 发尾回摆'], [24, '抬肩'], [41, '呼吸回落']],
detail: [[0, '下颌、前领和肩甲', [551,202,200,160]], [24, '左腕、虎口和刀镡', [721,370,132,130]]]
```

- show 描述希望用户优先查看的帧。没有填写时，从 events 或实际制作键中等距选至多四项。全量制作键另从 model.keys 读取，不受 show 数量限制。事件帧、展示帧和制作姿势可以不相同。
- detail 的框按原片绝对坐标填 `[左,上,宽,高]`，必须完全位于显示裁框 bounds 内。bounds 用 `[左,上,右,下]`。正常交付应提供有代表性的局部标注。仅有老页面且没有局部元数据时，独立重出会隐藏局部标签，不能凭空推断画面部位。
- 回接由帧数推导。常规循环依次显示倒数第二帧、末帧、首帧、第二帧。短到二、三帧时去掉重复项。端点原片仍由独立测量报告评估。
- `build` 或 `export` 在该批次的 output 下生成 index.html 与 viewer.json。静态定姿、局部和接缝拼图与交互面板共用标注。执行 `optimize` 后，post/plain.html 和 post/shared.html 也走同一模板。无需手改三个 HTML。

## 已有动作只更新页面

在工作包根执行下列命令，三种来源任选一种。批次名与验收台标识均不可重用。生成阶段只需 Node 24。浏览器自检额外需要本机 Edge。

```powershell
$cli = 'jyc-motion/scripts/motion.cjs'
$tag = 'review-' + (Get-Date -Format yyyyMMddHHmmss)
# A. 任意已构建批次，示例为原工作站的待机
node $cli viewer idle idle05 $tag
# B. 或从未改写的正式交付中单独重出
# node $cli viewer --delivery idle v1 $tag
# C. 或只从随包离线案例重出。移动到新工作站后直接用这一条
# node $cli viewer --file examples/viewer/idle/index.html $tag
if ($LASTEXITCODE -ne 0) { throw 'viewer' }
node $cli viewer-check $tag
if ($LASTEXITCODE -ne 0) { throw 'viewer-check' }
```

输出为 `work/viewers/<标识>/index.html` 和 viewer.json。A、B 如带已验证的 post 目录，还会生成 plain.html、shared.html。C 仅生成输入对应的一个版本，可直接双击。命令只读现有 HTML 里命名为 bundle 的 JSON、已有标注和校验清单，不执行旧页面里的脚本。命令不重新切图、不读 MP4、不重编码。若改动了骨架或图集本身，请按[正式生产步骤](production.md)在新批次构建，再测量。不能用重出页面代替制作与验收。

旧 A2 页面里的局部标注从同目录 proof/labels.json 的 cfg 读取。单拿旧 HTML 会缺少这些信息，建议使用完整交付目录。新页面把标注封装在 desk 中。跑步和攻击历史样板的格式早于 jyc/2，继续通过各自的原始重建脚本复核。验收台拒绝混用这些格式。

## 待机实例

随包打开 `examples/viewer/idle/index.html`，可断网使用。无需安装、手动选图、跨域读取或搭建静态服务。

| 操作 | 效果 |
|---|---|
| 关键帧 / K | 回到全段循环，点事件卡暂停在相应画面。F13 可看闭眼 |
| 制作帧下拉 / [ 和 ] | 跳到实际制作姿势，跳过仅复用的曝光 |
| 局部放大 / D | 自动打开原片对照。选 F31 核握柄，逐帧时两侧固定在同一个原片坐标框 |
| 循环接缝 / S | 先停在 F58，下一帧是 F7。点播放按 ¼ 速循环 F57、F58、F7、F8。F8 返回 F57 是复看窗口重播 |
| Esc / 关键帧 | 恢复全段和原速度。自动打开的对照随退出复位，手动打开的保留 |
| C / B / T | 同帧原片、骨架、透明棋盘底，可叠加 |
| 空格 / ← / → | 播放暂停、上帧、下帧。选中按钮或下拉时按控件原生键盘行为操作 |

在局部模式中，框跟随所选部位的标注位置固定，不自动追踪。长距离移动的部位应在关键时刻标注多个窗口。屏幕显示使用 CSS 视图变换，图集和测量画布的像素不变。移动端窄屏采用上下对照，横屏和桌面采用左右对照。

## 复核和维护

`viewer-check` 只写当前标识的 proof、logs。读 proof/interaction.json，看 checks、layouts、seamObserved、differences、network 与 errors。它会检查每个页面的每个播放帧和接回首帧，执行局部裁框与原片同步、快速连点、接缝播放、逐键、透明和骨架检查。首个版本另有九种视口与状态截图。没有局部标注时跳过两张局部图。若来源有 post/play.json，使用先前的透明渲染 SHA-256 逐帧比对。单文件复建只能证明当前回环和交互，不能自称已对照独立基准。网络断开使用 Edge 视口模拟，真机另验。

- `scripts/viewer.cjs` 统一封装、校验输入、生成页面和调度复核。所有新动作入口均调用它。
- `assets/viewer.html` 是页面模板，`assets/controls.js` 是交互逻辑，`assets/player.js` 是分件播放器，`assets/paper.js` 提供背景。WebP 解码复用 run-decode.js 和 restore.js。
- `scripts/viewer-test.mjs` 负责离线交互及逐帧回归。工具自检 `doctor` 还用独立的 6 帧、3 个制作键的合成样例，检查普通、直接 WebP、共享 WebP 三个生产页面与单独重出的页面散列相同。
- 模板更新后运行 `doctor` 并复测至少一份实际交付。保留原成品与上一工具快照。从新目录打开旧版即可回退。页面通过只说明验收工具有效，美术遗留沿用各动作原报告。
