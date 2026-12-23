# dsh-dev-kit-dafeiyu

大肥鱼-**开发工具包**（独立 DSH 插件）。目前装的是**序列帧精灵图工具**整包：

- **20 个原有 `sprite_*` 工具**，另有 4 个 `sprite_t0143_*` 批处理工具
- **2 个 `jyc_motion_*` 骨骼动画/图片换装 agent 工具**（`jyc_motion_guide` / `jyc_motion_run`，目前仅供 agent 通道，无人类界面；不装全局 skill、不加系统提示段）
- **工具页** `/plugins/dafeiyu-sprite/`（路径与本体时期完全一致）
- **`dafeiyu-sprite` skill**（插件启动时自己铺到 `~/.dsh/skills/`，按**内容指纹**判幂等）
- **设置页「序列帧」房间**（`id: 'sprite'` / `label: '序列帧'` / `order: 60`，里面嵌工具页）

原版工具代码来自 `dsh-remote-dafeiyu`（大肥鱼本体）`0.9.0-dafeiyu.89`，保留原有行为、schema 和路由路径；
只把安装 skill 这一段从本体的"整批 installer"收窄到本包自己，并加了装完自检。

包形态照 `dsh-avatar-dafeiyu` 0.2.0：bundle 插件、`dist/bundle` 入库、三处 name 一致。

| 工具 | 用途 |
|---|---|
| `sprite_t0143_guide` | 按需阅读流水线用法或参数 |
| `sprite_t0143_doctor` | 检查制作依赖 |
| `sprite_t0143_run` | 单条或批量分析、制作 |
| `sprite_t0143_verify` | 校验文件、逐格重采样或另存复跑 |
| `jyc_motion_guide` | 按需读骨骼动画 SKILL 与 commands/production/measurement/viewer/cases/idle/wardrobe/film/film-player/film-strands/film-contacts 参考 |
| `jyc_motion_run` | 运行 jyc-motion CLI（help/doctor/check/sample/build/verify/viewer/skin/film 等），默认在 DSH_HOME 下自动准备按版本隔离的可写工作副本 |

新域 `src/sprite-t0143/` 的指南和 CLI 只放在 `assets/sprite-t0143/`，不参与全局技能安装或提示词注入。
新域按需使用 Node ≥22.14、FFmpeg、ffprobe 和 sharp 0.34.5。安装时保留平台可选依赖。构建会从原工具源码生成 `dist/bundle/sprite-t0143.mjs`，发版需一并入库。
序列帧新资产含 T-0150 帧数预算与离线验收工作台（`assets/sprite-t0143/budget/`），入口见内置 `SKILL.md` 与 `budget/USAGE.md`。
骨骼动画工具在 `src/jyc-motion/` + `assets/jyc-motion-t0147/`（A3 基线 + T-0153.R3c-S1：外层 jyc-motion 81 文件，保留 R2 `skin` 与 R3c `film` 工具链，新增 `scripts/sprite-source.cjs` 桥接宿主 sprite 解码/抠图/清边；增加 `projects/dragonfilm/` 15 份龙铠配方；SKILL.md 含 HappyWan 视频方法与图片兜底；插件内清单同步为 744 项，版本 `1.2.0+T0153.R3c.S1`）。保留宿主原有 examples/inventory、checks、旧项目与 R3d 候选不收录。只通过 `jyc_motion_guide` / `jyc_motion_run` 暴露，无房间、工具页、提示段或全局 skill；默认工作副本位于 `DSH_HOME/storages/dsh-dev-kit-dafeiyu/jyc-motion/project-<清单版本>`，按版本隔离旧工作副本。

> **路由准入（2026-12，DSH 0.3.0）**：`webServer.register` 的 `auth` 缺省是 `required`，工具页路由 `/plugins/dafeiyu-sprite/` 显式写 `auth:'anonymous'`（用户是在浏览器里直接打开它的，不声明就是打不开）。准入不是防线：handler 自带 `hostIsLoopback` + origin 检查 + CORS。判据见 `tests/routes-auth.test.ts`。

---

## 1. 仓库结构（每行标来源）

