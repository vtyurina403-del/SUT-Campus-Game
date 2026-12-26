# 又见沈工大

**沈阳工业大学 · 中央校区**　｜　金鳞的个人校园游戏　｜　[直接试玩](https://vtyurina403-del.github.io/SUT-Campus-Game/)　·　[下载内测版](https://github.com/vtyurina403-del/SUT-Campus-Game/releases/tag/v1.0.1-beta.2)　·　[玩法手册](玩法与工程说明.md)　·　[作者来信](金鳞的来信.md)

![越过翔源湖，飞向图书馆](docs/lake.jpg)

在工大待了几年，你有几次认认真真地逛过学校？

从东门进去，先跟路边的小猫打个招呼。你可以沿着林荫道走到翔源湖，也可以开着车穿过三道计时门，追上一枚会飞的邮戳。等天黑了，去湖边点灯，看一场烟花。

这是我凭着对学校的记忆做的游戏。哪段路转错了弯，哪栋楼还差点意思，欢迎告诉我。**让我们一起，补全记忆中的学校。**

## 选一个版本，回学校逛逛

**[浏览器直接试玩 ↗](https://vtyurina403-del.github.io/SUT-Campus-Game/)**　首次加载约 40 MB，建议使用电脑浏览器或 Wi-Fi。在线试玩的留言只存在当前浏览器。

| 设备 | 下载 | 开始游戏 |
| --- | --- | --- |
| Windows 64 位 | [单文件安装包 EXE](https://github.com/vtyurina403-del/SUT-Campus-Game/releases/download/v1.0.1-beta.2/SUT-Campus-Game-Windows-x64.exe) | 下载后双击，按中文向导检查环境并安装 |
| Windows 64 位 | [安装包 MSI](https://github.com/vtyurina403-del/SUT-Campus-Game/releases/download/v1.0.1-beta.2/SUT-Campus-Game-Windows-x64.msi) | 双击安装，在开始菜单搜索「又见沈工大」 |
| Windows 64 位 | [免安装 ZIP](https://github.com/vtyurina403-del/SUT-Campus-Game/releases/download/v1.0.1-beta.2/SUT-Campus-Game-Windows-x64.zip) | 完整解压，双击「又见沈工大.exe」 |
| Android 8.0 及以上 | [横屏版 APK](https://github.com/vtyurina403-del/SUT-Campus-Game/releases/download/v1.0.1-beta.2/SUT-Campus-Game-Android.apk) | 下载安装，横过手机，左手移动、右手转向 |
| 电脑浏览器 | [离线单文件 HTML](https://github.com/vtyurina403-del/SUT-Campus-Game/releases/download/v1.0.1-beta.2/SUT-Campus-Game.html) | 下载后用开启硬件加速的 Chrome 或 Edge 打开 |

Windows 版需要 [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) 和 .NET Framework 4.6.2 或更高版本。安装包和启动器尚未做代码签名。请从本仓库的 [发布页](https://github.com/vtyurina403-del/SUT-Campus-Game/releases/tag/v1.0.1-beta.2) 下载，可用 [SHA-256 校验值](https://github.com/vtyurina403-del/SUT-Campus-Game/releases/download/v1.0.1-beta.2/SHA256SUMS.txt) 核对文件。

安卓端需要支持 WebGL 2 的系统 WebView。APK 不申请联网权限，安装后可以离线玩。各端的存档和时光留言墙默认保存在本机，换设备不会自动同步。卸载手机应用或清理数据前请留意。

<p><img src="docs/friends.jpg" width="49%" alt="在东门和小动物打招呼"> <img src="docs/drive.jpg" width="49%" alt="三道计时门"></p>

## 第一次玩

- 点击游戏画面，用 **WASD** 移动，鼠标转向。靠近小动物按 **F**，从「湿脚印」开始六站明信片任务。
- 按 **J** 查看任务，也可以切成自由漫游。按 **M** 打开地图，点选落脚点并确认传送。
- 按 **3** 飞过校园，空格上升、**C** 下降、**F** 落地。按 **4 / 5 / 6** 召唤地面载具。
- 按 **T** 切换昼夜，**R** 原地复原校园。按 **Tab** 打开菜单，在「时光留言墙」给未来的自己写张明信片。
- 电脑按 **X**，手机点右上角**相机**，步行、驾车和飞行都能随时切换第一、第三人称。
- 横屏手机上，左下拖动摇杆，右手滑动转视角。驾驶时用四向键，斜按可同时加速和转弯。按住发射键也可以拖动瞄准，点左上角头像换人。
- 在菜单「角色与操作」里调节视角灵敏度。如果连发或飞行时画面不够流畅，点「画质」切到「流畅」。

游戏里的破坏只作用于可复原的虚拟模型。这是同学个人创作，和学校官方无关。

<p><img src="docs/stadium.jpg" width="49%" alt="体育场里的模型互动"> <img src="docs/fireworks.jpg" width="49%" alt="翔源湖畔的烟花"></p>

## 从源码构建

仓库已包含运行所需的校园场景、碰撞数据、声音、界面和本地依赖。用 Python 3.10 或更高版本，在仓库根目录执行以下命令。

```sh
python -X utf8 build.py
```

打开生成的 `又见沈工大.html` 即可离线玩。脚本还会生成供旧存档使用的同内容文件。修改 `src/` 下的游戏代码后重新运行即可。

| 目标 | 下一步 |
| --- | --- |
| 静态网站 | `python -X utf8 pages.py`，将生成的 `public/` 部署到静态站点。该版本仅提供本机留言 |
| [Windows 启动器](desktop/README.md) | 在 64 位 Windows 的 PowerShell 运行 `.\desktop\build.ps1`，首次构建从 NuGet 下载并校验 WebView2 SDK |
| [Windows 安装包](desktop/installer/README.md) | 生成启动器后执行 `python -X utf8 desktop/installer/build.py` |
| Windows 免安装包 | 生成启动器后执行 `python -X utf8 release.py` |
| [Android 横屏包](android/README.md) | 安装 JDK 17、Android SDK Platform 36 和 Build Tools 36.0.0，设置好环境变量，再运行 `python -X utf8 android/build.py` |
| [局域网留言墙](wall/README.md) | 在可信局域网内运行 `python wall/server.py --lan`，用浏览器访问主机提供的地址 |

安卓自建包使用构建者本机生成的签名。请私下备份签名文件，勿将密钥或口令提交到仓库。

### 检查游戏

在装有 Node.js 和 Chrome 的电脑上，构建 HTML 后执行以下命令。网页测试使用独立浏览器上下文，截图与记录放在 `checks/`。

```sh
npm install --no-save --package-lock=false playwright
node test/new-story.cjs
node test/journal.cjs
node test/phone-landscape.cjs
node test/salvo-touch.cjs
node test/thumbs.cjs
node test/perspective.cjs
```

更多场景见 `test/`。测试飞行时先运行 `node test/perf-flight.cjs`，再运行 `node test/flight-realtime.cjs`。

## 一起补全记忆中的学校

校园模型单独发布在 [SUT-Digital-Twin](https://github.com/vtyurina403-del/SUT-Digital-Twin)。游戏仓库提供可构建的游戏源码和处理好的场景数据。模型、游戏资源和依赖各自的使用说明见 [来源与致谢](ASSETS.md)。

欢迎通过 [Issues](https://github.com/vtyurina403-del/SUT-Campus-Game/issues) 或[作者来信里的联系方式](金鳞的来信.md)反馈问题、补充校园细节或投稿玩法。建议被采纳后，征得你同意，我们会把你的署名与贡献写进游戏的「共创者」栏目。
