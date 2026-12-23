# 姜月初-龙铠｜从完整姿势图制作持剑攻击

适用底稿为 T-0137-E 攻击及其 82 个 rig 文件，入口为 jyc-motion A3 的 `skin` 子命令。静态设计展示方天画戟，攻击保留原剑。播放器为离线 Canvas 2D，成品包含可编辑部件、动作表、旧攻击和验收台。复现不需要原片、不抓视频帧，也不需要重新出图。旧攻击的预渲染透明图仅作默认装对照。

## 先看回放

打开导出目录的 `index.html`。桌面可直接用 Edge 打开。C 显示同帧两装，V 切换默认与龙铠，B 看骨骼，T 切透明，G 检查符文和角光，L 切换原焰迹与 R6 刀光。空格播放或暂停，左右方向键逐帧。先看 1× 的力量与停顿，再用 ¼×、局部和接缝。手机预览优先用 compare.mp4。HTML 内嵌图集，离线即可打开。移动端能否打开本地大文件取决于系统和浏览器。

## 怎样从参考图做到四秒

1. 用满意的原画锁人物。用三视图核背部、角、毛领和裙甲，单独列展示武器。先关刀光看旧骨架的 F00、F14、F24、F58。用这些动作给出整个人的姿势，统一脸的五官轮廓、头身、发色、角的形状、甲片层数和受力脚。画闭合拳和短握柄，留出长剑空间。旧身体的局部旋转不能直接装配新轮廓。
2. 从 F14 到 F26 先做一刀。至少保留举剑、转侧身和压剑三套轮廓。盯住 F19–23 的肩、下颌、前手和脚。先把整图和拆件回放放在同一画框，再单独转前臂、关掉肩甲、复位。若换面跳脸，补转身姿势或调整过渡时刻。若仅露出底色，调整分界、内衬和叠压。不要用整人位图遮盖缺口。
3. 全套用 19 张透明整人图，编号为 00、06、09、10、13、14、20、24、34、36、44、45、46、56、58、68、70、78、81。编号代表拆件用的姿势，实际出现时刻由动作表控制。每套保留 18–21 个可见件，共 387 件。同一时刻只取一个角度的一套部件。旧动作的 65 骨、70 制作姿势和 96 帧时序继续驱动原装、剑和事件。新身体沿新图定骨，局部绕肩、肘、腕、颈、腰和脚踝变化，裙甲、后发和披风分层。跨视角直接换套，同视角按父子线性插值转角与根位置。部分被躯干完全遮住的远臂无可见槽。
4. 原握柄周围常混有旧脸、手和甲。对着独立剑层做局部裁切，保留原始纹理和火焰。新握点随握拳骨走，原握点到柄尾、护手、剑尖的向量保持。刀光连同剑一起平移，触发、尺寸和透明度沿用旧事件。F58、59 的短透视剑用原装 F64 的清晰剑件，F69 用 F70，分段对齐握点、护手和尖端。继续播放当时的刀光。F78–81 接剑时，另一只手在剑前。不要发现旧手残影就放大拳或平移全身。
5. 逐帧先看 F08–12、18–27、33–37、43–48、55–60、65–73、77–84、94–95→00–01。关剑、关流光后换深浅底，看披风金线、发梢、护臂和裙甲内缘。F10 和 F82 换手，F24、46、58、70 命中。F96 仅检查循环，输出视频不重复这个时刻。旧衣和新衣的轮廓有意不同。龙铠没有逐帧视频真值，整人美术与连续性仍须人看。

## 独立复现

使用解出的全新 A3 增量工作副本。Windows、Node.js 24 以上、Edge、FFmpeg、ffprobe、Python 3 与 A3 的 Pillow 和 NumPy。Python 环境有 PyYAML 和 skill-creator 时，doctor 也调用 quick_validate。命令从包含 `jyc-motion`、`examples` 和 `projects` 的副本根运行。已有批次、目录或报告会拒绝覆盖。下列名称可同步换成新名字。每步须成功再走下一步。

```powershell
$env:JYC_PROJECT = (Get-Location).Path
Remove-Item Env:JYC_ATTACK, Env:JYC_REFERENCE -ErrorAction SilentlyContinue
$c = 'jyc-motion/scripts/motion.cjs'
node $c check
node $c doctor clean1
node $c skin help
node $c skin build orig default
node $c skin capture orig base
node projects/poses/motion.cjs
node $c skin cut cut1 poses
node $c skin keys take1 cut1 poses
node $c skin reel take1 main
node $c skin audit take1 orig
node $c skin keytest take1
node $c skin capture take1 desk
node $c skin media take1 projects/poses/boards
node $c skin optimize take1
node $c skin reel take1 plain
node $c skin reel take1 shared
node $c skin capture take1 desk-plain
node $c skin capture take1 desk-shared
node $c skin verify take1
node $c skin export take1 local1
node $c skin check local1
```

