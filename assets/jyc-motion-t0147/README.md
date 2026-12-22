# 姜月初 · 2D 骨骼动画工作包 1.2

T-0147　|　工具快照 A3　|　骨骼动画验收台

**直接验看**　打开[待机验收台](examples/viewer/idle/index.html)即可断网操作。查看[局部放大](checks/desk-A3/detail.png)、[接缝回放](checks/desk-A3/seam.png)与[更新说明](验收台更新说明.md)。新动作在配方中填写关键帧和局部框，构建时自动使用同一页面。历史交付另行重出，不改原文件。

从[操作卡](jyc-motion/SKILL.md)进入。适用于有原片和明确授权的角色动作。工作目录和验收版本分开，快照中没有游戏配置和游戏代码。A1 阶段的实现和指纹见历史记录[工具交付](工具交付.md)。A2 增加待机配方和通用检查，A3 统一验收台和单独重出流程。

| 需要做什么 | 入口 | SHA8 |
|---|---|---|
| 调用统一 CLI | [motion.cjs](jyc-motion/scripts/motion.cjs) | 3C27E1E8 |
| 查询工作方法 | [SKILL.md](jyc-motion/SKILL.md) | 6D5150D7 |
| 查看依赖、命令、恢复 | [commands.md](jyc-motion/references/commands.md) | 5CDC9AED |
| 做动作或编写配方 | [production.md](jyc-motion/references/production.md) | BC6210F8 |
| 核对测量口径、负例 | [measurement.md](jyc-motion/references/measurement.md) | 54E27C6A |
| 查跑步、攻击样板及旧经验 | [cases.md](jyc-motion/references/cases.md) | BB7CBA54 |
| 复建待机及定位问题 | [idle.md](jyc-motion/references/idle.md) | 20411F76 |
| 待机参数 | [action.cjs](projects/idle/action.cjs) | 838CC0DB |
| 操作验收台 | [viewer.md](jyc-motion/references/viewer.md) | 20C71BC2 |
| 生成验收台 | [viewer.cjs](jyc-motion/scripts/viewer.cjs) | 7E518B18 |
| 待机断网示例 | [index.html](examples/viewer/idle/index.html) | 3ECADCAE |
| 待机三版交互和像素回归 | [interaction.json](checks/desk-A3/interaction.json) | C266BABB |
| 核对本版自检 | [doctor.json](checks/release-A3-final/doctor.json) | E9C632CA |

## 拿到包后

从解压目录执行 `node jyc-motion/scripts/motion.cjs check` 核对该包清单。原工作站的项目根要执行 `check A3`，不带版本号核的是最初 A1。不要在正式存档上生产。在工作副本中运行 `doctor` 和[待机复建命令](jyc-motion/references/idle.md)，原片由授权的本地素材目录提供。移动目录时按相对路径和 SHA-256 查证，清单的 absolute 字段只记产生数据的工作站路径。

技能目录为 `jyc-motion`，同级 `projects`、`checks`、`examples` 属于项目运行数据。若两者分开，设置 `JYC_PROJECT` 到含上述三个目录的工作根，`JYC_RAW` 到原始角色素材根。正常制作和验收不依赖主干、微信或联网服务。新批次用新名字，回退时从旧快照另开工作副本。正式安装、发布和远端备份另行授权。

## 回归范围

- A3 统一导出三种页面。待机 111 项控件检查与 3 × 53 个时刻的透明画布对账通过，6 帧装配样例 108 项控件检查通过。首次重出时的字段顺序差异已修复，回归依据见[验收台更新说明](验收台更新说明.md)。

- 从 A1 的两个隔离基准复用已核对的 WebP 数据，换 1.1 解码器回看。跑步 [19 个时刻](checks/idle/run-decoder11.json) 和攻击 [97 个时刻](checks/idle/attack-decoder11.json) 的 PNG、直接版、共享版三者画布散列均一致，原先的美术差异仍按各自历史报告看待。工具自检中的 7 个精确重复和 1 个近似重复为合成单测，不能用作角色实际压缩率。
- 待机 52 个时刻均按模板装配。同一套骨架含 47 个节点和 33 个图层。图集按姿势切换，保留透明纹理、局部位移和关节旋转。见[校准](checks/idle/idle05-preflight.json)、[误差溯源](checks/idle/idle05-inspection.json)。初次素材调查后，先修地面投影、后摆误裁、暗靴边与刀焰染色，保留原始门槛。没有通过零核心差异门槛。用户验收与技术自检分开。
- 原始样板不写回。最初的 `checks/idle-tools` 记录一次浏览器临时目录退出锁冲突。调整关闭和回收顺序后，`checks/release-A2` 已完整重跑。A3 的[工作站只读检查](checks/desk-A3/project.json)复现了 A2 记录的基建漂移和交付孤儿。检查中没有命中本工具目录。本包没有提交合并请求。

## 交付边界

工作站待机成品单独存放在 `E:\2-3本地服\_镜像\骨骼动画-T0147\deliveries\idle\v1`，工具包只收一份新的直接 WebP 验收页作案例，不重复收录完整待机交付。可通过 `audit idle v1` 独立核对交付。当前轮只完成待机。施法须等用户确认质量和成本后另行开始，之后才能确认整套工具完成两次实际复用。