```
.
├── package.json                 # 照 dafeiyu-avatar-src/package.json（name/exports/dsh.bundle+dsh.client/scripts）
├── cordis.patch.yml             # 照 dafeiyu-avatar-src/cordis.patch.yml（id: dev-kit-dafeiyu）
├── .gitignore                   # 照 dafeiyu-avatar-src/.gitignore（/dist/* + !/dist/bundle/）
├── .bin-build.mjs               # 照 dafeiyu-avatar-src/.bin-build.mjs + 三条额外构建期判据
├── .check-dist.mjs              # 照 dafeiyu-avatar-src/.check-dist.mjs
├── tsconfig.json                # 照 dafeiyu-avatar-src/tsconfig.json（exclude src/client/**）
├── tsconfig.client.json         # 照 dafeiyu-avatar-src/tsconfig.client.json（多 include src/room-spec.ts）
├── .github/workflows/ci.yml     # 照 dafeiyu-avatar-src/.github/workflows/ci.yml（去掉素材校验那步）
│
├── src/
│   ├── index.ts                 # 新写：宿主侧入口（照 dafeiyu-avatar-src/src/index.ts 的形状）
│   ├── room-spec.ts             # 新写：房间形状 + waitForRooms（node/client 共用，好测）
│   ├── sprite/                  # ← 源仓 src/sprite/** 整目录（21 文件）
│   │   ├── loopback.ts          # 新写：从源仓 src/pill/routes.ts:198-305 原样搬的环回判据
│   │   ├── routes.ts            # ← 源仓（只改了 1 行 import：../pill/routes.js → ./loopback.js）
│   │   ├── start.ts             # ← 源仓（未改）
│   │   ├── service.ts / tools.ts / skill.ts / guide.ts / types.ts / scan.ts / match.ts …
│   │   └── skill.ts             # ← 源仓 + 新增 verifySkillInstall()（装完自检）
│   └── client/
│       ├── main.ts              # 新写：浏览器半边（export const name = 包名；不导出 inject）
│       ├── room.ts              # 新写：注册「序列帧」房间，iframe 嵌工具页 + 新窗口兜底
│       └── host-url.ts          # ← dafeiyu-avatar-src/src/client/host-url.ts（同款）
│
├── assets/
│   ├── sprite/sprite-tool.html  # ← 源仓 assets/sprite/sprite-tool.html（319,174 字节，自足单页）
│   └── skills/dafeiyu-sprite/   # ← 源仓 assets/skills/dafeiyu-sprite/**（SKILL.md + references 5 份）
│
├── tests/
│   ├── sprite-*.test.ts         # ← 源仓 tests/ 里 20 份测 sprite 的（逐字搬，未改判据）
│   └── plugin-shape.test.ts     # 新写：房间 / skill 幂等 / 工具页路由 / 三处 name
│
└── dist/bundle/{index.js,client.cjs,sprite-t0143.mjs}   # 构建产物（**必须入库**：装机不构建）
```

搬过来的 **21 个源码文件 + 20 份测试**都没有改逻辑。只有两处改动，都在下面第 3 节说明。

**没搬**：`assets/sprite/bridge.js`（85 KB）与 `bridge-contract.md` —— 全仓没有任何代码/测试引用它们
（工具页是自足单页，页内原语就在 HTML 里；agent 侧走 CDP 直接调页面函数）。`src/client/` 里也**没有任何
sprite 客户端文件**（已确认：`dafeiyu-page.ts` 只是有个"打开工具页"的链接，`avatar-panel.ts` 里的
`sprite` 指的是形象图集），所以工具页 100% 由宿主侧路由吐 HTML。

## 2. 关键配置段

```json
{
  "name": "dsh-dev-kit-dafeiyu",
  "version": "0.1.0",
  "main": "./dist/bundle/index.js",
  "exports": {
    ".": "./dist/bundle/index.js",
    "./client": "./dist/bundle/client.cjs",
    "./cordis.patch.yml": "./cordis.patch.yml",
    "./package.json": "./package.json"
  },
  "files": ["assets", "dist/bundle", "cordis.patch.yml"],
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": {
      "platform": "web",
      "immediately": true,
      "inject": ["@deepseek-ai/dsh-client-ui-renderer", "@deepseek-ai/dsh-client-locale"]
    }
  }
}
```

```yaml
# cordis.patch.yml
- insert:
    - id: dev-kit-dafeiyu
      name: 'dsh-dev-kit-dafeiyu'
```

三处 name 一致：`package.json.name` = `cordis.patch.yml` 的 `name` = `src/client/main.ts` 的
`export const name`（构建脚本 `.bin-build.mjs` 在打包前就判死，不等装机现场去猜）。

`.gitignore` 与小鲸鱼形象包同款：

```
/dist/*
!/dist/bundle/
```

**宿主侧刻意不导出 `inject`**：写成 `{required:[],optional:[…]}` 会让宿主 fiber 永远停在
`fiberPhase:"pending"`（2026-11-13 实测），所以一律 `ctx.get(name, true)` 软探测 + `inject()` 事件兜底。

## 3. skill 安装归 dev-kit 自己管

`src/sprite/skill.ts` 的 installer 逻辑照抄源仓（同一份指纹算法、同一套幂等语义），
另外加了**装完自检** `verifySkillInstall()`。

### 装什么、装到哪

```
<包根>/assets/skills/dafeiyu-sprite/{SKILL.md, references/*.md}
        ↓ 启动时（startSprite 里，工具注册之后）
<dshHome>/skills/dafeiyu-sprite/{SKILL.md, references/*.md, .dafeiyu-skill-version}
```

`dshHome` = `%DSH_HOME%`，缺省 `~/.dsh`（与本体 `resolveDshHome` 同一套派生规则）。

