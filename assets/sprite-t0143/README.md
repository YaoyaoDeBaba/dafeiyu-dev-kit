# 内置流水线参数与诊断

用 `sprite_t0143_guide` 读操作步骤。这里给出 `topic:"params"` 的配置约定。

## T0221 · 抠图难帧复核（0.1.9）

日常默认保持自然边、自动地影、启用角标检测。四个新选项默认全部关闭。先对少量疑难帧运行 `sprite_t0143_run({"task":"analyze","source":"D:/art/check.json"})`。在任务文件中填写 `refine`，不要把它作为宿主工具顶层参数。示例适合 960 × 960 画布，区域和取色应按当前原片调整。

```json
{
  "input":"clip.mp4","mode":"once",
  "refine":{
    "diff":[28,39,79],
    "silver":[{"box":[124,50,560,430]}],
    "material":[{"box":[610,319,173,145],"color":[55,88,91],"tolerance":92}],
    "sole":[{"box":[330,790,220,125],"from":28,"to":39,"endBox":[376,795,220,125]}]
  }
}
```

| 可选字段 | 处理及限制 |
|---|---|
| silver | 以局部干净幕色和底板估计亮银混色覆盖度，只在框内尝试恢复，不生成画外信息。 |
| material | 按原片材质 RGB 取样，建议先用小框。color 必填，三通道整数 0–255。tolerance 为 RGB 欧氏距离上限，1–128，默认 62。真实绿色与绿幕相似时可能无法分离。 |
| sole | 保留自动地影，仅恢复原初抠中已有、深色、上方有实体支撑的靴底。没有可靠地线或 ground=off 时跳过。运动可按区间移动保护框，不会自动识别脚骨。 |
| diff | 在裁段内指定 1–24 个不重复输入帧号 I，总计不超过 6400 万像素。可单独使用，观察初抠、清理与保护结果，不锁帧或改变选帧。 |

三类保护区均为数组，每类 1–128 项。box 是原尺寸整数 [左,上,宽,高]。可填 from、to 指定含两端的输入帧区间，未指定时作用于裁段全程。可填 endBox 线性移动，须 from < to。strength 为恢复强度，范围 (0,1]，默认 1。保护只增加局部覆盖度，重叠区取恢复后的较大值。注意框内其他近色材质也可能被选中。

**先看难帧，再批量制作。** 打开返回的 audit.page（批次内 matte/index.html）。核查黑白底、发丝、青绸、鞋底、地影和 50/100 px。小图按整幅画面高度缩放。差图 PNG 的 R 是初抠到清理的 α 损失，G 是增加，B 是保护恢复量，单位 0–255。页面为易读放大差值 3 倍。audit.json 里的低点只计初抠 α≥50 后跌破 50 的像素，初抠已漏掉的区域需对照原片。原始 leak=0 不能判定无缺损。

调参时可给 refine.reuse 填上次已封存分析的 out 目录，仅限同一 T0143 数据根下的 analyze，配合 diff 只列需要重看的帧。校验源片、裁段、底板、基础设置、版本和缓存指纹。命中的帧复用初抠与清理 PNG，缺失的帧重新抠图。仍需解码和准备底板。正式 run 前删掉 reuse，补站姿标定，全片独立重算。clean.json 新增的 refine 记录原清理后能量、恢复像素数和恢复能量。复查图集、共片、运动时序和接缝，执行 deep 与 repeat。画外补接、武器取舍、握点、回环与美术放行保留在角色工序。

## 单条任务 JSON

```json
{
  "name": "Hero_Attack",
  "input": "slash.mp4",
  "mode": "attack",
  "start": 0,
  "end": 4,
  "height": 322,
  "cellHeight": 385,
  "reference": {"meta":"Idle_6x4.meta.json","index":0}
}
```

