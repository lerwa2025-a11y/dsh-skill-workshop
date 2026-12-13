# dsh-skill-workshop

在 DSH 左侧栏放一个入口，管理本机技能：**技能**、**工作区技能**、**插件技能** 与 **回收站** 四个分区。

![技能库界面](docs/screenshot-skills.png)

左边是来源与分组树（DSH 技能 / 公共技能 / 第三方技能，每个分组显示已启用数量），右边是技能详情：正文预览、调用方式、翻译、让 Agent 迭代；右上角是独立回收站入口，三个分区与回收站各占一个标签页。

## 归属

| 角色 | 作者 |
|---|---|
| **原作者** | [omdsh-dev](https://github.com/omdsh-dev) — 上游 [`dsh-mnemon`](https://github.com/omdsh-dev/dsh-mnemon)（MIT），本插件的技能页与回收站页的界面结构、交互方式参考其 `dsh-mnemon-source-skills` |
| **本版实现** | [lerwa2025-a11y](https://github.com/lerwa2025-a11y) |

本包是**独立实现**，与上游无隶属关系，也不依赖 mnemon 运行：

- 不引用 mnemon 的任何代码、样式或服务；浏览器半只依赖 `react` 与 `react-dom`，宿主半只依赖 Node 内置模块。
- 侧边栏入口、页面、文件读写、版本与回收站全部由本插件自己提供。
- 四个分区：**技能**（本地技能，可编辑）、**工作区技能**（项目级技能，按工作区分组）、**插件技能**（随插件包发布，只读并标注加载状态）、**回收站**。

问题与建议请提到[本仓库](https://github.com/lerwa2025-a11y/dsh-skill-workshop/issues)。

## 版本

当前稳定版 **1.5.3**，见 [CHANGELOG.md](./CHANGELOG.md)。

```sh
# 安装（Desktop profile；Web 端把 desktop 换成 web）
dsh plugin --profile desktop add dsh-skill-workshop
```

## 功能

**技能**

- 列出 `~/.dsh/skills` 与 `~/.agents/skills` 下的技能（目录式 `<name>/SKILL.md` 与单文件 `<name>.md` 都认）
- **自定义分组**：新建、重命名（⋯ 菜单）、删除；技能可移到任一分组，没归组的落在「未分组」
- **分组顺序**：拖动组名前的手柄排序，顺序存进 `groups.json`，下次进入不变；也可聚焦手柄按 ↑↓ 移动
- **默认全部收起**，进入时只看组名与数量；顶部「全部展开 / 全部收起」。首次使用、新建分组之后也都保持收起，不会自动帮你打开任何一组
- **分组启停**：一键打开／关闭整组技能。开关三态（全开／全关／部分），超过 10 个技能的分组会先确认
- **使用**：把 `/name` 排进对话输入框
- **输入框旁的技能按钮**：加号左边一个按钮，点开直接搜索选技能，等于不用打斜杠命令。可在「插件 → 技能工坊」关掉
- **编辑**：整份 SKILL.md 源码编辑，保存带内容哈希校验
- **开关**：一键停用或启用
- **调用方式**：模型自动 + 斜杠命令 / 仅斜杠命令 / 仅模型自动 / 都不启用
- **版本历史**：每次内容保存前留存上一版，可对比、可恢复
- **新建**：指定名字、描述、技能目录与分组
- **删除**：移进回收站

**工作区技能**

- 按工作区分组扫描项目级技能：每个工作区下的 `.dsh/skills` 与 `.agents/skills`
- **默认全部收起**：进入时只列工作区名与技能数量，点开才看技能；顶部「全部展开 / 全部收起」
- **工作区来源三路合并**：DSH 自己的工作区记录（`storages/workspace*.json`）、历史会话的工作目录、手动添加的路径；同一路径只出现一次
- **从全局导入**：把全局技能复制一份独立副本进当前工作区，改动只影响副本；同名技能默认跳过
- **整组启停**：按工作区一键打开／关闭其下所有技能的调用方式
- **让 Agent 创建**：在当前工作区开一个新会话并填入创建提示词模板（不自动发送）
- 删除规则与全局技能一致：本体移进插件内置回收站，可还原到原路径

**固定分组与子分组**

- 内置三个固定分组：**DSH 技能**（`~/.dsh/skills`）、**公共技能**（`~/.agents/skills`）、**第三方技能**
- 第三方工具的技能按来源自动归组：Claude Code、Codex、WorkBuddy、ZCode、Cursor、Trae、Windsurf
- 自定义分组可以挂到任一固定分组下（子分组），也可移出来直接挂在固定分组上

**插件技能**

- 第三个分区，按**插件包**分组列出随包发布的技能，**全只读**：不编辑、不删除、不进回收站
- 每条标出加载状态：**已加载**（模型现在就能用）／**按模式加载**（插件注册了，但只在它自己的模式内生效，例如写作模式）／**未注册**（包里有文件，但插件从未注册给 DSH，模型看不到）
- 只读的原因：这些文件归插件所有，插件更新会覆盖，改不改都一样

**回收站**

- 列出已删除的技能，含删除时间、体积、原路径与来源（全局 / 工作区）
- 恢复到原位置，或彻底删除
- 支持清空整个回收站
- **只此一处**：全局技能和工作区技能都移进插件内置的 `<DSH_HOME>/dsh-skill-workshop/trash/`，技能目录里不留残骸
- **空目录一并回收**：删掉工作区最后一个技能后，空的 `.dsh/skills` 与空的 `.dsh` / `.agents` 外层目录会一起回收（外层里还有别的东西就保留），恢复或再次导入时自动重建

**翻译**

- 技能详情页标题行有「翻译」，正文可翻成界面语言；原文始终保留，再点一次切回
- 简介（`description`）可单独翻译，不必翻整篇正文
- 走 DSH 自己的 `translator` 服务，默认 Bing 免费端点；provider 在 DSH 设置里选，本插件不另设选择器
- **翻译是可选能力**：profile 里没启用 `translator` 时，技能库其余功能（列表、编辑、开关、回收站）照常可用，只有点翻译会提示翻译服务不可用
- 长正文按段落自动分段翻译（DSH 单次上限 4000 字，实测多数技能正文超限）

**技能选择器**

- 输入框加号左边的按钮，列表同时包含本地技能与**已加载的插件技能**——和斜杠命令能用的集合一致

## 架构

插件分成 Host 与 Browser 两半，通过同源 HTTP 路由通信。

```
Browser（client.js）                 Host（index.js）
  skill-workshop 面板                  /skill-workshop/*  路由
  侧边栏图标          ── fetch ──▶      读写 SKILL.md
  输入框技能按钮                        版本留存 / 回收站 / 分组
```

**Browser 半** 注册四处：

| 位置 | 作用 |
|---|---|
| `sidebar.panellist` | 左侧栏图标 |
| `main`（key `skill-workshop`） | 中间栏的整页面板 |
| `conversation.input.left` | 输入框旁的技能按钮（可关）+ `/name` 桥接 |
| `plugins.detail.section` | 插件详情页上的开关 |

**Host 半** 直接操作文件系统，不经过其他插件：

| 路由 | 作用 |
|---|---|
| `GET /skill-workshop/catalog` | 扫描所有根目录，返回技能清单与分组 |
| `GET /skill-workshop/skill` | 单个技能的正文、附带文件、版本列表 |
| `GET /skill-workshop/trash` | 回收站条目 |
| `GET /skill-workshop/version` | 某一历史版本的正文 |
| `GET /skill-workshop/groups` | 分组定义与成员归属 |
| `GET/POST /skill-workshop/settings` | 插件设置（输入框按钮开关） |
| `POST /skill-workshop/skill/{create,save,invocation,delete}` | 新建 / 保存 / 改调用方式 / 删除 |
| `POST /skill-workshop/version/restore` | 恢复历史版本 |
| `POST /skill-workshop/trash/{restore,purge,empty}` | 恢复 / 彻底删除 / 清空 |
| `POST /skill-workshop/groups/{create,rename,delete,assign,reorder,invocation}` | 分组增删改名 / 移动技能 / 排序 / 整组启停 |
| `POST /skill-workshop/groups/delete-skills` | 把某个分组的技能全部移进回收站 |
| `GET /skill-workshop/workspaces` | 工作区列表与其下的技能（三路来源合并） |
| `POST /skill-workshop/workspaces/{add,remove,import,invocation}` | 添加 / 移出列表 / 从全局导入 / 整组启停 |
| `GET /skill-workshop/plugin-skills` | 插件自带技能，按包分组并标注加载状态 |
| `GET /skill-workshop/plugin-skills/skill` | 单个插件技能的正文（路径由服务端重新扫描解析，不信任传入路径） |
| `POST /skill-workshop/translate` | 翻译正文或简介（`field: 'body' \| 'description'`），长文自动分段 |

**只读边界**：`plugin-skills` 只有 GET，没有任何写路由——包里的文件归插件所有，改了会被下次更新覆盖。

## 数据

| 路径 | 内容 |
|---|---|
| `~/.dsh/skills/`、`~/.agents/skills/` | 全局技能本体，插件只读写、不拥有 |
| `<工作区>/.dsh/skills/`、`<工作区>/.agents/skills/` | 工作区技能本体；删空后目录会被回收，导入时重建 |
| `~/.dsh/dsh-skill-workshop/versions/` | 历史版本 |
| `~/.dsh/dsh-skill-workshop/trash/` | 回收站（全局与工作区技能都在这里） |
| `~/.dsh/dsh-skill-workshop/groups.json` | 分组、成员归属、上一档调用方式 |
| `~/.dsh/dsh-skill-workshop/workspaces.json` | 手动添加的工作区路径 |
| `~/.dsh/dsh-skill-workshop/settings.json` | 插件设置 |

数据放在 DSH home 下，不放在插件目录里（`node_modules` 会被包管理器整体替换）。

## 写入规则

- **frontmatter 按文本修改**，不做解析再重写的往返，以免破坏其他工具写入的嵌套结构与块标量。
- **每次写入都携带内容哈希**；页面读到的版本与磁盘不一致时拒绝写入，不会静默覆盖别处的修改。
- **被同名技能遮蔽的技能只读**：DSH 按根目录优先级只加载同名里的一个，改被遮蔽的那份不会有任何效果。

## 安装

```bash
dsh plugin add dsh-skill-workshop
```

或本地目录安装：把本包放到 `$DSH_HOME/plugins-src/dsh-skill-workshop/`，profile 的 `package.json` 依赖写
`"dsh-skill-workshop": "file:<该路径>"`，再 `pnpm install --no-frozen-lockfile`。

安装或更新后需要重启 DSH（宿主不热重载已加载的 ESM）。

## 许可证

MIT，见 [LICENSE](LICENSE)。
