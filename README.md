# Dungeon Loop · 地窖轮回

一款使用原生 JavaScript、Canvas 2D 与 Web Audio API 制作的浏览器地牢动作游戏。探索程序生成的房间，收集会叠加并改变攻击方式的道具，击败多阶段 Boss，一路深入五层地牢。

An original browser dungeon crawler built with vanilla JavaScript, Canvas 2D, and the Web Audio API. Explore procedural rooms, combine run-changing items, and fight multi-phase bosses across five floors.

## 在线试玩 / Play Online

**[在 itch.io 免费游玩 / Play free on itch.io](https://123klh.itch.io/dijiao-lunhui)**

无需下载。游戏默认显示中文，点击右上角的 **EN / 中** 可随时切换语言，选择会保存在浏览器中。

No download required. Use the **EN / 中** button in the top-right corner to switch languages. Your choice is saved in the browser.

## 游戏截图 / Screenshots

<p align="center">
  <img src="screenshots/01-title.png" alt="Dungeon Loop title screen" width="49%">
  <img src="screenshots/05-combat.png" alt="Room combat" width="49%">
</p>
<p align="center">
  <img src="screenshots/11-boss.png" alt="Boss battle" width="49%">
  <img src="screenshots/21-mobile-landscape.png" alt="Mobile landscape controls" width="49%">
</p>

更多实机画面见 [`screenshots/`](screenshots/)，包括地图、道具、属性面板、Boss 阶段、结算界面与移动端操作。

## 核心内容 / Features

- 程序生成的五层地牢，每层包含 5-8 个连通房间、宝箱房、商店与 Boss 房
- 9 种行为不同的普通敌人，以及 4 个带阶段变化和专属攻击的 Boss
- 30 件可叠加道具，可改变伤害、射速、弹道、穿透、追踪、爆炸、激光等能力
- 粒子、血迹、飘字、屏幕震动、受击闪光和程序合成音效
- 键盘与触屏完整支持，适配桌面和移动浏览器
- 中文与英文界面、敌人名称、道具名称和说明
- 零运行时依赖，所有画面和音效均由代码生成

## 操作 / Controls

| 功能 | 键盘 | 触屏 |
|---|---|---|
| 移动 / Move | `WASD` | 左侧虚拟摇杆 |
| 射击 / Fire | 方向键 | 右侧方向按钮 |
| 炸弹 / Bomb | `E` | 炸弹按钮 |
| 属性 / Stats | `Tab` | 属性按钮 |
| 地图 / Map | `M` | 地图按钮 |
| 语言 / Language | 右上角 `EN / 中` | 右上角 `EN / 中` |

## 本地运行 / Run Locally

直接打开根目录的 `index.html` 即可游玩，无需构建或本地服务器。

```powershell
git clone https://github.com/123klh/dijiao-lunhui.git
Set-Location dijiao-lunhui
Start-Process .\index.html
```

`dist/index.html` 是约 230 KiB 的单文件发布版本，可直接上传到 itch.io 或任意静态网站托管服务。修改源码后运行：

```powershell
node build.js
node test/distcheck.js
```

## 测试 / Tests

安装开发依赖后可运行完整回归测试：

```powershell
npm install
npm test                 # 基础烟雾测试
npm run test:language    # 中英文切换：14 项检查
npm run test:desktop     # 桌面端：58 项断言
npm run test:mobile      # 移动端：30 项断言
```

桌面、移动端与语言回归共 **102 项检查全部通过**。Playwright 测试覆盖地牢连通性、移动射击、敌人与 Boss、道具叠加、结算界面、触屏多指操作、中英文内容完整性及控制台错误。

## 项目结构 / Structure

```text
dijiao-lunhui/
├── index.html            # 游戏入口与界面
├── css/style.css         # 布局、覆盖层与触屏控件
├── js/
│   ├── i18n.js           # 中英文翻译与语言持久化
│   ├── game.js           # 主循环与游戏状态
│   ├── floor.js          # 地牢生成
│   ├── room.js           # 房间、碰撞与交互
│   ├── player.js         # 玩家属性与战斗
│   ├── enemies.js        # 普通敌人
│   ├── bosses.js         # Boss 行为
│   ├── items.js          # 30 件道具
│   ├── hud.js            # HUD、地图与结算界面
│   └── ...               # 绘制、音效、输入、粒子等模块
├── test/
│   ├── smoke.js          # 启动烟雾测试
│   ├── language.js       # 中英文切换回归
│   ├── playtest.js       # 桌面端回归
│   └── mobile.js         # 移动端回归
├── dist/index.html       # 单文件发布版本
└── screenshots/          # 自动化测试截图
```

## 技术说明 / Technical Notes

- 原生 HTML、CSS 和模块化 JavaScript，无前端框架
- Canvas 2D 逐帧绘制，房间背景使用离屏画布缓存
- Web Audio API 实时合成音效，无外部音频文件
- 所有游戏画面由绘图代码生成，无外部图片素材
- Playwright 提供桌面端、移动端和语言切换回归测试

## AI 使用说明 / AI Disclosure

本项目的部分代码、测试和文档在 AI 辅助下完成，并经过自动化测试与人工试玩验证。游戏运行时不调用 AI 服务，也不收集玩家数据。

Parts of the code, tests, and documentation were created with AI assistance and then validated through automated tests and manual playtesting. The game does not call AI services at runtime or collect player data.

## 许可证 / License

本项目以 [ISC License](LICENSE) 开源。游戏为独立创作项目，与其他游戏或其版权方不存在隶属、授权或合作关系。

Released under the [ISC License](LICENSE). This is an independent project and is not affiliated with or endorsed by any other game or rights holder.