`sprite_t0143_run` 的 source 指向这个 JSON 的绝对路径。文件里的相对路径以 JSON 所在目录为基准。直接传视频时，source 是视频绝对路径，reference 为参考元数据绝对路径，默认使用第 0 格。单条工具层的 mode、height、cellHeight、count、end 可覆盖配置。指定 JSON 后只从文件读取 reference 与 landmarks。

|文件字段|用法|
|---|---|
|input / name|本地固定画幅绿幕视频。name 默认为视频文件名去后缀，适用中文、英文、数字、短横线、下划线，首字需为字母或数字。|
|sourceSHA256|可选的 64 位十六进制指纹，复跑时自动校验。|
|mode|attack 为慢动作攻击，once 为单次片段，loop 测量一个完整周期。|
|start / end|相对首帧显示时间戳的秒数，包含起点，不含终点。默认全片。|
|count / fps|不填 count 自动选，显式要求正的六倍数且不超过有效帧数。只支持 24 fps。|
|events|必须保留的原片整数帧号，数组，零起点。只填已确认的动作事件，区间或预算不足会报错。|
|reference|可以是元数据路径或包含 meta、index、png、top 的对象。支持同名 PNG 配 .meta.json，或含 parts 的编辑器元数据。index 从 0 计。|
|landmarks|与 reference 二选一。如 `{"frame":0,"x":596,"top":72,"sole":773}`，X 取人中，Y 均自原片上边向下量。可选 heightPx 表示真实标准站高。请按实际素材标定。成功后 profile/pose.meta.json 可用作下一次参考。|
|height / heightFrom|目标净高 24 至 2048 px。默认取标定参考值。auto 交叉验证，features 直接按参考特征间距缩放。避免放大源像素。|
|cellHeight / padding|可选固定格高，适合显示依赖格高的工程。留白 4 至 64 px，默认 5。容纳不下会返回 CELL_HEIGHT。|
|edge / watermark|默认 natural 自然过渡，hard 可硬化实体轮廓。默认检测稳定角标，false 关闭。|
|ground|auto 估算接地，off 关闭地面清理，也可指定原片地面 Y 值。|

## 批量任务 JSON

```json
{
  "defaults": {"mode":"attack","height":322,"reference":"Idle_6x4.meta.json"},
  "jobs": [
    {"name":"Hero_Slash","input":"slash.mp4"},
    {"name":"Hero_Run","input":"run.mp4","mode":"loop","reference":{"meta":"Walk_6x3.meta.json","index":2}}
  ]
}
```

批量调用时仅传 source 和 task。每条覆盖 defaults 的同名字段，嵌套对象整体覆盖。配置错误或重名会在制作前拒绝。执行期间单项失败不丢失同批其他结果。工具最多显示前 8 项，详见返回的 batch.json，检查 passed、total 和各条 out。verify 逐项接收子目录。

## 动作连续性、帧数与定位（T-0186）

