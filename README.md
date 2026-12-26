# 空洞骑士3 小王历险记

![小王带着钢笔跃过月下的夜邮城](docs/screens/title.jpg)

凌晨一点五十九分，小王往群里发了个表情包。

他想撤回，夜邮城已经印了七份。更糟的是，发出去的是他自己的脸。

## 开玩

[下载 1.0.0](https://github.com/Westfall777/xiaowang-recall/releases/tag/v1.0.0) · [看 40 秒实机预览](https://github.com/Westfall777/xiaowang-recall/releases/download/v1.0.0/XiaoWang-Preview.mp4)

- **网页版** · 解压 `XiaoWang-Web.zip`，用电脑上的 Chrome 或 Edge 双击打开同名 HTML。素材、字体和配乐都在文件里。
- **Windows x64** · 完整解压 `XiaoWang-Windows-x64.zip`，运行 `空洞骑士3 小王历险记.exe`，保留同目录文件。无需安装。
- **发给朋友** · 直接发任一压缩包即可。仓库下载链接仅对有权限的账号开放。所有关卡可以离线游玩。
- **存档** · 进入房间、拿到回执和拾取底片时自动保存。邮筒能补给并更新重试位置。网页版请保留原文件路径和浏览器配置，Windows 版存放在 `%APPDATA%\XiaowangRecall`。两版各自存档。

| 群里已经七个人看过了 | 追上第一只送信的纸鸟 |
| --- | --- |
| ![两张照片上的撤回失败红章](docs/screens/intro.jpg) | ![雾灯渡的屋檐](docs/screens/pier.jpg) |

## 小王的招式

| 动作 | 默认键盘 | 可选键盘 | 标准手柄 |
| --- | --- | --- | --- |
| 移动、瞄准 | 方向键 | WASD | 左摇杆或十字键 |
| 跳跃、确认 | Z 或空格 | K 或空格 | A |
| 挥笔 | X | J | X |
| 冲刺 | C 或 Shift | L 或 Shift | RT 或 LB |
| 长按凝神回血 | A | U | B |
| 紫光瞪眼 | S | I | Y |
| 读信、进门、休息 | E 或回车 | E 或回车 | RB |
| 城图 | Tab 或 M | Tab 或 M | View |
| 暂停、返回 | Esc | Esc | Start |

F 切换全屏。横屏触控时，画面两侧会出现方向和动作按钮。可以在设置里更换键盘布局、调整音乐和音效、关闭震动提示或启用轻松模式。

- 长按跳得更高。打败东哥取得纸翼后，空中可以再跳一次。站在薄屋檐上按下方向加跳跃可以穿过。
- 按上方向挥笔可以打到头顶。空中向下挥笔，击中飞鼓、敌人或尖刺会反弹，并恢复空中冲刺机会。
- 挥笔击中敌人能积墨。金色信封可以打回去，泡泡可以戳破。三滴墨可以瞪一次眼，也可以在地面长按凝神回一封生命。
- 打不过时可在暂停页重试或退回上一站。轻松模式增加三封生命并延长受击保护。

## 一座城，两条路

从雾灯渡出发，东哥守着通往归信庭的路。归信庭有两扇开着的门。先去哪边都行，城图能回到走过的安全地点。折扇长街和潮汐暗渠之间还有一条捷径。

| 青竹犬市一路 | 紫藤暗巷一路 |
| --- | --- |
| 狗扑人，唐狗起风，王狗举盾冲锋。 | 小陈连拍，海黎芬掀潮，斯特恩让钟摆停在两点。 |

集齐七张回执后，二段跳上归信庭中央的屋檐。万印之主 **阿兹尔** 守着最后一份原图。三个阶段分别是复印、再版和绝印。结局取决于小王把照片交给谁。通关后可以继续存档，回到千印天穹再拾起照片，收录另一个结局。

| 停摆钟楼 | 千印天穹 |
| --- | --- |
| ![斯特恩](docs/screens/clock.jpg) | ![阿兹尔](docs/screens/sun.jpg) |

### 留一张合照

八个地方各藏着一张底片，每两张多一封生命。暂停菜单、回执簿和结算画面均可翻看已找到的底片，未找到的会给出线索。四种表情都能保存为 1920×1080 的 PNG。收齐八张并完成任一结局，解锁九个人的全家福。

标题页的回执簿另有首领再战。生命值提高 20%，单独计时，不会改写故事路线。开过轻松模式的该场再战不计个人最佳。

<details>
<summary>看看冲洗好的全家福</summary>

![合照页面与四种表情](docs/screens/album.jpg)

</details>

## 构建和测试

本地使用 Node.js 26、npm 与 Python 3.11 以上。游戏本身只用浏览器的 Canvas 和 Web Audio。首次构建需要安装开发依赖。已经提交运行所需的全部 WebP、MP3、WOFF2 和图标。

~~~powershell
npm ci
npm test
npm run build
npm run dev
~~~

`npm run build` 产出单文件 `release/空洞骑士3 小王历险记.html`，双击即可玩。可选的 `npm run dev` 只监听本机 4337 端口。`index.html` 是模板。`npm run package:web` 另打包小体积网页 ZIP。

Windows 打包要用校验值匹配的 Electron 42.3.0 win32-x64 ZIP，脚本会查找本机 Electron 缓存。资源编辑器使用 rcedit 4.0.1，缺少时从 npm 包提取。两项均验证 SHA-256，可直接指定本地副本。运行 `npm run package`，或在构建完 HTML 后执行以下命令。

~~~powershell
python tools/windows.py --runtime "D:\BuildTools\electron-v42.3.0-win32-x64.zip" --editor "D:\BuildTools\rcedit-x64.exe"
python tools/share.py
~~~

- `src/world.js` 定义地图、平台、互动点、路线与解锁条件。`src/cast.js` 保存人物、台词、招式顺序和结局。
- `src/game.js`、`src/hero.js`、`src/boss.js`、`src/traffic.js` 负责 120 Hz 固定步长模拟。展示层使用同一组站位和预警范围。
- `src/paint.js` 保存图集帧与锚点，`src/photos.js` 负责合照。新增文字时可用 `python tools/fonts.py <字体目录>` 重新生成字体子集，需要 fonttools、brotli 和两份 OFL 原字体 `MaShanZheng-Regular.ttf`、`NotoSansSC.ttf`。
- `npm run verify`、`npm run verify:controls` 需要本机 Chrome，切到 Edge 时在 PowerShell 先设 `$env:PW_CHANNEL='msedge'`。`npm run verify:story` 从标题跑两种路线。`npm run verify:windows` 从实际 ZIP 解压验证。`npm run preview` 使用已构建的游戏和 FFmpeg 录制预览，需要支持 libx264 的 FFmpeg。
- [测试步骤与结果](docs/验收.md) · [美术与声音制作记录](docs/美术与声音制作记录.md) · [字体许可](assets/fonts/)

原始照片仅在角色设计时作为参考。游戏、合照和仓库使用卡通角色，不包含原照。
