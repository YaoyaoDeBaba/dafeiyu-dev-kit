---
name: sprite-t0143
description: 固定镜头的单角色绿幕视频转透明 PNG 序列和六列图集。分析、批量、标定、验证和复跑。
---

# 绿幕视频转序列帧

仅在处理素材时读取。完整配置与排错用 `sprite_t0143_guide({"topic":"params"})`。工具各自启动本机进程，和原版页面的打开状态及缓存相互独立。

## 快速操作

1. 第一次制作或环境变更后调用 `sprite_t0143_doctor({})`。确认可用的 Node、sharp、FFmpeg、ffprobe 及输出根目录。准备本机视频和同角色、同朝向、可见靴底的参考格。视频和任务路径一律传绝对路径。
2. 片段不明或缺少标定时，先用 `sprite_t0143_run({"task":"analyze","source":"D:/art/slash.mp4","mode":"attack","end":4})`。读取推荐帧数、闭合情况、警告和 `out/plan.json`。分析不会导出图集。无参考时允许只分析，`canRender=false` 表示还不能直接交付。
3. 已知参考可直接制作。以下例子取左闭右开的四秒窗口，站高 322 像素，沿用格高 385 像素。省略 count 由算法推荐，省略 end 使用全片。根据实际角色和源片调整，不要固定套用。

```json
{"source":"D:/art/slash.mp4","reference":"D:/art/Idle_6x4.meta.json","mode":"attack","end":4,"height":322,"cellHeight":385}
```

4. 需要其它参考帧、人工标定、事件约束或不同边缘策略时，把参数写进本地任务文件，调用 `sprite_t0143_run({"source":"D:/art/job.json"})`。多动作使用 `sprite_t0143_run({"task":"batch","source":"D:/art/jobs.json"})`。只分析多条时用 `batchAnalyze`。一批逐个执行，可共享相邻素材的解码。并发请求会提示已有任务。
5. 结果中的 `out` 是本次全新目录。用 `sprite_t0143_verify({"run":"返回的单项 out","mode":"deep"})` 从原尺寸透明图重采样验证。需验证可复现性时设 `mode:"repeat"`，重新读取源片并写入另一目录，核对 `comparison` 的图集、像素、meta、帧号和整树散列。分析结果只支持 `check`。

## 如何判读

- 攻击优先覆盖起势、换手、命中及收势。`plan.json` 中核对帧号单调、最大间隔、变化量保留和倍率。`FAST_PLAYBACK` 或 `POSE_LOSS` 提示需增加帧位。四秒动作不一定都能压到一秒。
- 待机、走跑用 `mode:"loop"`，取一次完整周期，避免重复终点。`LOOP_UNSAFE` 时应重新检查素材或截点。普通非循环用 `once`。播放固定 24 fps，帧数为六的倍数。
- `LANDMARKS_NEEDED` 时换可比站姿或提供经确认的手工锚。看 `alignment.png` 和 `calibration.json` 的支持帧、拒绝原因、置信等级。整段只用一套坐标和比例，保留动作起伏。
- 看 `preview.png` 和 `coordinates.png` 确认脚底、头顶、武器与特效。默认保留抗锯齿。绿色衣物、同色烟雾、强反射和源片截断需要复核。`SOURCE_EDGE` 会列出原片触边帧，工具不补画。低置信残渣保留在 `clean.json`。
- `READY` 仅表示本地检查通过。先给独立测试角色附带 `.meta.json`，再选同名 PNG，取消跳过空格、按网格切片。核对 6 列、起止格、24 fps 及左下角锚点，在槽位单独保存循环。工具不会接管编辑器、写入角色或替换既有素材。

## 交付

给出 sheet、meta、散帧路径，附映射 `map.csv`、帧数、耗时、缩放、锚点、警告及文件 SHA。图集和散帧按从左到右、从上到下排列。源帧和格号均从 0 计。需要比较两个动作时，按原帧号、相同人物显示高度核对，不用输出格号代替时间。