- **定动作再选帧**：先正常速度通看并按每次攻击标出蓄力、抬手/换手、发力、命中、随动、回刀/收势；保护独立攻击和方向转折，余格给变化最大的弧段。只把已确认的必要时点写入 `events`，导航点用工作台的 `hits`。优先删首尾长静止、同相近重复和只有细小特效差异的姿态；蓄力、命中停顿和换向可有意停留并注明理由。禁止复制、倒放、补空帧或用相似帧堆数量。
- **触边先查原片**：真实触边的原片帧禁用；近边疑似帧放大复核，未排除风险不选。先查原片，再查透明底和成品格框，区分原片触边与成品二次裁切。缺口两侧各回看 2–3 格，对照脚底、胸肩朝向、腕部、刀尖、拖尾和运动方向，优先找同方向同阶段的跨段接点；缺必要过渡就报告受限区间。
- **F / PTS / I / G**：原片帧 F、原始显示时间 PTS、工具输入帧 I 和成品格 G 均从 0 起。裁段、去坏帧、转底或重排后保留每个 I 对应的 F 与 PTS；无法证明映射时只显示 I 并标“原片帧未知”。工作台配置可在动作项提供 `originalByInput`（按 I 查 F 的数组/对象）或按 G 排列的 `originalFrames`，不提供时按未知处理。
- **每个动作有效格数 N**：N 为正整数且 N % 6 = 0，至少 6；T0143 新输出固定 6 列整行填满。`N === cols × rows === meta.frameCount === summary.count === plan.selected.count === map.length`，并与图集实物、逐格像素哈希、核验记录一致；任一不合法或来源不一致即拒绝出页。24 fps 下每 6 格为 0.25 s，待机/移动/循环施法参考 24，攻击参考 48，偏离预算需 `reason`。循环返回格不导出。旧分片按 `row0/col0` 还原整张再数，不逐片强制六倍数。
- **回看提示**：原片 PTS 差 ≥ 5/24 秒只用于列出时间断点；连续两步变化都不小于本段中位数、隔格变化 ≤ 两步较小值的 60% 时提示回摆窗口。两者只做复看点定位，不自动选帧或放行。`deep` 核像素、`repeat` 核复现，连贯性须看正常速度与慢放；`TIMING_DRIFT`、`POSE_LOSS`、`FAST_PLAYBACK` 保留。若预筛改写时间轴，工具的时序指标只代表中间片。

## 文件与错误

- 数据目录为 `DSH_HOME/storages/dsh-dev-kit-dafeiyu/sprite-t0143`，默认 DSH_HOME 为用户目录下的 .dsh。每次写入新目录，失败现场保留。工具不写插件和原片目录。不把路径传到外部服务。
- `source.json` 含 PTS。`job.json` 和 `environment.json` 记录配置与依赖。`scene.json`、`clean.json`、`layout.json` 记录背景、清理和裁剪。`native` 为原尺寸抠图，`frames` 为成品格，`sheet` 为导入文件。`manifest.json` 核对内容变化，未作签名。
- `SOURCE_CHANGED` 表示素材和锁定的散列不同。`VARIABLE_STANCE`、`REFERENCE_AXIS_OFFSET` 或 `FACE_WITHOUT_LIP` 需看标定图。`REGION_REVIEW` 查看分离像素的距离、能量和处置原因。不支持隐式旋转。大素材全片解码上限 1500 MiB RGBA、1600 帧，循环分析上限 720 帧。单格最大 2048，整张各边不超过 16384 且总量不超过 1.16 亿像素。
- 本机工作进程要求 Node ≥22.14，原插件宿主仍可用 Node 20。在宿主环境设置 `DSH_SPRITE_NODE` 可指定 Node 可执行文件绝对路径。FFmpeg 与 ffprobe 需在 PATH 上，或将二者的共同目录设为 `DSH_SPRITE_FFMPEG_DIR`。sharp 0.34.5 使用平台原生模块，移机时由包管理器装当前平台的可选依赖，不能跨系统拷贝 node_modules。
- 不需要 Playwright、Edge、原项目目录或模型服务。一次任务限时约 15 分钟，长批次按动作拆开。遇到环境报错先运行 doctor。本工具的 verify 为像素、数据与文件验证，实际角色编辑器导入另行验收。

## 本地命令行

以包内 `assets/sprite-t0143` 为当前目录，执行 `node cli.mjs --help`。例如 `node cli.mjs run --job D:/art/job.json --out check-01` 和 `node cli.mjs verify --run check-01 --deep`。命令行的 out 和 run 从上述数据根目录解析，不能越界或覆盖。输出目录需要唯一。默认错误退出码为 2。
## 攻击意图复核

在意图任务中可选 `"scanEdges":true`。常规复核只解码缩略图和运动信息。打开查边后会按默认抠图配置检查全片并输出同源 `thumbs.json` 供图集工作台使用，耗时与内存会提高。点击触边区间可检查缺口前后。红色短线表示边缘有前景，可能是实体、特效或残留。仅点击候选不会改任务。

