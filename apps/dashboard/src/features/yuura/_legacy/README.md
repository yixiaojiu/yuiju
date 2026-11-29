# 历史实验代码归档（已下线路由）

本目录保存羽浦咖啡馆早期探索阶段的两套原型实现（原 `features/cafe/` 除 `pixel-lit/` 外的全部历史文件），**对应页面路由均已下线，仅保留源码作为历史参考**。

> 新功能、美术调整与场景扩展请一律在上一级正式模块（`apps/dashboard/src/features/yuura/`）中进行，**不要**在此目录继续开发或做兼容。

## 目录说明

| 目录 / 文件 | 原路由（已下线） | 原型说明 | 留存参考价值 |
| --- | --- | --- | --- |
| `cafe/`（`cafe-page.tsx`、`motion-demo.tsx`、`scene/`、`session/`、`ui/`） | `/cafe`、`/cafe/motion` | 早期 3D 写实 / Blender GLB 烘焙咖啡馆 + Mixamo 骨骼动作实验 | 保留早期第一人称镜头、GLB 光照贴图加载、模拟会话状态与聊天/气泡面板原型供查阅 |
| `cafe/pixel/` | `/cafe/pixel` | 早期无动态光影版像素咖啡馆与初版像素角色实验（与上层共用 `cafe/session/`） | 保留初版三渲二像素角色与舞台基础实验结构供对比 |

## 当前正式入口与目录

- 线上正式页面：`/yuura` → `../ui/yuura-page.tsx`
- 场景开发调试页：`/yuura/dev/game` → `../dev/dev-game-page.tsx`
- 角色像素编辑器：`/yuura/dev/character` → `../dev/character-preview-page.tsx`
- 公共引擎与角色系统：`../engine/`、`../character/`
- 咖啡馆场景包：`../scenes/cafe/`
