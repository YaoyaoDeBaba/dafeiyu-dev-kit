# 内置流水线参数与诊断

用 `sprite_t0143_guide` 读操作步骤。这里给出 `topic:"params"` 的配置约定。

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