剪去多余动作选“排除区间”（`exclude`），需要同时扣掉整段时间。遇到一张坏图且仍要保留时间，选“禁用画面”（`avoid`）。后者在剪后时间轴测量姿势损失和间隔，不分配成品格。两者均使用原始输入 I，互斥且不能覆盖锁定。禁用不能包含剪后首尾，也不能代替补图。禁用后检查 `POSE_LOSS`、`TIMING_DRIFT`、接缝和第四击等关键画面。无法保留必要姿势时请回到美术环节。

从插件根运行 `node assets/sprite-t0143/cli.mjs intent --job intent.json --out review-001`，或使用 `sprite_t0143_run` 的 `task=intent`。任务中的路径相对于 JSON。结果写到当前 DSH_HOME 下新的 T0143 目录，包含离线 index.html、intent.json 与原始 plan.json。这里没有自动通过状态。

```json
{"input":"attack.mp4","expectedHits":4,"count":48,"minGap":0.18}
```

1. 可用 `take` 指向 T0147 的 take.json，按编辑后的节奏分配命中候选。也可以用 `profile` 指向已确认样片导出的 profile.json，比较连续运动特征的先后顺序，标出多出或漏掉的区间。三种来源至少一种，有多种时次数必须一致。相同画面中的多段伤害按一个命中时刻计。不要用待验视频自己导出的记录当独立真值。
2. 输入为完整单镜头攻击片。默认用画面、暖色区和 PTS，暖色特效、头发和镜头运动都可能误报。可选 `tracking` 为数组或 JSON 文件，元素如 `{"i":12,"grip":[310,430],"tip":[570,190],"confidence":0.9,"support":"A","foot":[302,719]}`。连续两帧置信度都达到 0.65 才结合轨迹，支撑脚相同才补偿平移。程序不会凭空推算骨点。minGap 为运动峰最小间隔秒数，快速连招可调小。未提供 `originalByInput` 数组时不推断原片 F。
3. 在页面里点复核窗口、慢放或用左右键选 I，区分“保留此帧”和“标记命中”。整段检查后可导出选帧任务。标齐预期命中且没有排除片段才可导出样片记录。未通过对齐可信度或无法定位缺失攻击时需全片复看。覆盖帧数仅供估算候选量。
4. 导出的 attack-job.json 包含源文件哈希、锁定 events 和明确排除的 exclude 输入序号。可以直接交给 analyze。正式 run 另需标定 reference 或 landmarks。只允许锁定 SHA256 的 attack 使用排除，不能同时锁定和排除同一帧。优化器扣掉排除时长，保存 editedPts，原始 pts 和 I 保持可追溯。若中间被删，仍需核对接缝。六列、整行、原图像素校验与复跑要求不变。

在没有样片时，也会在同一片内查找相邻、等长、运动特征近似的片段。先比较连续变化，再抽查对应画面。静止区不作为连击重复。点击“似重复”可同步比较前一段和当前段，当前段可能是特意设计的第二次挥击。视觉相近但速度不同、隔开出现的多余动作可能漏掉。离线样片对齐采用带跳过代价的单调匹配。重复连段可能有多种等价切法，额外峰值也可能是必要蓄力。诊断不能替代动画师对动作目的和美术质量的确认。命中候选不写入游戏伤害表。

排除后可点击接缝，逐帧检查切点两边。勾选“播放和步进跳过已排除帧”后，播放与左右键会越过被排除片段，拖动仍可访问全部原图。页面导出的 review 分开保存 hits 和保留标记，events 包含两者。命中数和预期不一致时保留 HIT_COUNT_REVIEW 警告。若提供 originalByInput，每个值应为可证实的原片 F 或 null，数组需与完整输入等长。经复核任务生成的 trace.json 记录输出格 g、输入 i、原片 f、输入时间 pts、扣除排除段后的 editedPts、输出时间 outputSeconds 及 hit / keep / sampled。无原片表时 f 为 null。原来的 map.json 和 map.csv 继续以 source 指输入序号。