默认从 `examples/attack/original/rig` 读原件，从 `examples/attack/frames/work/matte` 读独立默认装真值。也可以用 JYC_ATTACK 指到含 rig 子目录的同版攻击目录，JYC_REFERENCE 指到 F00.png 到 F96.png 的参考目录。校验会拒绝不同基线。每个项目的 `work/keycuts/批次` 保存拆件蒙版、图集和目录，`work/wardrobe/批次` 保存可编辑源包、调试验收台、全套量测和两个压缩版。导出在 `work/skin-exports/local1`。导出只写新目录，未执行安装或发布。

## 改一只手或补一块甲

先在验收台控制台试转 F24 的前臂，不写盘。

```js
motion.play(false)
await motion.seek(24)
motion.engine.cloth.tuning.turn.armA = 12
await motion.seek(24)
delete motion.engine.cloth.tuning.turn.armA
motion.engine.cloth.tuning.hidden.plateA = true
await motion.seek(24)
delete motion.engine.cloth.tuning.hidden.plateA
await motion.seek(24)
```

持久修改在副本做。下面命令以首次复现生成的 cut1 为可选缓存，文件散列或切割器版本变化时重切。重新出片沿用以上 take1 后续步骤，改为 take2。

```powershell
node $c skin fork edit1 poses
# 修改 projects/edit1/motion.cjs 或 maps/k24.json 后再运行
node projects/edit1/motion.cjs --write-score
node $c skin cut cut2 edit1 cut1
node $c skin keys take2 cut2 edit1
node $c skin reel take2 quick
```

- `paint/kNN.png` 存原始姿势透明图。`maps/kNN.json` 与图同尺寸。所有二维点以左上为原点，右为正 X，下为正 Y。pins 为图内定位点。A 为角色右侧肢体，B 为左侧。按腕口、掌心、膝、踝、靴底实际轮廓标点，勿按发光晕外沿。路径用 Canvas Path2D 语法。paths 按文件中的顺序覆盖，最后一条取得公共区域。order 从后到前排列。未命中路径的像素归 base。
- `pad` 限制向更靠前的层下延展的像素数，`skip` 禁止向指定槽延展，`keepAir` 保留空区。`underlay` 的六个数表示左、上、右、下、取样横向偏移和纵向偏移。`covers` 用曲线底片、阴影渐变和可选同件纹理补遮挡。只在原图有遮盖且后件需要露底的位置起效。补下摆时检查露出区域有没有旧皮肤、锯齿或错位金边。bone.liner 选择跟随披风或裙甲。glow 和 runes 在各自部件坐标里标定。
- `motion.cjs` 的 put 参数依次为时刻、姿势、根偏移、局部转角对象、双脚目标和可选修正。角度单位为度，脚在 1240 × 952 舞台上。髋到膝、膝到踝沿腿轴适配鞋底目标，甲片保持直线。脚位高度分别为 870 和 861，迈步时保持一只脚支撑，另一只脚再移动。knee 是膝位微调，steelBehind 指定剑被哪个部件压住。review 同时描述 7 个展示时刻和 10 个局部框。生成文件 `performance.json` 供 keys 读取。原配方重跑只检查一致性。若改动副本的生成器，显式加 --write-score 写回副本的动作表。
- `masks.json` 以旧制作姿势号为键。mask 是护手半宽、剑周半宽和限制距离，exclude 按相对握点的圆形区域去除旧图残片。bladeFrom 仅引用同侧持剑的旧姿势，bladeThickness 控制短透视下剑的横向厚度。改角度前先在 sourceSword 与 sword 两目录比对剑层。
- HTML 已内嵌回放数据。改导出目录的 JSON 不会同步改变 HTML。应改配方、按新批次重建。导出内 rig/skin.json 的 view.sha256 代表源 PNG，压缩页实际散列看 manifest.json。shared 中有差量页，需要使用附带的还原器或成品页面。

## 怎么判断是否过关

`skin reel` 的 look 抽看 44 个时刻，quick 看 97 张透明回放。main 另存原装、带背景、独立身体、独立剑、旧剑对照、骨架和数值。main 保留完整证据，预留约 2 GB 工作空间。多次重做请用新批次。优化可用 `skin optimize take2 take1` 复用逐页与模型散列均相同的结果。完整复验时不传缓存。

`skin audit` 检查原件、原装回放、握点向量、刀光事件、逐件变换、连续接地、边界与 F95→F00。报告里的 alpha100IoU 比的是对齐握点的旧剑独立层和清理过旧脸、旧手的剑层。低值先看图，不能当成新身体的相似度。角度插值和几何过关仍可能看到硬切。口径内的动作限定了换手、命中、帧数、舞台、支撑高度和九张刀光，迁移其他动作要重做适配与标注。

`skin keytest` 对样例做 16 个故障注入，包括错手、缺肩、非法页、折叠腿和越界路径。样例槽名或关键姿势编号更动时需同步更新用例。`skin verify` 核对源图、配方、旧件、验收台、图集还原、三版播放、媒体与散列。`skin check` 验证导出目录。在不同浏览器或图形后端上 PNG 编码字节可能变化，保留失败样本，先在相同环境重放定位。以同版本、同解码路径复验。真机性能和游戏接入另验。