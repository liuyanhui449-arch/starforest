# 星露之森 MVP 0.3 源码

本版增加首关交互教学，调整主线难度，并使用逐像素一致的无损 WebP 素材。可直接发布的网页已放在 `docs/`；拖这个目录到 Netlify 的 **Drop new files** 即可更新原网站。GitHub Pages 使用 `main` 分支的 `/docs`。

项目只保存一份图片，供已构建网页与源码构建共用。首次教学可以跳过；完成后本机记住进度，标题页可以“重温教学”。旧版角色成长与首领检查点存档兼容。

原创 Q 版元素弓手网页游戏。第一章包含三人小队、多波战斗、两条路线、装备与祝福、灵鹿首领、永久成长和本机存档。

## 构建

建议使用 Node.js 18 或更新版本，在此目录运行：

```sh
npm install
npm run typecheck
npm test
npm run build
```

产物为 `dist/星露之森-MVP.html`。直接使用 Chrome / Edge 打开即可离线游玩。不要直接打开模板 `index.html`；它需要构建时注入代码、样式和素材。

执行 `npm run build:pages` 会更新 `docs/index.html` 以及对应资源。它采用独立图片和脚本；在线更新时需要上传整个 `docs` 文件夹。离线单文件版仍由 `npm run build` 生成。脚本和图片带内容哈希文件名，确保新版资源正确更新。

可用 `node build.cjs <目标HTML路径>` 指定输出位置。如已有独立 esbuild 可执行文件，可通过 `ESBUILD` 环境变量设置其路径。常规安装不需要该变量。

运行依赖固定为 Three.js 0.180.0；开发依赖为 esbuild 0.14.38、TypeScript 4.1.2。`browser-types.d.ts` 提供当前工程实际使用的 Three.js 接口类型。本包未附 `node_modules`，首次开发安装需要联网；构建出的游戏不需要联网。

## 文件结构

| 文件 | 职责 |
|---|---|
| `battle.ts` | 不依赖 DOM 的战斗、碰撞、波次、反应、救援与关卡模拟 |
| `main.ts` | 输入、界面、章节流程、本机存档与固定步长循环 |
| `scene.ts` | Three.js 正交相机、地图与角色精灵、Canvas 降级渲染 |
| `effects.ts` | 回箭、元素效果、预警、小地图和万箭归宗 |
| `sfx.ts` | 原创 Web Audio 短音效，无背景音乐 |
| `index.html` / `style.css` | 界面模板与样式 |
| `docs/assets/` | 七张无损 WebP 和资源清单；网页与源码构建共用，无重复内嵌 |
| `build.cjs` | 打包脚本，生成独立 HTML |
| `battle.test.ts` / `mvp.test.ts` / `tutorial.test.ts` | 15 个基础、8 个 MVP、8 个教学与难度测试 |
| `run-tests.cjs` | 构建和运行战斗测试 |
| `art-prompts/` | 素材生成提示词、帧裁剪与相关记录 |
| `THREE-LICENSE.txt` | Three.js 的 MIT 许可声明 |

## 浏览器验证

浏览器测试是可选开发工具，不影响游戏运行。先安装 Playwright 和测试用 Chromium：

```sh
npm install --no-save playwright
npx playwright install chromium
npm run build
node browser-check.cjs
node flow-check.cjs
node touch-check.cjs
node tutorial-check.cjs
node web-check.cjs
```

也可设置 `CHROME_PATH` 为已安装 Chrome 可执行文件的完整路径。三个脚本的第一个参数可指定其他 HTML；未提供时读取 `GAME_HTML` 环境变量，再回落到默认构建路径。输出截图在 `.test-output/`。触控检查使用 Chromium CDP 多触点输入。

## 操作与关键规则

WASD / 方向键移动，鼠标左键点击点射，按住约 0.8 秒蓄满后松开放箭；空格翻滚，Q 或 1/2/3 换人，E 战技，F 元素爆发，R 灵鹿，Esc/P 暂停。触屏使用左摇杆及右侧按钮，可同时移动与拉弓。

换人冷却 2 秒，只有成功主动换人回收落地箭。毒上限 5 层，回箭消耗满层引爆。万箭归宗计入实际收回的主箭，每 30 支触发；技能计量独立。角色死亡引发的被动切换不会回箭。

存档键为 `starforest-mvp-v2`，音效设置键为 `starforest-sound`。保存装备、解锁、永久奖励及首领前检查点；没有普通房间即时存档或云同步。`window.__game` 和 `window.__ready` 用于自动化验证，属于原型调试接口。

## 当前范围

第一章三名弓手（水、雷、风），其他元素待扩展。各关共用大庭院底图与布局，光照色调和战斗配置不同。武器强化为每级增加 8% 伤害，角色为六帧素材，盾怪复用领队精灵。

界面和音频目前依赖浏览器 API。战斗数据与规则可复用，但微信小游戏需要迁移 DOM 界面并适配输入、资源、音频、存档；本包不是微信或 App 工程。尚未做实体手机性能验证，难度需要真人试玩调校。

所有人物、怪物、场景 PNG 为本项目生成素材，未包含商业游戏原版资产。Three.js 许可见附带文件；本项目自有源码与生成素材未另行指定开源许可。
