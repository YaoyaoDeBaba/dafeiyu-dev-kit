# 运行与恢复

工作站入口为 `E:\2-3本地服\_镜像\骨骼动画-T0147\jyc-motion\scripts\motion.cjs`。正式安装留给插件负责人处理。目录包含中文，Windows PowerShell 中先设置 UTF-8。脚本按文件位置找项目，可在任意工作目录启动。需要 64 位 Node 24、FFmpeg/ffprobe（含 libx264、png、rawvideo、mjpeg）、Edge、Python 3 + NumPy + Pillow（含无损 WebP）。本机 `py` 走 Python 3.14，`python` 落到另一个只装了 YAML 的环境。可指定 `JYC_PYTHON`，外部技能校验可指定 `JYC_VALIDATOR_PYTHON`。原片根默认 `C:\Users\htsd\Downloads\原始资产\角色-姜月初`。

```powershell
Set-Location -LiteralPath 'E:\2-3本地服\_镜像\骨骼动画-T0147'
$cli = (Resolve-Path 'jyc-motion\scripts\motion.cjs').Path
node $cli help
node $cli doctor
node $cli check  # 从快照根运行。工作站根用 check A3
```

`doctor` 会分配新批次，检查技能、输入、写保护、造错反例、原生编解码、断网 Edge、局部特征差量和 PNG 还原。只启动临时无窗口 Edge，本机临时调试端口随进程回收。`check` 校验根清单对应的封存版本。直接从解包目录执行时，以该目录为核对根。留意磁盘，攻击重建时源 RGBA、对照图与视频要占用数 GB。不要把工作缓存送进插件。

## 复用验收台

新动作随 `build` 自动导出。已有动作可通过 `viewer 动作 制作批次 新标识`、`viewer --delivery 动作 版本 新标识` 或 `viewer --file 相对路径 新标识` 单独重出。用 `viewer-check 新标识` 做断网和逐帧检查。见[标注、界面操作与复测](viewer.md)。随包实例在 `examples/viewer/idle/index.html`。

## 样板复建

```powershell
$batch = 'case-' + (Get-Date -Format 'yyyyMMddHHmmss')
foreach ($action in 'run','attack') {
  foreach ($verb in 'build','measure','optimize','restore','verify') {
    node $cli $verb $action $batch
    if ($LASTEXITCODE -ne 0) { throw "$verb $action failed" }
  }
}
node $cli baseline
```

`build` 先验输入，拷贝最小目录树到 `work/<批次>/<动作>/isolated`。旧跑步依次执行 select、build、split、render、export、pack、test、media、seam、verify。攻击执行 rebuild all。每步写日志。`rebuild-check.json` 单列透明成图与带景差异。`measure` 对齐历史报告并生成 `metrics.json`，例中原有的失败应当重现。`baseline` 仅在原工作站使用，对原始路径做只读核对。`inventory` 只用于首次导入到空项目，默认找同级 `角色骨骼动画-T0135`，可用 `JYC_SAMPLES` 指定旧根。绝不在旧镜像中重跑旧脚本。

## 新动作

```powershell
$batch = 'take-' + (Get-Date -Format 'yyyyMMddHHmmss')
$action = 'fixture'
node $cli sample $action $batch
node $cli preflight $action $batch
node $cli build $action $batch
node $cli inspect $action $batch
node $cli review $action $batch
node $cli optimize $action $batch
node $cli restore $action $batch
node $cli bench $action $batch
node $cli verify $action $batch
```

源视频先读[大肥鱼抽帧与抠图](film.md)。`survey` 与 `sample` 共用 T0143 的 probe/decode。通用动作在 sample 生成透明帧，龙铠在 film build 生成。

`fixture` 是全流程自测，换成授权动作再制作。`sample` 封存 `projects/<动作>/`，逐场配方写法见[动作配方](production.md)。`build` 无样片时先执行 sample，已封存时核对配方及原始 RGBA 散列。随后分件、导出、量测、核验。若要在导出前直接编辑 rig，执行 `node -e "require('./jyc-motion/scripts/layers.cjs').build('fixture','批次')"` 后编辑工作副本，再跑 `export`、`measure`、`verify`。新动作的 export 只写尚未导出的本批次。旧样板的导出由其 build 完成。

`survey 动作 选段批次` 需独立 `projects/<动作>/survey.json`，有多个同相位可选时先用，选段和制作要用不同批次。`preflight` 在制作目录写预检表。`inspect` 以同一配方重新抠像，追溯差异出现位置，不重打美术分。详见[待机实例](idle.md)。

`review` 列关键文件标识；核对 `output/proof`、逐帧覆盖、交互、正常与慢速视频，补 `output/交付说明.md`。`deliver 动作 批次 版本` 复制经核验的当前动作至 `deliveries/<动作>/<版本>`。`audit 动作 版本 [清单 SHA8 或 SHA256]` 独立校验该版本的文件集合、分件输入、报告、后期清单和回放标记。原件、重建工作目录、测试案例及交付目录分开。发布前看 artGate 和人工复核；命令执行成功只说明得到可检查产物。

## 体积与回退

`regions 动作 批次` 在已有原片与渲染缓存上导出五行差异图，窗口在 `checks/<动作>/crops.json`，按原片坐标填写。用于人工复查，不影响评分。`replay 动作 批次 复测名` 把已核验的图集和骨架复制到该工作批次的新目录，用当前解码器重打离线样板并检查每帧，源像素和当前解码结果均须与上次相同。适合只修改解码器后的低成本回归。

`bench` 对新版动作的 PNG、直接 WebP、共享差量三版分别在离线 Edge 390×844 视口计两轮可见帧变化、最长间隔与启动耗时。它是当前机器资源压力的估计，不能当真机承诺。包小并不代表播放更快。

`optimize` 在 `post` 中分别产出 `plain` 和 `shared` 及其离线 HTML、透明序列、适用时另有带景序列与 `report.json`。可传末尾参数改为新子目录，已存在的目标不会被重用。`restore 动作 批次 [优化目录名] [还原目录名]` 先验散列，从共享图集按槽逆变换，输出逐像素相同的 PNG 和编辑数据；PNG 压缩字节和 JSON 排版可以不同。离线直接预览用 plain.html；还原主要用于编辑分件。换装在还原后操作。真机不支持 ImageDecoder 时以本地内核解码，需复核半透明边缘。

`manifest 版本 portable` 将技能、样板原件、复建母稿、原始对照帧、项目配方和 checks 复制到 `releases/<版本>`，写全量 SHA-256/字节和定位信息。默认 tool 模式不打包重型逐帧基准，若复建文件字节不同，可能需要原机辅助解码对账。`check 版本` 校验新快照，历史根清单保留。在项目根写 `check A1`、`check A2` 或 `check A3` 区分版本，在快照内直接 `check`。大文件按文件名和 SHA-256 核对，迁移后以相对路径为准。工作副本改坏时从上一完整快照另复制新目录，切回其 CLI，禁止向旧验收目录反写；卸载与远端回滚不在本工具中。