### 指纹怎么算

```
fingerprint(dir) = 递归列出 <相对路径>:<字节数>，按文件名排序，'|' 拼起来
                   （跳过 .dafeiyu-skill-version 自己）
```

- **只 stat 不读内容**：30 KB 量级的目录，读全量内容没必要；
- 增/删/改任何一份 `references` 都会让拼接串变（连换行都算字节数变化）；
- 判据是**指纹相等**，不是版本号——所以"改个错别字"直接生效，不必发一版。
  `.dafeiyu-skill-version` 只是事后核对"这份是从哪版铺过来的"。

### 幂等与覆盖规则

| 情况 | 行为 |
|---|---|
| 没有版本标记 | 铺（整份复制 + 写标记） |
| 标记在、指纹相同 | **跳过**（不重铺、不改标记、不动 mtime） |
| 标记在、指纹不同（包内文档变了） | **整份替换**（先删目录再 cpSync，避免"SKILL.md 新、references 旧") |
| 只改包版本号、文档没变 | **跳过**（版本号不是判据） |

### 失败怎么处理（只说人话、不抛）

1. 包内没有 `assets/skills` 或目录下没有 `SKILL.md` → `{ok:false, reason:'missing-asset: …' / 'no-skill-under: …'}`；
2. `cpSync` 抛（Windows 上目录被占用最典型）→ 记一行中文日志 `铺 skill 失败（不影响工具本身）`，
   `reason: 'copy-failed: <name>'`，**返回而不是抛**；
3. 装完自检不过（文件缺 / 字节不一致）→ 日志写清**哪个文件**，`reason: 'verify-failed: <name>（没铺到：references/x.md）'`。

`startSprite` 把结果写进 `probe.skills`（`installed(1)` / `skipped: …` / `threw: …`），
插件启动那行日志里能直接看到。**任何一条失败都不影响工具本身**。

### 装完自检（新增）

```
verifySkillInstall({assetsRoot, targetDir}) → {ok, problems[]}
```

逐文件比字节（`readFileSync(a).equals(readFileSync(b))`），problems 是中文人话（`没铺到：references/x.md`、
`内容不一致：SKILL.md`）。为什么必须有这一步：`cpSync` 中途失败留下的形态是"半份 skill"，
skill 加载器照样读得到 `SKILL.md`，于是模型按**残缺指南**干活——现场表现是"它照着不存在的文件找参数"，
没人会想到是铺 skill 铺漏了。

## 4. 房间里放什么（以及为什么是 iframe）

`src/client/room.ts` 向宿主 `__dafeiyuRooms.register({id:'sprite', label:'序列帧', order:60, mount})` 领房，
`mount` 里给的是**直接嵌工具页的 iframe** + 「新窗口打开」/「重新载入」两个按钮 + 路径文本。

理由：工具页是 320 KB 的**独立单页**，同时是 agent 侧的像素执行环境——`sprite_*` 就是在一个无头 Edge 里
打开同一个 URL、调页内函数（`spriteScanPrimitives` / `setAnchor` / `buildSheetDataURL` …）干活。
iframe 嵌的是同一个 `/plugins/dafeiyu-sprite/`，所以用户手点的和 agent 跑的**是同一份页面**，
不会出现"面板说能用、工具不认参数"的错位（本体 `.57` 的高级档参数静默失效就是两套口径漂出来的）。
重画一套面板 = 两套 UI 必然漂，所以不重画。

iframe 被宿主 `frame-src` 挡住时（自定义 scheme 页面嵌 http 源），按钮兜底：`新窗口打开` 走
`globalThis.open(resolveHostUrl('/plugins/dafeiyu-sprite/'))`。

时序：`waitForRooms(1500)` —— 宿主 client 可能比我们晚加载，最多等 1.5 秒，拿不到就**静默放弃**
（宿主版本旧不算故障，不 `console.error`）。`mount` 返回的清理函数会摘监听、清空容器、把 iframe 指到
`about:blank`，并维护 `globalThis.__dafeiyuSpriteRoomStats`（`mounted/disposed/iframes`）供验收读。

## 5. 开发与验收

```bash
npm install
npm run typecheck
npm run build      # tsc（宿主+测试）+ tsc --noEmit（客户端）+ esbuild 两个 bundle
npm test           # npm run build && node --test "dist/tests/*.test.js"
npm run check:dist # 重新构建后比 git diff dist/bundle（CI 用）
```

改完源码**必须**把 `dist/bundle` 一起提交（`git add -f dist/bundle`）：市场/`git+` 安装不跑构建。

## 6. 与"大肥鱼本体"的关系

两者可以同时装，但**不要同时装**：工具名（`sprite_*`）和路由（`/plugins/dafeiyu-sprite/`）都一样，
重复注册只会打架。拆分之后本体那边要做的收尾见本次交付说明（删启动块、删 `assets/skills/dafeiyu-sprite/`、
删 `src/sprite/`、删测试）。
