# 来源与致谢

## 校园

《又见沈工大》由金鳞制作。校园场景基于 vtyurina403-del 发布的 [SUT-Digital-Twin](https://github.com/vtyurina403-del/SUT-Digital-Twin)，原模型采用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)。游戏版对场景进行了切分和压缩，增加了碰撞、可复原的模型互动、昼夜光照和外围街区陈设。

本仓库提供构建游戏所需的场景数据。需要通用模型格式时，请从[校园模型发布页](https://github.com/vtyurina403-del/SUT-Digital-Twin/releases)下载并遵守模型的署名与非商业使用要求。

## 代码和素材

- 场景使用 [Three.js](https://github.com/mrdoob/three.js)，详见 [MIT 许可](vendor/LICENSE)。
- 刚体碰撞使用 [cannon-es](https://github.com/pmndrs/cannon-es)，详见 [MIT 许可](vendor/cannon-es/LICENSE)。
- Windows 启动器使用 Microsoft Edge WebView2，见 [许可](desktop/LICENSE.txt)和[第三方声明](desktop/NOTICE.txt)。
- 背景音乐和部分音效由 Sound 生成。菜单中的校园暮景来自作者的《一镜工大》，本页截图取自游戏实机画面。
- 命中碎片的表现参考了 [Voxel Robot Arena](https://github.com/arecibo-sys/voxel-robot-arena)，分块倒塌参考了 [Voxel Castle Defense](https://github.com/cktang88/voxel-castle-defense)。两者提供了玩法灵感。

公开游戏源码供大家查看和自行构建。上述模型及依赖的许可各自适用，游戏代码、作者头像、音频和其他内容没有随之获得统一的再授权。其他使用需求请通过[作者来信](金鳞的来信.md)联系金鳞。
