/**
 * Browser half of 技能管理 (dsh-skill-workshop).
 *
 * One sidebar entry and the main-column panel it opens:
 *
 *   - 技能: every SKILL.md under the scanned roots, with use / edit / switch /
 *     invocation and the version history kept beside it.
 *   - 回收站: what was removed, restorable, purgable.
 *
 * The page talks to its own Host half over `/skill-workshop/*` and requires only
 * `react` — no other plugin's components, styles or services are involved, so
 * a change to mnemon cannot blank this page.
 */
window.__ModuleLoader__.load({
  id: 'dsh-skill-workshop',
  factory(require) {
    const React = require('react')
    // createPortal is a platform module: menus must escape the list's clipped
    // scroll container, or they render where nothing can be seen.
    const { createPortal } = require('react-dom')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback } = React

    const NS = 'skillStudio'
    const PANEL_ID = 'skill-workshop'
    const PACKAGE = 'dsh-skill-workshop'
    /** The page's id for "no group"; the Host uses the same string. */
    const UNGROUPED = '__ungrouped__'
    const API = '/skill-workshop'
    const USE_EVENT = 'dsh-skill-workshop:use'
    const PENDING_MS = 10000

    /* ------------------------------------------------------------------ copy */

    const zh = {
      'panel': '技能库',
      'panel.label': '技能库',
      'panel.settings': '插件设置',
      'panel.settingsUnavailable': '插件管理页不可用，改从「插件」页进入。',
      'picker.open': '选择技能',
      'picker.title': '选择技能',
      'picker.search': '搜索技能',
      'picker.empty': '没有可手动调用的技能（都关了或只在模型侧）。',
      'picker.manage': '管理技能…',
      'setting.composer': '输入框旁的技能按钮',
      'setting.composerHint': '在输入框左侧显示一个按钮，点开直接选技能，代替手动输入斜杠命令。关掉后只能用 /技能名。',
      'setting.failed': '保存失败，请重试。',
      'page.title': '技能库',
      'page.description': '统一管理全局技能、工作区技能与插件技能，删掉的进回收站可恢复。',
      'tab.skills': '全局技能',
      'tab.workspace': '工作区技能',
      'tab.plugin': '插件技能',
      'tab.trash': '回收站',
      'plugin.title': '插件技能',
      'plugin.body': '这些技能随已安装的插件一起发布，归插件所有，这里只读：不编辑、不删除、不进回收站。插件更新时它们会随之更新。',
      'plugin.empty': '没有插件自带技能',
      'plugin.emptyBody': '当前 profile 里已安装的插件都没有随包技能。',
      'plugin.count': '{count} 个技能',
      'plugin.version': 'v{version}',
      'plugin.loaded': '已加载',
      'plugin.loadedHint': '模型现在就能调用它。',
      'plugin.scoped': '按模式加载',
      'plugin.scopedHint': '插件注册了这个技能，但它只在对应模式（例如写作模式）下才生效，当前对话里看不到。',
      'plugin.unregistered': '未注册',
      'plugin.unregisteredHint': '插件包里带了这个文件，但插件没有把它注册给 DSH，模型实际看不到它。',
      'plugin.readonly': '只读',
      'plugin.search': '搜索插件技能',
      'plugin.noMatch': '没有匹配的插件技能',
      'plugin.package': '所属插件',
      'plugin.path': '文件位置',
      'plugin.bytes': '大小',
      'plugin.updated': '更新于',
      'plugin.invocation': '调用方式',
      'plugin.status': '加载状态',
      'plugin.noContent': '（这个文件没有正文）',
      'plugin.catalogError': '技能注册表读不到（{reason}），下面的状态按磁盘推断。',
      'translate.short': '翻简介',
      'translate.run': '翻译',
      'translate.working': '翻译中…',
      'translate.show': '看译文',
      'translate.hide': '看原文',
      'translate.note': '译文由 DSH 的翻译服务生成，原文始终保留。',
      'plugin.select': '选一个插件技能',
      'plugin.selectBody': '左边按插件分组列出所有随包技能，点一条看它的内容和加载状态。',
      'common.loading': '读取中…',
      'common.save': '保存',
      'common.saving': '保存中…',
      'common.cancel': '取消',
      'common.close': '关闭',
      'common.edit': '编辑',
      'common.more': '更多',
      'common.refresh': '刷新',
      'common.delete': '删除',
      'common.restore': '恢复',
      'common.compare': '对比',
      'skills.search': '搜索技能',
      'skills.noMatch': '没有匹配的技能。',
      'skills.empty': '还没有技能',
      'skills.emptyBody': '在 DSH 的技能目录下放一个 SKILL.md，它就会出现在这里。',
      'skills.select': '选一个技能',
      'skills.selectBody': '从左边挑一个，右边显示它的内容与设置。',
      'skills.use': '使用',
      'skills.useHint': '把 /{name} 放进对话输入框',
      'skills.toggle': '开关 {name}',
      'group.ungrouped': '未分组',
      'group.new': '新建分组',
      'group.newSub': '新建子分组',
      'group.parent': '所属固定分组',
      'group.backToFixed': '移出子分组（回到当前固定分组）',
      'group.fixedBadge': '内置',
      'group.sectionTitle': '来源与分组',
      'group.presetBadge': '来源',
      'create.noSubGroup': '不归子分组（直属当前固定分组）',
      'group.newShort': '新建分组',
      'group.reordered': '分组顺序已保存。',
      'group.dragHint': '拖动或按 ↑↓ 调整顺序',
      'group.moveHint': '移动分组「{name}」，方向键调整顺序',
      'group.expandAll': '全部展开',
      'group.collapseAll': '全部收起',
      'group.toggleAllHint': '一次展开或收起所有分组',
      'group.name': '分组名',
      'group.rename': '重命名',
      'group.renameTitle': '重命名分组',
      'group.createTitle': '新建分组',
      'group.delete': '删除分组',
      'group.deleteTitle': '删除分组「{name}」',
      'group.deleteBody': '组里的技能会回到「未分组」，技能本身不受影响。',
      'group.deleteSkills': '删除分组下所有技能',
      'group.deleteSkillsTitle': '删除分组「{name}」下所有技能',
      'group.deleteSkillsBody': '会把该分组下的 {count} 个技能全部移进回收站，随时可从回收站恢复。',
      'group.deletedSkills': '已把「{name}」的 {count} 个技能移进回收站。',
      'group.moveTo': '移动到分组',
      'skills.deleteSkill': '删除技能',
      'group.created': '已新建分组「{name}」。',
      'group.renamed': '已重命名为「{name}」。',
      'group.deleted': '已删除分组「{name}」。',
      'group.moved': '已移动「{name}」。',
      'group.toggle': '启停分组「{name}」',
      'group.mixedHint': '组内部分技能是关的，点一下会全部打开',
      'group.switchedOn': '已打开「{name}」的 {count} 个技能。',
      'group.switchedOff': '已关闭「{name}」的 {count} 个技能。',
      'group.confirmOnTitle': '打开分组「{name}」',
      'group.confirmOnBody': '会逐个改写 {count} 个技能，恢复它们各自原来的调用方式。',
      'group.confirmOffTitle': '关闭分组「{name}」',
      'group.confirmOffBody': '会逐个改写 {count} 个技能的 SKILL.md，让 DSH 不再加载它们。中途失败会如实报告。',
      'group.switchOn': '全部打开',
      'group.switchOff': '全部关闭',
      'group.skipped': '（{count} 个被同名技能覆盖，已跳过）',
      'group.failedTitle': '失败的技能',
      'group.partial': '「{name}」改了 {count} 个，{failed} 个失败（{reason}）。',
      'skills.shadowed': '被覆盖',
      'skills.shadowedBy': '这个技能被同名技能覆盖，DSH 实际加载的是 {key}。改它不会有任何效果。',
      'skills.files': '附带文件',
      'detail.resources': '附带文件',
      'skills.openFolder': '打开目录',
      'skills.iterate': '让 Agent 迭代',
      'skills.iterateHint': '打开默认新会话并填入迭代修改提示词模板（不自动发送）',
      'skills.openFolderHint': '在系统文件管理器中打开本地技能目录',
      'skills.openedFolder': '已在文件管理器中打开：{path}',
      'skills.removed': '已把 {name} 移进回收站。',
      'skills.removeTitle': '移进回收站',
      'skills.removeBody': '它会被移出技能目录，随时可以从回收站恢复。',
      'skills.problems': '{count} 个目录读取失败',
      'skills.new': '+ 新建技能',
      'create.title': '新建技能',
      'create.name': '技能名',
      'create.nameHint': '小写字母、数字和短横线，例如 release-notes',
      'create.description': '一句话描述',
      'create.descriptionHint': '模型靠这句话判断什么时候该用它。',
      'create.root': '技能目录',
      'create.group': '归到分组',
      'create.groupHint': '想新建分组，用左栏的＋分组。',
      'skills.created': '已创建「{name}」。',
      'create.submit': '创建',
      'root.user-dsh': 'DSH 技能',
      'root.user-agents': '公共技能',
      'root.third-claude': 'Claude Code',
      'root.third-codex': 'Codex',
      'root.third-workbuddy': 'WorkBuddy',
      'root.third-zcode': 'ZCode',
      'root.third-cursor': 'Cursor',
      'root.third-trae': 'Trae',
      'root.third-windsurf': 'Windsurf',
      'root.ws-dsh': '工作区 (.dsh)',
      'root.ws-agents': '工作区 (.agents)',
      'root.custom': '自定义 {name}',
      'invocation.label': '调用方式',
      'invocation.both': '模型自动 + 斜杠命令',
      'invocation.slash': '仅斜杠命令',
      'invocation.model': '仅模型自动',
      'invocation.off': '都不启用',
      'invocation.bothHint': '模型需要时会自己加载；你也可以在输入框打 /{name} 主动调用。',
      'invocation.slashHint': '模型不会自己加载；只有你在输入框打 /{name} 时才用。',
      'invocation.modelHint': '模型需要时会自己加载；但斜杠命令列表里没有它，打 /{name} 也调不到。',
      'invocation.offHint': '模型不加载，斜杠命令也没有，这个技能等于暂时停用。',
      'invocation.bothShort': '自动 + 斜杠',
      'invocation.slashShort': '仅斜杠',
      'invocation.modelShort': '仅模型自动',
      'invocation.offShort': '已关闭',
      'editor.title': '编辑 {name}',
      'versions.title': '版本历史',
      'versions.empty': '还没有留存版本，第一次修改后会出现。',
      'versions.current': '当前',
      'versions.restore': '恢复这一版',
      'versions.compareTitle': '与 {time} 的版本对比',
      'trash.title': '回收站',
      'trash.body': '删掉的技能还在磁盘上，可以放回去，也可以在这里彻底删除。',
      'trash.emptyTitle': '回收站是空的',
      'trash.emptyBody': '删除技能后，它会出现在这里。',
      'trash.empty': '清空回收站',
      'trash.restoreHint': '回到它原来的位置',
      'trash.purge': '彻底删除',
      'trash.purgeTitle': '彻底删除 {name}',
      'trash.purgeBody': '这一步无法撤销。',
      'trash.confirmName': '输入技能名 {name} 以确认',
      'trash.clearTitle': '清空回收站（{count} 项）',
      'trash.clearBody': '里面的技能会被永久删除，无法恢复。',
      'trash.restored': '已恢复 {name}。',
      'trash.purged': '已彻底删除 {name}。',
      'trash.emptied': '已清空 {count} 项。',
      'trash.meta': '{time} · {size}',
      'trash.file': '单文件',
      'trash.bundle': '目录',
      'time.justNow': '刚刚',
      'time.minutes': '{count} 分钟前',
      'time.hours': '{count} 小时前',
      'time.days': '{count} 天前',
      'diff.empty': '这一版没有内容变化。',
      'editor.discard': '有未保存的修改，确定关闭吗？',
      'saved.skill': '已保存。',
      'saved.invocation': '调用方式已更新。',
      'saved.version': '已恢复到这一版。',
      'saved.toggle': '开关已更新。',
      'loadFailed': '读取失败',
      'retry': '重试',
      'ws.add': '添加工作区',
      'ws.addTitle': '添加工作区目录',
      'ws.path': '工作区本地路径',
      'ws.pathHint': '例如 E:\\Projects\\my-app，将自动扫描其下的 .dsh/skills 与 .agents/skills。',
      'ws.added': '已添加工作区「{path}」。',
      'ws.remove': '从列表移除工作区',
      'ws.removed': '已移除工作区「{name}」（本地文件不受影响）。',
      'ws.search': '搜索工作区技能',
      'ws.noMatch': '没有匹配的工作区技能。',
      'ws.empty': '暂未识别到工作区',
      'ws.emptyBody': '打开项目或手动添加工作区路径后，即可按工作区分组管理项目技能。',
      'ws.select': '选一个工作区技能',
      'ws.selectBody': '从左侧选择任意工作区下的技能查看详情，或从全局技能导入副本。',
      'ws.noSkills': '暂无技能',
      'ws.importGlobal': '从全局导入',
      'ws.importTitle': '从全局技能导入到「{name}」',
      'ws.importNote': '说明：导入会复制一份独立副本到当前工作区（.dsh/skills/），以便你根据当前项目需求自定义改动，不会影响原全局技能。',
      'ws.importSubmit': '导入所选（{count}）',
      'ws.imported': '已导入 {count} 个技能副本到「{name}」。',
      'ws.importedSkipped': '已导入 {count} 个技能副本，跳过 {skipped} 个同名技能。',
      'ws.searchGlobal': '搜索全局技能',
      'ws.alreadyExists': '已存在',
      'ws.agentCreate': '让 Agent 创建',
      'ws.agentCreateHint': '在当前工作区开启新会话并填入创建提示词模板（不自动发送）',
    }

    const en = {
      'panel': 'Skill library',
      'panel.label': 'Skill library',
      'panel.settings': 'Plugin settings',
      'panel.settingsUnavailable': 'The plugin page is unavailable; open it from Plugins.',
      'picker.open': 'Pick a skill',
      'picker.title': 'Pick a skill',
      'picker.search': 'Search skills',
      'picker.empty': 'No skill can be invoked by hand (all are off or model-only).',
      'picker.manage': 'Manage skills…',
      'setting.composer': 'Skill button beside the composer',
      'setting.composerHint': 'Shows a button left of the composer that picks a skill directly instead of typing the slash command. Off means only /name works.',
      'setting.failed': 'Could not save; try again.',
      'page.title': 'Skill library',
      'page.description': 'Manage local skills: switch visibility, choose how each is invoked, edit the file, and restore what you removed.',
      'tab.skills': 'Global skills',
      'tab.workspace': 'Workspace skills',
      'tab.plugin': 'Plugin skills',
      'tab.trash': 'Trash',
      'plugin.title': 'Plugin skills',
      'plugin.body': 'These ship inside the installed plugins and belong to them. This page only reads them: no editing, no deleting, no trash. A plugin update updates them.',
      'plugin.empty': 'No plugin ships a skill',
      'plugin.emptyBody': 'None of the plugins installed in this profile bundle a skill.',
      'plugin.count': '{count} skills',
      'plugin.version': 'v{version}',
      'plugin.loaded': 'Loaded',
      'plugin.loadedHint': 'The model can use it right now.',
      'plugin.scoped': 'Mode-scoped',
      'plugin.scopedHint': 'The plugin registers this skill, but only inside its own mode (writing mode, for example), so the current conversation does not see it.',
      'plugin.unregistered': 'Not registered',
      'plugin.unregisteredHint': 'The file ships in the package, but the plugin never registers it, so the model cannot see it.',
      'plugin.readonly': 'Read-only',
      'plugin.search': 'Search plugin skills',
      'plugin.noMatch': 'No plugin skill matches',
      'plugin.package': 'Plugin',
      'plugin.path': 'File',
      'plugin.bytes': 'Size',
      'plugin.updated': 'Updated',
      'plugin.invocation': 'Invocation',
      'plugin.status': 'Status',
      'plugin.noContent': '(this file has no body)',
      'plugin.catalogError': 'The skill registry is unavailable ({reason}); the statuses below are inferred from disk.',
      'translate.short': 'Summary',
      'translate.run': 'Translate',
      'translate.working': 'Translating…',
      'translate.show': 'Show translation',
      'translate.hide': 'Show original',
      'translate.note': 'Translated by the DSH translation service; the original is always kept.',
      'plugin.select': 'Pick a plugin skill',
      'plugin.selectBody': 'The left column lists every bundled skill by plugin; open one to read its content and load status.',
      'common.loading': 'Loading…',
      'common.save': 'Save',
      'common.saving': 'Saving…',
      'common.cancel': 'Cancel',
      'common.close': 'Close',
      'common.edit': 'Edit',
      'common.more': 'More',
      'common.refresh': 'Refresh',
      'common.delete': 'Delete',
      'common.restore': 'Restore',
      'common.compare': 'Compare',
      'skills.search': 'Search skills',
      'skills.noMatch': 'No skill matches.',
      'skills.empty': 'No skills yet',
      'skills.emptyBody': 'Put a SKILL.md under a DSH skill root and it appears here.',
      'skills.select': 'Choose a skill',
      'skills.selectBody': 'Pick one on the left to see its content and settings.',
      'skills.use': 'Use',
      'skills.useHint': 'Put /{name} in the composer',
      'skills.toggle': 'Switch {name}',
      'group.ungrouped': 'Ungrouped',
      'group.new': 'New group',
      'group.newSub': 'New subgroup',
      'group.parent': 'Fixed group',
      'group.backToFixed': 'Remove from subgroup',
      'group.fixedBadge': 'Built-in',
      'group.sectionTitle': 'Sources & Groups',
      'group.presetBadge': 'Tool',
      'create.noSubGroup': 'None (directly in fixed group)',
      'group.newShort': '+ Group',
      'group.reordered': 'Group order saved.',
      'group.dragHint': 'Drag, or press the arrow keys to reorder',
      'group.moveHint': 'Move group "{name}"; arrow keys reorder',
      'group.expandAll': 'Expand all',
      'group.collapseAll': 'Collapse all',
      'group.toggleAllHint': 'Open or close every group at once',
      'group.name': 'Group name',
      'group.rename': 'Rename',
      'group.renameTitle': 'Rename group',
      'group.createTitle': 'New group',
      'group.delete': 'Delete group',
      'group.deleteTitle': 'Delete group "{name}"',
      'group.deleteBody': 'Its skills return to Ungrouped; the skills themselves are untouched.',
      'group.deleteSkills': 'Delete all skills in group',
      'group.deleteSkillsTitle': 'Delete all skills in "{name}"',
      'group.deleteSkillsBody': 'Moves all {count} skills in this group to the trash; they remain restorable.',
      'group.deletedSkills': 'Moved {count} skills in "{name}" to the trash.',
      'group.moveTo': 'Move to group',
      'skills.deleteSkill': 'Delete skill',
      'group.created': 'Group "{name}" created.',
      'group.renamed': 'Renamed to "{name}".',
      'group.deleted': 'Group "{name}" deleted.',
      'group.moved': '"{name}" moved.',
      'group.toggle': 'Switch group "{name}"',
      'group.mixedHint': 'Some skills in this group are off; one click turns them all on',
      'group.switchedOn': 'Turned on {count} skills in "{name}".',
      'group.switchedOff': 'Turned off {count} skills in "{name}".',
      'group.confirmOffTitle': 'Turn off group "{name}"',
      'group.confirmOffBody': 'Rewrites the SKILL.md of {count} skills so DSH stops loading them. A partial run is reported honestly.',
      'group.confirmOnTitle': 'Turn on group "{name}"',
      'group.confirmOnBody': 'Rewrites {count} skills, restoring each one to its own invocation mode.',
      'group.switchOn': 'Turn all on',
      'group.switchOff': 'Turn all off',
      'group.skipped': '({count} skipped: shadowed by a same-named skill)',
      'group.failedTitle': 'Skills that failed',
      'group.partial': '"{name}": {count} changed, {failed} failed ({reason}).',
      'skills.shadowed': 'Shadowed',
      'skills.shadowedBy': 'A same-named skill shadows this one; DSH loads {key}. Editing this file changes nothing.',
      'skills.files': 'Files',
      'detail.resources': 'Files',
      'skills.openFolder': 'Open folder',
      'skills.iterate': 'Iterate with Agent',
      'skills.iterateHint': 'Open a new session with an iteration prompt template (not auto-sent)',
      'skills.openFolderHint': 'Open local skill folder in file explorer',
      'skills.openedFolder': 'Opened in file explorer: {path}',
      'skills.removed': '{name} moved to the trash.',
      'skills.removeTitle': 'Move to the trash',
      'skills.removeBody': 'It leaves the skill folder and stays restorable from the trash.',
      'skills.problems': '{count} folders failed to read',
      'skills.new': 'New skill',
      'create.title': 'New skill',
      'create.name': 'Name',
      'create.nameHint': 'lowercase letters, digits and hyphens, e.g. release-notes',
      'create.description': 'One-line description',
      'create.descriptionHint': 'The model routes on this sentence.',
      'create.root': 'Skill folder',
      'create.group': 'Group',
      'create.groupHint': 'To make a new group, use + Group in the left column.',
      'skills.created': 'Created {name}.',
      'create.submit': 'Create',
      'root.user-dsh': 'User skills',
      'root.user-agents': 'Shared agents',
      'root.third-claude': 'Claude Code',
      'root.third-codex': 'Codex',
      'root.third-workbuddy': 'WorkBuddy',
      'root.third-zcode': 'ZCode',
      'root.third-cursor': 'Cursor',
      'root.third-trae': 'Trae',
      'root.third-windsurf': 'Windsurf',
      'root.ws-dsh': 'Workspace (.dsh)',
      'root.ws-agents': 'Workspace (.agents)',
      'root.custom': 'Custom {name}',
      'invocation.label': 'Invocation',
      'invocation.both': 'Model auto + slash command',
      'invocation.slash': 'Slash command only',
      'invocation.model': 'Model auto only',
      'invocation.off': 'Neither',
      'invocation.bothHint': 'The model loads it when needed; you can also type /{name} in the composer.',
      'invocation.slashHint': 'The model never loads it on its own; only typing /{name} in the composer uses it.',
      'invocation.modelHint': 'The model loads it when needed, but it is absent from the slash-command list, so /{name} will not work.',
      'invocation.offHint': 'The model does not load it and no slash command exists: the skill is paused.',
      'invocation.bothShort': 'Auto + slash',
      'invocation.slashShort': 'Slash only',
      'invocation.modelShort': 'Model only',
      'invocation.offShort': 'Off',
      'editor.title': 'Edit {name}',
      'versions.title': 'Versions',
      'versions.empty': 'No version is kept until the first edit.',
      'versions.current': 'Current',
      'versions.restore': 'Restore',
      'versions.compareTitle': 'Compared with {time}',
      'trash.title': 'Trash',
      'trash.body': 'Removed skills stay on disk: put one back, or delete it for good here.',
      'trash.emptyTitle': 'The trash is empty',
      'trash.emptyBody': 'Removed skills appear here.',
      'trash.empty': 'Empty the trash',
      'trash.restoreHint': 'Back to where it came from',
      'trash.purge': 'Delete for good',
      'trash.purgeTitle': 'Delete {name} for good',
      'trash.purgeBody': 'This cannot be undone.',
      'trash.confirmName': 'Type {name} to confirm',
      'trash.clearTitle': 'Empty the trash ({count})',
      'trash.clearBody': 'Its skills are deleted permanently.',
      'trash.restored': '{name} restored.',
      'trash.purged': '{name} deleted.',
      'trash.emptied': '{count} removed.',
      'trash.meta': '{time} · {size}',
      'trash.file': 'file',
      'trash.bundle': 'folder',
      'time.justNow': 'just now',
      'time.minutes': '{count} min ago',
      'time.hours': '{count} h ago',
      'time.days': '{count} d ago',
      'diff.empty': 'This version has no content change.',
      'editor.discard': 'Discard the unsaved changes?',
      'saved.skill': 'Saved.',
      'saved.invocation': 'Invocation updated.',
      'saved.version': 'Version restored.',
      'saved.toggle': 'Switch updated.',
      'loadFailed': 'Could not read',
      'retry': 'Retry',
      'ws.add': '+ Workspace',
      'ws.addTitle': 'Add workspace directory',
      'ws.path': 'Local workspace path',
      'ws.pathHint': 'Scans .dsh/skills and .agents/skills under this directory.',
      'ws.added': 'Workspace "{path}" added.',
      'ws.remove': 'Remove workspace from list',
      'ws.removed': 'Workspace "{name}" removed (files untouched).',
      'ws.search': 'Search workspace skills',
      'ws.noMatch': 'No matching workspace skill.',
      'ws.empty': 'No workspaces detected',
      'ws.emptyBody': 'Add a project workspace path to manage project-scoped skills.',
      'ws.select': 'Choose a workspace skill',
      'ws.selectBody': 'Pick a skill on the left, import copies from global skills, or ask Agent to create one.',
      'ws.noSkills': 'No skills in this workspace yet.',
      'ws.importGlobal': 'Import from global',
      'ws.importTitle': 'Import global skills into "{name}"',
      'ws.importNote': 'Note: Importing creates an independent copy in this workspace (.dsh/skills/) so you can customize it for this project without changing global skills.',
      'ws.importSubmit': 'Import ({count})',
      'ws.imported': 'Imported {count} skill copies into "{name}".',
      'ws.importedSkipped': 'Imported {count} copies, skipped {skipped} existing.',
      'ws.searchGlobal': 'Search global skills',
      'ws.alreadyExists': 'Exists',
      'ws.agentCreate': 'Create with Agent',
      'ws.agentCreateHint': 'Open a new session in this workspace with a creation prompt template (not auto-sent)',
    }

    function makeT(dictionary) {
      return (key, params) => {
        const text = dictionary[key] ?? key
        if (params === undefined) return text
        return text.replace(/\{(\w+)\}/gu, (match, name) => (name in params ? String(params[name]) : match))
      }
    }

    /* ------------------------------------------------------------------- api */

    async function request(path, options) {
      const response = await fetch(`${API}${path}`, {
        ...options,
        headers: { accept: 'application/json', ...(options?.body === undefined ? {} : { 'content-type': 'application/json' }) },
      })
      let payload
      try {
        payload = await response.json()
      } catch {
        throw new Error(`HTTP ${response.status}`)
      }
      if (!response.ok) throw new Error(payload?.error ?? `HTTP ${response.status}`)
      return payload
    }

    const api = {
      catalog: () => request('/catalog'),
      skill: (key) => request(`/skill?key=${encodeURIComponent(key)}`),
      pluginSkills: () => request('/plugin-skills'),
      pluginSkill: (key) => request(`/plugin-skills/skill?key=${encodeURIComponent(key)}`),
      openFolder: (input) => request('/open-folder', { method: 'POST', body: JSON.stringify(input) }),
      translate: (input) => request('/translate', { method: 'POST', body: JSON.stringify(input) }),
      trash: () => request('/trash'),
      version: (key, id) => request(`/version?key=${encodeURIComponent(key)}&id=${encodeURIComponent(id)}`),
      save: (input) => request('/skill/save', { method: 'POST', body: JSON.stringify(input) }),
      invocation: (input) => request('/skill/invocation', { method: 'POST', body: JSON.stringify(input) }),
      remove: (input) => request('/skill/delete', { method: 'POST', body: JSON.stringify(input) }),
      create: (input) => request('/skill/create', { method: 'POST', body: JSON.stringify(input) }),
      restoreVersion: (input) => request('/version/restore', { method: 'POST', body: JSON.stringify(input) }),
      restoreTrash: (input) => request('/trash/restore', { method: 'POST', body: JSON.stringify(input) }),
      purgeTrash: (input) => request('/trash/purge', { method: 'POST', body: JSON.stringify(input) }),
      emptyTrash: () => request('/trash/empty', { method: 'POST', body: '{}' }),
      createGroup: (input) => request('/groups/create', { method: 'POST', body: JSON.stringify(input) }),
      renameGroup: (input) => request('/groups/rename', { method: 'POST', body: JSON.stringify(input) }),
      deleteGroup: (input) => request('/groups/delete', { method: 'POST', body: JSON.stringify(input) }),
      assignGroup: (input) => request('/groups/assign', { method: 'POST', body: JSON.stringify(input) }),
      groupInvocation: (input) => request('/groups/invocation', { method: 'POST', body: JSON.stringify(input) }),
      reorderGroups: (ids) => request('/groups/reorder', { method: 'POST', body: JSON.stringify({ ids }) }),
      deleteGroupSkills: (input) => request('/groups/delete-skills', { method: 'POST', body: JSON.stringify(input) }),
      workspaces: () => request('/workspaces'),
      addWorkspace: (input) => request('/workspaces/add', { method: 'POST', body: JSON.stringify(input) }),
      removeWorkspace: (input) => request('/workspaces/remove', { method: 'POST', body: JSON.stringify(input) }),
      importToWorkspace: (input) => request('/workspaces/import', { method: 'POST', body: JSON.stringify(input) }),
      workspaceInvocation: (input) => request('/workspaces/invocation', { method: 'POST', body: JSON.stringify(input) }),
      settings: () => request('/settings'),
      settingsSave: (input) => request('/settings', { method: 'POST', body: JSON.stringify(input) }),
    }

    /* ---------------------------------------------------------------- shared */

    function errorText(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function stamp(iso) {
      if (iso === undefined) return ''
      const date = new Date(iso)
      return Number.isNaN(date.getTime())
        ? ''
        : date.toLocaleString(undefined, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    }

    function size(bytes) {
      if (typeof bytes !== 'number') return ''
      if (bytes < 1024) return `${bytes} B`
      return bytes < 1048576 ? `${Math.round(bytes / 1024)} KiB` : `${(bytes / 1048576).toFixed(1)} MiB`
    }

    function relative(t, iso) {
      if (iso === undefined) return '—'
      const time = Date.parse(iso)
      if (!Number.isFinite(time)) return '—'
      const seconds = Math.max(0, Math.round((Date.now() - time) / 1000))
      if (seconds < 60) return t('time.justNow')
      if (seconds < 3600) return t('time.minutes', { count: Math.floor(seconds / 60) })
      if (seconds < 86400) return t('time.hours', { count: Math.floor(seconds / 3600) })
      if (seconds < 604800) return t('time.days', { count: Math.floor(seconds / 86400) })
      return new Date(time).toLocaleDateString()
    }

    /**
     * The language a translation should arrive in.
     *
     * Read from the dictionary the page is already rendering rather than from a
     * prop: `locale` on the slots names the dictionary namespace, not a language
     * code. A reader on the Chinese page wants the English skill text in
     * Chinese, so the page's own language IS the target.
     */
    function targetOf(t) {
      return /[\u4e00-\u9fff]/u.test(t('translate.run')) ? 'zh' : 'en'
    }

    function invocationOf(invocation) {
      if (invocation.modelInvocable && invocation.userInvocable) return 'both'
      if (invocation.userInvocable) return 'slash'
      return invocation.modelInvocable ? 'model' : 'off'
    }

    function switchesOf(value) {
      return { modelInvocable: value === 'both' || value === 'model', userInvocable: value === 'both' || value === 'slash' }
    }

    /**
     * A root's display name, falling back to the configured folder name.
     *
     * `t` returns the key itself when a dictionary misses, and extra roots are
     * configured rather than built in, so the fallback is the id cleaned up.
     */
    function rootLabel(t, kind) {
      const key = `root.${kind}`
      const text = t(key)
      return text === key ? t('root.custom', { name: kind.replace(/^custom-/u, '') }) : text
    }

    /* -------------------------------------------------------------- markdown */

    /** Inline spans: `code`, **strong**, *emphasis*, [text](url). */
    function inline(text, keyPrefix) {
      const nodes = []
      const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/gu
      let cursor = 0
      let index = 0
      for (const match of text.matchAll(pattern)) {
        if (match.index > cursor) nodes.push(text.slice(cursor, match.index))
        const token = match[0]
        const key = `${keyPrefix}-i${index++}`
        if (token.startsWith('`')) nodes.push(h('code', { key }, token.slice(1, -1)))
        else if (token.startsWith('**')) nodes.push(h('strong', { key }, token.slice(2, -2)))
        else if (token.startsWith('*')) nodes.push(h('em', { key }, token.slice(1, -1)))
        else {
          const link = /^\[([^\]]+)\]\(([^)]+)\)$/u.exec(token)
          nodes.push(h('a', { key, href: link?.[2], target: '_blank', rel: 'noreferrer' }, link?.[1] ?? token))
        }
        cursor = match.index + token.length
      }
      if (cursor < text.length) nodes.push(text.slice(cursor))
      return nodes
    }

    /**
     * A small Markdown reader: headings, fenced code, lists, quotes, tables,
     * rules and paragraphs. It is deliberately not a full CommonMark parser —
     * SKILL.md files are prose with headings, and a wrong nesting is better
     * than pulling a parser into the browser bundle.
     */
    function markdown(body) {
      const lines = body.replace(/\r\n/gu, '\n').split('\n')
      const blocks = []
      let index = 0
      let key = 0
      const nextKey = () => `b${key++}`
      while (index < lines.length) {
        const line = lines[index]
        if (line.trim() === '') { index += 1; continue }
        const fence = /^```(.*)$/u.exec(line)
        if (fence !== null) {
          const code = []
          index += 1
          while (index < lines.length && !/^```/u.test(lines[index])) { code.push(lines[index]); index += 1 }
          index += 1
          blocks.push(h('pre', { key: nextKey() }, h('code', null, code.join('\n'))))
          continue
        }
        const heading = /^(#{1,6})\s+(.*)$/u.exec(line)
        if (heading !== null) {
          const level = Math.min(heading[1].length, 4)
          blocks.push(h(`h${level}`, { key: nextKey() }, inline(heading[2], nextKey())))
          index += 1
          continue
        }
        if (/^(\s*)([-*_])(\s*\2){2,}\s*$/u.test(line)) {
          blocks.push(h('hr', { key: nextKey() }))
          index += 1
          continue
        }
        if (line.startsWith('>')) {
          const quote = []
          while (index < lines.length && lines[index].startsWith('>')) { quote.push(lines[index].replace(/^>\s?/u, '')); index += 1 }
          blocks.push(h('blockquote', { key: nextKey() }, markdown(quote.join('\n'))))
          continue
        }
        if (/^\s*[-*+]\s+/u.test(line) || /^\s*\d+[.)]\s+/u.test(line)) {
          const ordered = /^\s*\d+[.)]\s+/u.test(line)
          const items = []
          let itemIndex = 0
          while (index < lines.length && (/^\s*[-*+]\s+/u.test(lines[index]) || /^\s*\d+[.)]\s+/u.test(lines[index]))) {
            const text = lines[index].replace(/^\s*(?:[-*+]|\d+[.)])\s+/u, '')
            items.push(h('li', { key: `l${itemIndex++}` }, inline(text, nextKey())))
            index += 1
          }
          blocks.push(h(ordered ? 'ol' : 'ul', { key: nextKey() }, items))
          continue
        }
        if (line.includes('|') && /^\s*\|?[\s:|-]+\|[\s:|-]*$/u.test(lines[index + 1] ?? '')) {
          const cells = (row) => row.replace(/^\s*\|/u, '').replace(/\|\s*$/u, '').split('|').map((cell) => cell.trim())
          const head = cells(line)
          index += 2
          const rows = []
          while (index < lines.length && lines[index].includes('|') && lines[index].trim() !== '') {
            rows.push(cells(lines[index]))
            index += 1
          }
          blocks.push(h('table', { key: nextKey() },
            h('thead', null, h('tr', null, head.map((cell, cellIndex) => h('th', { key: `h${cellIndex}` }, inline(cell, nextKey()))))),
            h('tbody', null, rows.map((row, rowIndex) => h('tr', { key: `r${rowIndex}` }, row.map((cell, cellIndex) => h('td', { key: `c${cellIndex}` }, inline(cell, nextKey()))))))))
          continue
        }
        const paragraph = []
        while (index < lines.length && lines[index].trim() !== '' && !/^(#{1,6}\s|```|>)/u.test(lines[index])) {
          paragraph.push(lines[index])
          index += 1
        }
        blocks.push(h('p', { key: nextKey() }, inline(paragraph.join('\n'), nextKey())))
      }
      return blocks
    }

    /* ------------------------------------------------------------------- ui */

    function IconSearch() {
      return h('svg', { className: 'ssSearchIcon', viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', 'aria-hidden': 'true' },
        h('circle', { cx: 7, cy: 7, r: 4.5, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { d: 'm10.4 10.4 3.2 3.2', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }))
    }

    function IconEdit() {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M11.3 2.3a1.4 1.4 0 0 1 2 2L5.6 12l-2.9.7.7-2.9 7.9-7.5Z',
          stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round',
        }))
    }

    function IconTranslate() {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M2.2 4h7.2M5.8 2.2V4m1.8 0c-.4 2.4-2 4.6-4.4 6M4.2 6.5c.8 1.2 1.9 2.2 3.2 3', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' }),
        h('path', { d: 'm9.2 13.5 2.3-5.8 2.3 5.8m-3.8-1.8h3', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function IconFolder() {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M1.8 4.2A1.2 1.2 0 0 1 3 3h3l1.3 1.4H13a1.2 1.2 0 0 1 1.2 1.2v6.2A1.2 1.2 0 0 1 13 13H3a1.2 1.2 0 0 1-1.2-1.2V4.2Z',
          stroke: 'currentColor',
          strokeWidth: 1.25,
          strokeLinejoin: 'round',
        }))
    }

    function IconTrash() {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M2.5 4.2h11M6 4.2V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.2M4.2 4.2l.6 8.6a1.2 1.2 0 0 0 1.2 1.1h4a1.2 1.2 0 0 0 1.2-1.1l.6-8.6', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function IconSparkle() {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M8 1.8 9.5 6l4.2 1.5L9.5 9 8 13.2 6.5 9 2.3 7.5 6.5 6 8 1.8Z', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round' }))
    }

    function IconImport() {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M8 2.5v7.5m0 0-2.8-2.8M8 10l2.8-2.8M2.5 11.5v1.3A1.2 1.2 0 0 0 3.7 14h8.6a1.2 1.2 0 0 0 1.2-1.2v-1.3', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function IconFolderPlus() {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M1.8 4.2A1.2 1.2 0 0 1 3 3h3l1.3 1.4H13a1.2 1.2 0 0 1 1.2 1.2v6.2A1.2 1.2 0 0 1 13 13H3a1.2 1.2 0 0 1-1.2-1.2V4.2Z', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round' }),
        h('path', { d: 'M8 6.8v3.6M6.2 8.6h3.6', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' }))
    }

    function IconFixedGroup(props) {
      const id = props.id
      if (id === 'fixed:dsh') {
        return h('span', { className: 'ssFixedIcon', 'data-kind': id, 'aria-hidden': 'true' },
          h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none' },
            h('rect', { x: 1.8, y: 2.8, width: 12.4, height: 10.4, rx: 2, stroke: 'currentColor', strokeWidth: 1.25 }),
            h('path', { d: 'm4.8 6.4 2 1.6-2 1.6M8 9.8h3', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round' })))
      }
      if (id === 'fixed:shared') {
        return h('span', { className: 'ssFixedIcon', 'data-kind': id, 'aria-hidden': 'true' },
          h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none' },
            h('circle', { cx: 8, cy: 8, r: 5.8, stroke: 'currentColor', strokeWidth: 1.25 }),
            h('path', { d: 'M2.6 8h10.8M8 2.2c1.6 1.7 2.4 3.6 2.4 5.8S9.6 12.1 8 13.8M8 2.2C6.4 3.9 5.6 5.8 5.6 8s.8 4.1 2.4 5.8', stroke: 'currentColor', strokeWidth: 1.15 })))
      }
      return h('span', { className: 'ssFixedIcon', 'data-kind': id, 'aria-hidden': 'true' },
        h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none' },
          h('path', { d: 'M6.2 3.2a1.3 1.3 0 1 1 2.6 0h2.4a1 1 0 0 1 1 1v2.4a1.3 1.3 0 1 1 0 2.6v2.4a1 1 0 0 1-1 1H3.8a1 1 0 0 1-1-1V4.2a1 1 0 0 1 1-1h2.4Z', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round' })))
    }

    function Button(props) {
      return h('button', {
        type: 'button',
        className: 'ssButton',
        'data-variant': props.variant ?? 'outline',
        disabled: props.disabled === true,
        title: props.title,
        onClick: props.onClick,
      }, props.children)
    }

    function Switch(props) {
      return h('label', { className: 'ssSwitch', title: props.label },
        h('input', {
          type: 'checkbox',
          checked: props.checked,
          disabled: props.disabled === true,
          'aria-label': props.label,
          onChange: (event) => props.onChange(event.target.checked),
        }),
        h('span', null))
    }

    /**
     * A switch that can also say "partly on".
     *
     * `indeterminate` is a property, not an attribute, so it must be written to
     * the node after render. Without it a half-off group would draw as a plain
     * off switch and invite a click that turns everything on by surprise.
     */
    function IndeterminateSwitch(props) {
      const ref = useRef(null)
      useEffect(() => {
        if (ref.current !== null) ref.current.indeterminate = props.mixed === true
      }, [props.mixed, props.checked])
      return h('label', { className: 'ssSwitch', 'data-mixed': props.mixed === true ? '' : undefined, title: props.label },
        h('input', {
          ref,
          type: 'checkbox',
          checked: props.checked,
          disabled: props.disabled === true,
          'aria-label': props.label,
          onChange: (event) => props.onChange(event.target.checked),
        }),
        h('span', null))
    }

    function Tag(props) {
      return h('span', { className: 'ssTag', 'data-tone': props.tone ?? 'outline', title: props.title }, props.children)
    }

    function Spinner(props) {
      return h('span', { className: 'ssBusy' }, h('span', { className: 'ssSpinner', 'aria-hidden': 'true' }), props.label)
    }

    function Empty(props) {
      return h('div', { className: 'ssEmpty' },
        h('span', { className: 'ssEmptyGlyph', 'aria-hidden': 'true' }, props.glyph),
        h('p', { className: 'ssEmptyTitle' }, props.title),
        props.children === undefined ? null : h('p', { className: 'ssEmptyBody' }, props.children),
        props.action === undefined ? null : h('div', { className: 'ssEmptyActions' }, props.action))
    }

    function Field(props) {
      const id = React.useId()
      return h('div', { className: 'ssField' },
        h('label', { htmlFor: id }, props.label),
        props.children({ id }),
        props.hint === undefined ? null : h('small', null, props.hint))
    }

    function Modal(props) {
      useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') props.onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [props.onClose])
      return h('div', {
        className: 'ssModalMask',
        role: 'presentation',
        onMouseDown: (event) => { if (event.target === event.currentTarget) props.onClose() },
      }, h('div', {
        className: 'ssModal',
        'data-wide': props.wide === true ? '' : undefined,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': props.title,
      },
      h('header', { className: 'ssModalHead' },
        h('div', null,
          h('h3', null, props.title),
          props.description === undefined ? null : h('p', null, props.description)),
        h('button', { type: 'button', className: 'ssIconButton', 'aria-label': props.closeLabel ?? '×', onClick: props.onClose }, '×')),
      h('div', { className: 'ssModalBody' }, props.children),
      props.footer === undefined ? null : h('footer', { className: 'ssModalFoot' }, props.footer)))
    }

    /**
     * A menu that renders into `document.body`.
     *
     * The list and its group headings are scroll containers with clipped
     * overflow, so a menu rendered inside them is cut off — the control looks
     * clickable but nothing appears. Portalling to the body and positioning
     * against the trigger's viewport rect keeps the menu whole wherever the
     * list is scrolled to.
     */
    function MoreMenu(props) {
      const [open, setOpen] = useState(false)
      const [place, setPlace] = useState(null)
      const ref = useRef(null)

      /** Close and hand focus back to the trigger, for the keyboard path. */
      const closeAndRestore = useCallback(() => {
        setOpen(false)
        ref.current?.querySelector('button')?.focus()
      }, [])

      const measure = useCallback(() => {
        const trigger = ref.current?.firstChild
        if (trigger === undefined || trigger === null) return
        const box = trigger.getBoundingClientRect()
        const width = 168
        // Keep the menu on screen: flip above the trigger when it would fall
        // past the viewport's bottom, and clamp its right edge inward.
        const below = box.bottom + 4
        const flip = below + 8 + props.items.length * 30 > window.innerHeight
        setPlace({
          top: flip ? undefined : below,
          bottom: flip ? window.innerHeight - box.top + 4 : undefined,
          left: Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8)),
          width,
        })
      }, [props.items.length])

      useEffect(() => {
        if (!open) return undefined
        measure()
        const close = (event) => {
          if (ref.current !== null && ref.current.contains(event.target)) return
          // closest exists only on Elements; a text node or the document has none.
          if (event.target instanceof Element && event.target.closest('.ssMenuPortal') !== null) return
          setOpen(false)
          setPlace(null)
        }
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          // A keyboard reader who closes the menu lands back on its trigger,
          // not at the document start.
          closeAndRestore()
        }
        // A scrolling list moves the trigger, so the menu follows or closes;
        // following is cheaper than closing on every wheel tick.
        const onMove = () => measure()
        window.addEventListener('mousedown', close)
        window.addEventListener('keydown', onKey)
        window.addEventListener('resize', onMove)
        window.addEventListener('scroll', onMove, true)
        return () => {
          window.removeEventListener('mousedown', close)
          window.removeEventListener('keydown', onKey)
          window.removeEventListener('resize', onMove)
          window.removeEventListener('scroll', onMove, true)
        }
      }, [open, measure, closeAndRestore])


      if (props.items.length === 0) return null

      /**
       * Move the highlight with the arrow keys and keep it inside the menu.
       *
       * A menu opened from the keyboard must be operable from the keyboard:
       * the trigger focuses the first item, arrows wrap, Escape closes and
       * returns focus to the trigger so the reader is not dropped at the top
       * of the page.
       */
      const move = (step) => {
        const nodes = Array.from(document.querySelectorAll('.ssMenuPortal [role="menuitem"]:not(:disabled)'))
        if (nodes.length === 0) return
        const index = nodes.indexOf(document.activeElement)
        const next = index === -1 ? (step > 0 ? 0 : nodes.length - 1) : (index + step + nodes.length) % nodes.length
        nodes[next].focus()
      }

      useEffect(() => {
        if (!open) return undefined
        // Focus after the portal commits, so the node exists. A host without
        // animation frames still gets a working menu, just without the move.
        if (typeof requestAnimationFrame !== 'function') return undefined
        const frame = requestAnimationFrame(() => {
          const first = document.querySelector('.ssMenuPortal [role="menuitem"]:not(:disabled)')
          first?.focus?.()
        })
        return () => cancelAnimationFrame(frame)
      }, [open])

      const menu = open
        ? createPortal(h('div', {
          className: 'ssMenu ssMenuPortal',
          role: 'menu',
          style: place === null
            // Before the first measurement the menu is already in the tree but
            // hidden: a measurement that cannot run (no layout, a detached
            // trigger) must not make the menu unopenable.
            ? { position: 'fixed', visibility: 'hidden', top: '0px', left: '0px', width: '168px' }
            : {
              position: 'fixed',
              top: place.top === undefined ? undefined : `${place.top}px`,
              bottom: place.bottom === undefined ? undefined : `${place.bottom}px`,
              left: `${place.left}px`,
              width: `${place.width}px`,
            },
          onKeyDown: (event) => {
            if (event.key === 'ArrowDown') { event.preventDefault(); move(1) }
            else if (event.key === 'ArrowUp') { event.preventDefault(); move(-1) }
            else if (event.key === 'Tab') { event.preventDefault() }
          },
        }, props.items.map((item) => h('button', {
          key: item.id,
          type: 'button',
          role: 'menuitem',
          tabIndex: -1,
          'data-danger': item.danger === true ? '' : undefined,
          disabled: item.disabled === true,
          onClick: () => { setOpen(false); props.onSelect(item.id) },
        }, item.label))), document.body)
        : null

      return h('span', { className: 'ssMenuAnchor', ref },
        h('button', {
          type: 'button',
          className: 'ssIconButton',
          'aria-label': props.label,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          onClick: () => setOpen((value) => !value),
        }, h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'currentColor', 'aria-hidden': 'true' },
          h('circle', { cx: 3.2, cy: 8, r: 1.15 }),
          h('circle', { cx: 8, cy: 8, r: 1.15 }),
          h('circle', { cx: 12.8, cy: 8, r: 1.15 }))),
        menu)
    }


    /** Right-click context menu portalled to `document.body`. */
    function ContextMenu(props) {
      const ref = useRef(null)
      useEffect(() => {
        const close = (event) => {
          if (ref.current !== null && ref.current.contains(event.target)) return
          props.onClose()
        }
        const onKey = (event) => {
          if (event.key === 'Escape') props.onClose()
        }
        window.addEventListener('mousedown', close)
        window.addEventListener('keydown', onKey)
        window.addEventListener('scroll', props.onClose, true)
        window.addEventListener('resize', props.onClose)
        return () => {
          window.removeEventListener('mousedown', close)
          window.removeEventListener('keydown', onKey)
          window.removeEventListener('scroll', props.onClose, true)
          window.removeEventListener('resize', props.onClose)
        }
      }, [props.onClose])

      const width = 188
      const estHeight = Math.max(44, props.items.length * 32 + 12)
      const left = Math.max(8, Math.min(props.x, (window.innerWidth || 1280) - width - 8))
      const top = Math.max(8, Math.min(props.y, (window.innerHeight || 800) - estHeight - 8))

      return createPortal(h('div', {
        ref,
        className: 'ssMenu ssMenuPortal',
        role: 'menu',
        style: { position: 'fixed', top: `${top}px`, left: `${left}px`, width: `${width}px` },
      }, props.items.map((item, idx) => {
        if (item.divider === true) return h('div', { key: `d-${idx}`, className: 'ssMenuDivider', role: 'separator' })
        if (item.labelOnly === true) return h('div', { key: `l-${idx}`, className: 'ssMenuLabel' }, item.label)
        return h('button', {
          key: item.id,
          type: 'button',
          role: 'menuitem',
          'data-danger': item.danger === true ? '' : undefined,
          disabled: item.disabled === true,
          onClick: () => { props.onClose(); props.onSelect(item.id) },
        }, item.label)
      })), document.body)
    }

    function Confirm(props) {
      return h(Modal, {
        title: props.title,
        description: props.body,
        onClose: props.onClose,
        closeLabel: '×',
        footer: [
          h(Button, { key: 'cancel', variant: 'ghost', onClick: props.onClose, disabled: props.busy === true }, props.cancelLabel),
          h(Button, { key: 'ok', variant: props.danger === true ? 'danger' : 'primary', onClick: props.onConfirm, disabled: props.busy === true }, props.confirmLabel),
        ],
      })
    }

    /* --------------------------------------------------------------- the page */

    function SkillStudio(props) {
      const t = props.t
      const [tab, setTab] = useState('skills')
      const [catalog, setCatalog] = useState(null)
      const [workspacesData, setWorkspacesData] = useState(null)
      const [trash, setTrash] = useState(null)
      const [pluginSkills, setPluginSkills] = useState(null)
      const [pluginError, setPluginError] = useState(null)
      const [selected, setSelected] = useState(undefined)
      const [wsSelected, setWsSelected] = useState(undefined)
      const [query, setQuery] = useState('')
      const [wsQuery, setWsQuery] = useState('')
      const [expandedGroups, setExpandedGroups] = useState(() => new Set(['fixed:dsh']))
      const [expandedWs, setExpandedWs] = useState(() => new Set())
      const [seededWs, setSeededWs] = useState(false)
      const [revision, setRevision] = useState(0)
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [creating, setCreating] = useState(false)
      const [focusSkill, setFocusSkill] = useState(undefined)
      const [groupDialog, setGroupDialog] = useState(null)
      const [groupBusy, setGroupBusy] = useState({})
      const [groupConfirm, setGroupConfirm] = useState(null)
      const [skillDelete, setSkillDelete] = useState(null)
      const [skillDeleteBusy, setSkillDeleteBusy] = useState(false)
      const [drag, setDrag] = useState(null)
      const [wsAddOpen, setWsAddOpen] = useState(false)
      const [wsImportTarget, setWsImportTarget] = useState(null)

      const refresh = useCallback(() => setRevision((value) => value + 1), [])
      const lastFocusRef = useRef(0)
      useEffect(() => {
        const onFocus = () => {
          const now = Date.now()
          if (now - lastFocusRef.current < 3000) return
          lastFocusRef.current = now
          setRevision((value) => value + 1)
        }
        window.addEventListener('focus', onFocus)
        return () => window.removeEventListener('focus', onFocus)
      }, [])
      const [errorDetail, setErrorDetail] = useState(null)
      const fail = useCallback((reason, detail) => {
        setError(errorText(reason))
        setErrorDetail(Array.isArray(detail) ? detail : null)
        setNotice(null)
      }, [])
      const done = useCallback((text) => { setNotice(text); setError(null) }, [])

      const openSettings = useCallback(() => {
        try {
          props.openSettings?.()
        } catch {
          fail(t('panel.settingsUnavailable'))
        }
      }, [props, fail, t])

      useEffect(() => {
        let active = true
        api.catalog().then((value) => {
          if (!active) return
          setCatalog(value)
          setSelected((current) => (current !== undefined && value.skills.some((skill) => skill.key === current)
            ? current
            : value.skills[0]?.key))
        }).catch((reason) => { if (active) fail(reason) })
        return () => { active = false }
      }, [revision, fail])

      useEffect(() => {
        let active = true
        api.workspaces().then((value) => {
          if (!active) return
          setWorkspacesData(value)
          const allWsSkills = (value?.workspaces ?? []).flatMap((ws) => ws.skills ?? [])
          setWsSelected((current) => (current !== undefined && allWsSkills.some((s) => s.key === current)
            ? current
            : allWsSkills[0]?.key))
          if (!seededWs && (value?.workspaces ?? []).length > 0) {
            setSeededWs(true)
            setExpandedWs(new Set([value.workspaces[0].id]))
          }
        }).catch(() => {
          if (active) setWorkspacesData({ workspaces: [] })
        })
        return () => { active = false }
      }, [revision, seededWs])

      useEffect(() => {
        let active = true
        api.trash().then((value) => { if (active) setTrash(value.entries) }).catch((reason) => { if (active) fail(reason) })
        return () => { active = false }
      }, [revision, fail])

      useEffect(() => {
        let active = true
        api.pluginSkills().then((value) => {
          if (!active) return
          setPluginSkills(value)
          setPluginError(null)
        }).catch((reason) => {
          if (!active) return
          setPluginSkills({ plugins: [], skills: [], catalogError: errorText(reason) })
          setPluginError(errorText(reason))
        })
        return () => { active = false }
      }, [revision])

      useEffect(() => {
        if (notice === null) return undefined
        const timer = setTimeout(() => setNotice(null), 5000)
        return () => clearTimeout(timer)
      }, [notice])

      useEffect(() => {
        if (focusSkill === undefined) return
        setSelected(focusSkill)
        setFocusSkill(undefined)
      }, [focusSkill])

      const useSkill = useCallback((name) => {
        requestSkillUse(name)
        try { props.selectPanel?.(null) } catch { /* ignore */ }
      }, [props])

      const iterateSkill = useCallback((skill) => {
        const prompt = `请帮我迭代修改技能「${skill.name}」（路径：${skill.path}），我的需求是：`
        if (typeof props.openNewSessionWithDraft === 'function') {
          props.openNewSessionWithDraft(prompt, skill.workspace)
        } else {
          requestComposerDraft(prompt)
          try { props.selectPanel?.(null) } catch { /* ignore */ }
        }
      }, [props])

      const createWorkspaceSkillWithAgent = useCallback((ws) => {
        const prompt = `请在当前工作区（${ws.path}）为我创建一个项目技能，我的需求是：`
        if (typeof props.openNewSessionWithDraft === 'function') {
          props.openNewSessionWithDraft(prompt, ws.path)
        } else {
          requestComposerDraft(prompt)
          try { props.selectPanel?.(null) } catch { /* ignore */ }
        }
      }, [props])

      const setGroupOn = useCallback(async (group, on) => {
        setGroupBusy((current) => ({ ...current, [group.id]: true }))
        try {
          const result = group.workspacePath
            ? await api.workspaceInvocation({ workspace: group.workspacePath, on })
            : await api.groupInvocation({ id: group.id, on })
          const changed = result.changed ?? 0
          const failed = result.failed ?? []
          const skipped = result.skipped ?? []
          const note = skipped.length === 0 ? '' : ` ${t('group.skipped', { count: skipped.length })}`
          if (failed.length === 0) {
            done(t(on ? 'group.switchedOn' : 'group.switchedOff', { name: group.name, count: changed }) + note)
          } else {
            fail(t('group.partial', {
              name: group.name,
              count: changed,
              failed: failed.length,
              reason: failed.slice(0, 3).map((item) => item.name).join('、') + (failed.length > 3 ? ' 等' : ''),
            }) + note, failed)
          }
          refresh()
        } catch (err) {
          fail(err)
        } finally {
          setGroupBusy((current) => {
            const next = { ...current }
            delete next[group.id]
            return next
          })
        }
      }, [refresh, done, fail, t])

      const commitOrder = useCallback(async (order) => {
        try {
          await api.reorderGroups(order)
          done(t('group.reordered'))
          refresh()
        } catch (err) {
          refresh()
          fail(err)
        }
      }, [refresh, done, fail, t])

      const onDragStart = useCallback((group) => setDrag({ id: group.id, parent: group.parent, overId: group.id }), [])
      const onDragOver = useCallback((group) => {
        setDrag((current) => {
          if (current === null || current.parent !== group.parent || current.overId === group.id) return current
          return { ...current, overId: group.id }
        })
      }, [])
      const onDragEnd = useCallback(() => setDrag(null), [])
      const onDrop = useCallback(async (target) => {
        const current = drag
        setDrag(null)
        if (current === null || current.id === target.id || current.parent !== target.parent) return
        const order = (catalog?.groups ?? []).map((group) => group.id)
        const from = order.indexOf(current.id)
        const to = order.indexOf(target.id)
        if (from === -1 || to === -1) return
        order.splice(to, 0, ...order.splice(from, 1))
        await commitOrder(order)
      }, [drag, catalog, commitOrder])

      const onNudge = useCallback((group, step) => {
        const siblings = (catalog?.groups ?? []).filter((item) => item.parent === group.parent)
        const idx = siblings.findIndex((item) => item.id === group.id)
        const nextIdx = idx + step
        if (idx === -1 || nextIdx < 0 || nextIdx >= siblings.length) return
        const targetId = siblings[nextIdx].id
        const order = (catalog?.groups ?? []).map((item) => item.id)
        const from = order.indexOf(group.id)
        const to = order.indexOf(targetId)
        if (from === -1 || to === -1) return
        order.splice(to, 0, ...order.splice(from, 1))
        void commitOrder(order)
      }, [catalog, commitOrder])

      const setGroupOnConfirmed = useCallback((group, on) => {
        const count = (group.allSkills ?? group.skills ?? []).length
        if (count > 10) setGroupConfirm({ group, on, count })
        else void setGroupOn(group, on)
      }, [setGroupOn])

      const moveSkill = useCallback(async (skill, groupId) => {
        try {
          await api.assignGroup({ key: skill.key, group: groupId })
          done(t('group.moved', { name: skill.name }))
          refresh()
        } catch (err) {
          fail(err)
        }
      }, [refresh, done, fail, t])

      const submitGroup = useCallback(async (name, parent) => {
        const renaming = groupDialog?.mode === 'rename'
        if (renaming && name === groupDialog.group.name) { setGroupDialog(null); return }
        if (renaming) await api.renameGroup({ id: groupDialog.group.id, name })
        else {
          await api.createGroup({ name, parent: parent ?? groupDialog?.parent ?? 'fixed:dsh' })
          setExpandedGroups((cur) => new Set([...cur, parent ?? groupDialog?.parent ?? 'fixed:dsh']))
        }
        setGroupDialog(null)
        done(t(renaming ? 'group.renamed' : 'group.created', { name }))
        refresh()
      }, [groupDialog, refresh, done, t])

      const deleteGroup = useCallback(async (group) => {
        try {
          await api.deleteGroup({ id: group.id })
          done(t('group.deleted', { name: group.name }))
          refresh()
        } catch (err) {
          fail(err)
        }
      }, [refresh, done, fail, t])

      const deleteGroupSkills = useCallback(async (group) => {
        try {
          const result = await api.deleteGroupSkills({ id: group.id })
          const count = result.deleted ?? 0
          const failed = result.failed ?? []
          const skipped = result.skipped ?? []
          const note = skipped.length === 0 ? '' : ` ${t('group.skipped', { count: skipped.length })}`
          if (failed.length === 0) {
            done(t('group.deletedSkills', { name: group.name, count }) + note)
          } else {
            fail(t('group.partial', {
              name: group.name,
              count,
              failed: failed.length,
              reason: failed.slice(0, 3).map((item) => item.name).join('、') + (failed.length > 3 ? ' 等' : ''),
            }) + note, failed)
          }
          refresh()
        } catch (err) {
          fail(err)
        }
      }, [refresh, done, fail, t])

      const context = useMemo(() => ({
        t,
        api,
        revision,
        refresh,
        fail,
        done,
        useSkill,
        iterateSkill,
        createWorkspaceSkillWithAgent,
        setGroupOn: setGroupOnConfirmed,
        openSkill: (key) => { setTab('skills'); setFocusSkill(key) },
      }), [t, revision, refresh, fail, done, useSkill, iterateSkill, createWorkspaceSkillWithAgent, setGroupOnConfirmed])

      const tabs = h('div', { className: 'ssTabs', role: 'tablist', 'aria-label': t('page.title') },
        ['skills', 'workspace', 'plugin'].map((value) => h('button', {
          key: value,
          type: 'button',
          role: 'tab',
          'aria-selected': tab === value,
          'data-active': tab === value ? '' : undefined,
          onClick: () => setTab(value),
        }, t(`tab.${value}`))))

      const body = catalog === null
        ? error === null
          ? h(Spinner, { label: t('common.loading') })
          : h(Empty, {
            glyph: '!',
            title: t('loadFailed'),
            action: h(Button, { variant: 'outline', onClick: refresh }, t('retry')),
          }, error)
        : tab === 'skills'
          ? h(SkillsPage, {
            context,
            catalog,
            selected,
            setSelected,
            query,
            setQuery,
            expandedGroups,
            setExpandedGroups,
            drag,
            onDragStart,
            onDragOver,
            onDrop,
            onDragEnd,
            onNudge,
            groupBusy,
            onCreate: () => setCreating(true),
            onCreateGroup: (parent = 'fixed:dsh') => setGroupDialog({ mode: 'create', parent }),
            groupAction: (group, id) => {
              if (id === 'newSub') setGroupDialog({ mode: 'create', parent: group.id })
              else if (id === 'rename') setGroupDialog({ mode: 'rename', group })
              else if (id === 'deleteSkills') setGroupDialog({ mode: 'deleteSkills', group })
              else setGroupDialog({ mode: 'delete', group })
            },
            onDeleteSkill: (skill) => setSkillDelete(skill),
            moveSkill,
          })
          : tab === 'workspace'
            ? h(WorkspaceSkillsPage, {
              context,
              data: workspacesData,
              selected: wsSelected,
              setSelected: setWsSelected,
              query: wsQuery,
              setQuery: setWsQuery,
              expandedWs,
              setExpandedWs,
              groupBusy,
              onAddWorkspace: () => setWsAddOpen(true),
              onImportGlobal: (ws) => setWsImportTarget(ws),
              onDeleteSkill: (skill) => setSkillDelete(skill),
            })
            : tab === 'plugin'
              ? h(PluginSkillsPage, { context, data: pluginSkills, error: pluginError })
              : h(TrashPage, { context, entries: trash })

      return h('div', { className: 'ssShell' },
        h('header', { className: 'ssHead' },
          h('div', { className: 'ssMasthead' },
            h('div', { className: 'ssHeading' },
              h('div', { className: 'ssHeadingRow' },
                h('span', { className: 'ssBrandBadge', 'aria-hidden': 'true' }, icon({ size: 15 })),
                h('h2', null, t('page.title'))),
              h('p', null, t('page.description'))),
            h('div', { className: 'ssMastheadActions' },
              h('button', {
                type: 'button',
                className: 'ssIconButton ssTrashBtn',
                'data-active': tab === 'trash' ? '' : undefined,
                'aria-label': t('tab.trash'),
                title: t('tab.trash'),
                onClick: () => setTab((cur) => (cur === 'trash' ? 'skills' : 'trash')),
              }, h(IconTrash), h('span', null, t('tab.trash'))),
              h('button', {
                type: 'button',
                className: 'ssIconButton',
                'aria-label': t('panel.settings'),
                title: t('panel.settings'),
                onClick: openSettings,
              }, h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', 'aria-hidden': 'true' },
                h('path', {
                  d: 'M8 6.1a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8Z',
                  stroke: 'currentColor', strokeWidth: 1.2,
                }),
                h('path', {
                  d: 'M13.1 9.4a1.1 1.1 0 0 0 .2 1.2l.1.1a1.35 1.35 0 1 1-1.9 1.9l-.1-.1a1.1 1.1 0 0 0-1.2-.2 1.1 1.1 0 0 0-.67 1v.15a1.35 1.35 0 1 1-2.7 0v-.08a1.1 1.1 0 0 0-.72-1 1.1 1.1 0 0 0-1.2.2l-.1.1a1.35 1.35 0 1 1-1.9-1.9l.1-.1a1.1 1.1 0 0 0 .2-1.2 1.1 1.1 0 0 0-1-.67H2.4a1.35 1.35 0 1 1 0-2.7h.08a1.1 1.1 0 0 0 1-.72 1.1 1.1 0 0 0-.2-1.2l-.1-.1a1.35 1.35 0 1 1 1.9-1.9l.1.1a1.1 1.1 0 0 0 1.2.2h.05a1.1 1.1 0 0 0 .67-1V2.4a1.35 1.35 0 1 1 2.7 0v.08a1.1 1.1 0 0 0 .67 1 1.1 1.1 0 0 0 1.2-.2l.1-.1a1.35 1.35 0 1 1 1.9 1.9l-.1.1a1.1 1.1 0 0 0-.2 1.2v.05a1.1 1.1 0 0 0 1 .67h.15a1.35 1.35 0 1 1 0 2.7h-.08a1.1 1.1 0 0 0-1 .67Z',
                  stroke: 'currentColor', strokeWidth: 1.1, strokeLinejoin: 'round',
                }))))),
          tabs),
        h('div', { className: 'ssBody' },
          error === null ? null : h('div', { className: 'ssAlert', role: 'alert' },
            h('span', null, error),
            errorDetail === null ? null : h('details', { className: 'ssAlertDetail' },
              h('summary', null, t('group.failedTitle')),
              h('ul', null, errorDetail.map((item) => h('li', { key: item.key },
                h('code', null, item.name),
                h('span', null, item.reason))))),
            h('button', {
              type: 'button',
              className: 'ssDismiss',
              'aria-label': t('common.close'),
              onClick: () => { setError(null); setErrorDetail(null) },
            }, '×')),
          notice === null ? null : h('div', { className: 'ssNotice', role: 'status' },
            h('span', null, notice),
            h('button', { type: 'button', className: 'ssDismiss', 'aria-label': t('common.close'), onClick: () => setNotice(null) }, '×')),
          h('div', { className: 'ssPage' }, body)),
        groupConfirm === null ? null : h(Confirm, {
          title: t(groupConfirm.on ? 'group.confirmOnTitle' : 'group.confirmOffTitle', { name: groupConfirm.group.name }),
          body: t(groupConfirm.on ? 'group.confirmOnBody' : 'group.confirmOffBody', { count: groupConfirm.count }),
          confirmLabel: t(groupConfirm.on ? 'group.switchOn' : 'group.switchOff'),
          cancelLabel: t('common.cancel'),
          onClose: () => setGroupConfirm(null),
          onConfirm: () => {
            const target = groupConfirm
            setGroupConfirm(null)
            void setGroupOn(target.group, target.on)
          },
        }),
        groupDialog === null ? null : groupDialog.mode === 'delete'
          ? h(Confirm, {
            danger: true,
            title: t('group.deleteTitle', { name: groupDialog.group.name }),
            body: t('group.deleteBody'),
            confirmLabel: t('group.delete'),
            cancelLabel: t('common.cancel'),
            onClose: () => setGroupDialog(null),
            onConfirm: () => {
              const target = groupDialog.group
              setGroupDialog(null)
              void deleteGroup(target)
            },
          })
          : groupDialog.mode === 'deleteSkills'
            ? h(Confirm, {
              danger: true,
              title: t('group.deleteSkillsTitle', { name: groupDialog.group.name }),
              body: t('group.deleteSkillsBody', { count: (groupDialog.group.allSkills ?? groupDialog.group.skills ?? []).length }),
              confirmLabel: t('group.deleteSkills'),
              cancelLabel: t('common.cancel'),
              onClose: () => setGroupDialog(null),
              onConfirm: () => {
                const target = groupDialog.group
                setGroupDialog(null)
                void deleteGroupSkills(target)
              },
            })
            : h(GroupDialog, {
              context,
              title: t(groupDialog.mode === 'rename' ? 'group.renameTitle' : 'group.createTitle'),
              initial: groupDialog.mode === 'rename' ? groupDialog.group.name : '',
              parent: groupDialog.parent,
              fixedGroups: groupDialog.mode === 'create' ? (catalog?.fixedGroups ?? []) : undefined,
              onClose: () => setGroupDialog(null),
              onSubmit: submitGroup,
            }),
        skillDelete === null ? null : h(Confirm, {
          danger: true,
          title: t('skills.removeTitle'),
          body: `${skillDelete.name} · ${t('skills.removeBody')}`,
          confirmLabel: t('common.delete'),
          cancelLabel: t('common.cancel'),
          busy: skillDeleteBusy,
          onClose: () => { if (!skillDeleteBusy) setSkillDelete(null) },
          onConfirm: () => void (async () => {
            setSkillDeleteBusy(true)
            try {
              await api.remove({ key: skillDelete.key, expectedHash: skillDelete.hash })
              done(t('skills.removed', { name: skillDelete.name }))
              if (selected === skillDelete.key) setSelected(undefined)
              if (wsSelected === skillDelete.key) setWsSelected(undefined)
              setSkillDelete(null)
              refresh()
            } catch (err) {
              fail(err)
            } finally {
              setSkillDeleteBusy(false)
            }
          })(),
        }),
        creating ? h(CreateDialog, {
          context,
          roots: (catalog?.roots ?? []).map((root) => root.kind),
          fixedGroups: catalog?.fixedGroups ?? [],
          groups: catalog?.groups ?? [],
          onClose: () => setCreating(false),
          onCreated: (created) => {
            setCreating(false)
            setTab('skills')
            setFocusSkill(created.key)
            setQuery('')
            setExpandedGroups((currentSet) => new Set([...currentSet, 'fixed:dsh', created.group ?? UNGROUPED]))
            refresh()
            done(t('skills.created', { name: created.name ?? created.key }))
          },
        }) : null,
        wsAddOpen ? h(AddWorkspaceDialog, {
          context,
          onClose: () => setWsAddOpen(false),
          onAdded: (path) => {
            setWsAddOpen(false)
            done(t('ws.added', { path }))
            refresh()
          },
        }) : null,
        wsImportTarget === null ? null : h(ImportGlobalDialog, {
          context,
          workspace: wsImportTarget,
          globalSkills: catalog?.skills ?? [],
          onClose: () => setWsImportTarget(null),
          onImported: (result) => {
            const name = wsImportTarget.name
            setWsImportTarget(null)
            const count = (result.imported ?? []).length
            const skipped = (result.skipped ?? []).length
            done(skipped > 0
              ? t('ws.importedSkipped', { count, skipped })
              : t('ws.imported', { count, name }))
            refresh()
          },
        }))
    }

    function SkillsPage(props) {
      const { context, catalog } = props
      const t = context.t
      const needle = props.query.trim().toLowerCase()
      const allSkills = catalog.skills ?? []
      const visible = allSkills.filter((skill) => needle === ''
        || skill.name.toLowerCase().includes(needle)
        || String(skill.description).toLowerCase().includes(needle))
      const visibleMap = new Map(visible.map((skill) => [skill.key, skill]))
      const current = allSkills.find((skill) => skill.key === props.selected)

      const rawFixed = catalog.fixedGroups ?? [
        { id: 'fixed:dsh', name: 'DSH 技能', fixed: true, memberKeys: [], directKeys: [], status: 'on' },
        { id: 'fixed:shared', name: '公共技能', fixed: true, memberKeys: [], directKeys: [], status: 'on' },
        { id: 'fixed:third-party', name: '第三方技能', fixed: true, memberKeys: [], directKeys: [], status: 'on' },
      ]

      const fixedTree = rawFixed.map((fg) => {
        const presetGroups = (catalog.presetToolGroups ?? [])
          .filter((pg) => pg.parent === fg.id)
          .map((pg) => ({
            ...pg,
            fixed: false,
            preset: true,
            skills: (pg.memberKeys ?? []).map((key) => visibleMap.get(key)).filter((s) => s !== undefined),
          }))
        const subGroups = (catalog.groups ?? [])
          .filter((g) => (g.parent ?? 'fixed:dsh') === fg.id)
          .map((g) => ({
            ...g,
            fixed: false,
            skills: (g.memberKeys ?? []).map((key) => visibleMap.get(key)).filter((s) => s !== undefined),
          }))
        const directSkills = (fg.directKeys ?? []).map((key) => visibleMap.get(key)).filter((s) => s !== undefined)
        const matchedAll = (fg.memberKeys ?? []).map((key) => visibleMap.get(key)).filter((s) => s !== undefined)
        return {
          ...fg,
          fixed: true,
          presetGroups,
          subGroups,
          directSkills,
          skills: matchedAll,
          allSkills: matchedAll,
        }
      })

      const allCollapsibleIds = [
        ...fixedTree.map((fg) => fg.id),
        ...fixedTree.flatMap((fg) => fg.presetGroups.map((pg) => pg.id)),
        ...fixedTree.flatMap((fg) => fg.subGroups.map((sg) => sg.id)),
      ]
      const openCount = allCollapsibleIds.filter((id) => props.expandedGroups.has(id)).length
      const [contextMenu, setContextMenu] = useState(null)

      const toggleId = (id) => props.setExpandedGroups((currentSet) => {
        const next = new Set(currentSet)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      })

      const list = h('aside', { className: 'ssList' },
        h('header', { className: 'ssListBar' },
          h('div', { className: 'ssSearchWrap' },
            h(IconSearch),
            h('input', {
              type: 'search',
              value: props.query,
              placeholder: t('skills.search'),
              'aria-label': t('skills.search'),
              className: 'ssSearch',
              onChange: (event) => props.setQuery(event.target.value),
            })),
          h('div', { className: 'ssListBarBtns' },
            h(Button, { variant: 'outline', onClick: () => props.onCreateGroup('fixed:dsh'), title: t('group.new') }, h(IconFolderPlus), t('group.newShort')),
            h(Button, { variant: 'primary', onClick: props.onCreate }, t('skills.new')))),
        allSkills.length > 0 && visible.length === 0 ? h('p', { className: 'ssListNote' }, t('skills.noMatch')) : null,
        needle === '' ? h('div', { className: 'ssListTools' },
          h('span', { className: 'ssListToolsLabel' }, t('group.sectionTitle')),
          h('button', {
            type: 'button',
            className: 'ssLink',
            onClick: () => props.setExpandedGroups(openCount === 0 ? new Set(allCollapsibleIds) : new Set()),
            title: t('group.toggleAllHint'),
          }, openCount === 0 ? t('group.expandAll') : t('group.collapseAll'))) : null,
        fixedTree
          .filter((fg) => needle === '' || fg.skills.length > 0)
          .map((fg) => {
            const fgOpen = needle !== '' || props.expandedGroups.has(fg.id)
            return h('section', { key: fg.id, className: 'ssListGroup ssFixedGroup' },
              h('h5', null, h('div', {
                className: 'ssGroupHead',
                onContextMenu: (event) => {
                  event.preventDefault()
                  setContextMenu({ kind: 'fixedGroup', group: fg, x: event.clientX ?? 120, y: event.clientY ?? 120 })
                },
              },
                h('button', {
                  type: 'button',
                  className: 'ssGroupToggle',
                  'aria-expanded': fgOpen,
                  disabled: needle !== '',
                  onClick: () => toggleId(fg.id),
                },
                h('span', { 'aria-hidden': 'true' }, fgOpen ? '⌄' : '›'),
                h(IconFixedGroup, { id: fg.id }),
                h('span', { className: 'ssGroupName' }, fg.name),
                h('span', { className: 'ssFixedBadge' }, t('group.fixedBadge')),
                h('span', { className: 'ssGroupCount' }, fg.skills.length),
                h('span', { className: 'ssGroupMetaSpacer' })),
                h(GroupSwitch, { context, group: fg, cluster: props.groupBusy }))),
              fgOpen && (fg.presetGroups.length > 0 || fg.subGroups.length > 0 || fg.directSkills.length > 0) ? h('div', { className: 'ssTreeChildren' },
                fg.presetGroups
                  .filter((pg) => needle === '' || pg.skills.length > 0)
                  .map((pg) => {
                    const pgOpen = needle !== '' || props.expandedGroups.has(pg.id)
                    return h('section', { key: pg.id, className: 'ssListGroup ssPresetGroup' },
                      h('h5', null, h('div', {
                        className: 'ssGroupHead',
                        onContextMenu: (event) => {
                          event.preventDefault()
                          setContextMenu({ kind: 'presetGroup', group: pg, x: event.clientX ?? 120, y: event.clientY ?? 120 })
                        },
                      },
                        h('button', {
                          type: 'button',
                          className: 'ssGroupToggle',
                          'aria-expanded': pgOpen,
                          disabled: needle !== '',
                          onClick: () => toggleId(pg.id),
                        },
                        h('span', { 'aria-hidden': 'true' }, pgOpen ? '⌄' : '›'),
                        h('span', { className: 'ssGroupName' }, pg.name),
                        h('span', { className: 'ssPresetBadge' }, t('group.presetBadge')),
                        h('span', { className: 'ssGroupCount' }, pg.skills.length),
                        h('span', { className: 'ssGroupMetaSpacer' })),
                        h(GroupSwitch, { context, group: pg, cluster: props.groupBusy }))),
                      pgOpen ? pg.skills.map((skill) => h(SkillRow, {
                        key: skill.key,
                        context,
                        skill,
                        selected: props.selected === skill.key,
                        onSelect: () => props.setSelected(skill.key),
                        onContextMenu: (event) => {
                          event.preventDefault()
                          setContextMenu({ kind: 'skill', skill, fixedGroupId: fg.id, groupId: fg.id, x: event.clientX ?? 120, y: event.clientY ?? 120 })
                        },
                      })) : null)
                  }),
                fg.subGroups
                  .filter((sg) => needle === '' || sg.skills.length > 0)
                  .map((sg) => {
                    const sgOpen = needle !== '' || props.expandedGroups.has(sg.id)
                    return h('section', {
                      key: sg.id,
                      className: 'ssListGroup ssSubGroup',
                      'data-dragging': props.drag?.id === sg.id ? '' : undefined,
                      'data-drop': props.drag?.overId === sg.id && props.drag.id !== sg.id ? '' : undefined,
                      onDragEnter: (event) => {
                        if (props.drag === null) return
                        event.preventDefault()
                        props.onDragOver(sg)
                      },
                      onDragOver: (event) => {
                        if (props.drag === null) return
                        event.preventDefault()
                        event.dataTransfer.dropEffect = 'move'
                      },
                      onDrop: (event) => {
                        if (props.drag === null) return
                        event.preventDefault()
                        props.onDrop(sg)
                      },
                      onDragEnd: () => props.onDragEnd(),
                    },
                      h('h5', null, h('div', {
                        className: 'ssGroupHead',
                        onContextMenu: (event) => {
                          event.preventDefault()
                          setContextMenu({ kind: 'subGroup', group: sg, x: event.clientX ?? 120, y: event.clientY ?? 120 })
                        },
                      },
                        h('span', {
                          className: 'ssDragGrip',
                          role: 'button',
                          tabIndex: 0,
                          title: t('group.dragHint'),
                          'aria-label': t('group.moveHint', { name: sg.name }),
                          draggable: true,
                          onDragStart: (event) => {
                            event.stopPropagation()
                            event.dataTransfer.effectAllowed = 'move'
                            event.dataTransfer.setData('text/plain', sg.id)
                            props.onDragStart(sg)
                          },
                          onKeyDown: (event) => {
                            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                            event.preventDefault()
                            props.onNudge(sg, event.key === 'ArrowUp' ? -1 : 1)
                          },
                        }, h('svg', { viewBox: '0 0 10 14', width: 10, height: 14, fill: 'currentColor', 'aria-hidden': 'true' },
                          [2, 7, 12].map((y) => h('g', { key: y },
                            h('circle', { cx: 3, cy: y, r: 1 }),
                            h('circle', { cx: 7, cy: y, r: 1 }))))),
                        h('button', {
                          type: 'button',
                          className: 'ssGroupToggle',
                          'aria-expanded': sgOpen,
                          disabled: needle !== '',
                          onClick: () => toggleId(sg.id),
                        },
                        h('span', { 'aria-hidden': 'true' }, sgOpen ? '⌄' : '›'),
                        h('span', { className: 'ssGroupName' }, sg.name),
                        h('span', { className: 'ssGroupCount' }, sg.skills.length),
                        h('span', { className: 'ssGroupMetaSpacer' })),
                        h(GroupSwitch, { context, group: sg, cluster: props.groupBusy }))),
                      sgOpen ? sg.skills.map((skill) => h(SkillRow, {
                        key: skill.key,
                        context,
                        skill,
                        selected: props.selected === skill.key,
                        onSelect: () => props.setSelected(skill.key),
                        onContextMenu: (event) => {
                          event.preventDefault()
                          setContextMenu({ kind: 'skill', skill, fixedGroupId: fg.id, groupId: sg.id, x: event.clientX ?? 120, y: event.clientY ?? 120 })
                        },
                      })) : null)
                  }),
                fg.directSkills.map((skill) => h(SkillRow, {
                  key: skill.key,
                  context,
                  skill,
                  selected: props.selected === skill.key,
                  onSelect: () => props.setSelected(skill.key),
                  onContextMenu: (event) => {
                    event.preventDefault()
                    setContextMenu({ kind: 'skill', skill, fixedGroupId: fg.id, groupId: fg.id, x: event.clientX ?? 120, y: event.clientY ?? 120 })
                  },
                }))
              ) : null)
          }),
        (catalog.problems ?? []).length > 0 ? h('details', { className: 'ssProblems' },
          h('summary', null, t('skills.problems', { count: catalog.problems.length })),
          h('ul', null, catalog.problems.map((problem) => h('li', { key: problem.path },
            h('code', { title: problem.path }, String(problem.path).split(/[\\/]/u).slice(-2).join('/')),
            h('span', null, problem.reason))))) : null)

      const pane = h('div', { className: 'ssPane' },
        allSkills.length === 0
          ? h(Empty, { glyph: '✦', title: t('skills.empty'), action: h(Button, { variant: 'primary', onClick: props.onCreate }, t('skills.new')) },
            t('skills.emptyBody'))
          : current === undefined
            ? h(Empty, { glyph: '✦', title: t('skills.select') }, t('skills.selectBody'))
            : h(SkillDetail, {
              key: current.key,
              context,
              skillKey: current.key,
              onDeleted: () => props.setSelected(undefined),
            }))

      let ctxNode = null
      if (contextMenu !== null) {
        if (contextMenu.kind === 'fixedGroup') {
          ctxNode = h(ContextMenu, {
            x: contextMenu.x,
            y: contextMenu.y,
            onClose: () => setContextMenu(null),
            items: [
              { id: 'newSub', label: t('group.newSub') },
              { divider: true },
              { id: 'deleteSkills', label: t('group.deleteSkills'), danger: true, disabled: contextMenu.group.skills.length === 0 },
            ],
            onSelect: (id) => props.groupAction(contextMenu.group, id),
          })
        } else if (contextMenu.kind === 'presetGroup') {
          ctxNode = h(ContextMenu, {
            x: contextMenu.x,
            y: contextMenu.y,
            onClose: () => setContextMenu(null),
            items: [
              { id: 'deleteSkills', label: t('group.deleteSkills'), danger: true, disabled: contextMenu.group.skills.length === 0 },
            ],
            onSelect: (id) => props.groupAction(contextMenu.group, id),
          })
        } else if (contextMenu.kind === 'subGroup') {
          ctxNode = h(ContextMenu, {
            x: contextMenu.x,
            y: contextMenu.y,
            onClose: () => setContextMenu(null),
            items: [
              { id: 'rename', label: t('group.rename') },
              { id: 'delete', label: t('group.delete'), danger: true },
              { divider: true },
              { id: 'deleteSkills', label: t('group.deleteSkills'), danger: true, disabled: contextMenu.group.skills.length === 0 },
            ],
            onSelect: (id) => props.groupAction(contextMenu.group, id),
          })
        } else {
          const siblingSubGroups = (catalog.groups ?? []).filter((g) => (g.parent ?? 'fixed:dsh') === contextMenu.fixedGroupId && g.id !== contextMenu.groupId)
          const inSubGroup = contextMenu.groupId !== contextMenu.fixedGroupId
          const hasMoveItems = siblingSubGroups.length > 0 || inSubGroup
          ctxNode = h(ContextMenu, {
            x: contextMenu.x,
            y: contextMenu.y,
            onClose: () => setContextMenu(null),
            items: [
              ...(hasMoveItems ? [{ labelOnly: true, label: t('group.moveTo') }] : []),
              ...siblingSubGroups.map((g) => ({ id: `move:${g.id}`, label: g.name })),
              ...(inSubGroup ? [{ id: `move:${UNGROUPED}`, label: t('group.backToFixed') }] : []),
              ...(hasMoveItems ? [{ divider: true }] : []),
              { id: 'deleteSkill', label: t('skills.deleteSkill'), danger: true, disabled: contextMenu.skill.shadowedBy !== undefined },
            ],
            onSelect: (id) => {
              if (id === 'deleteSkill') props.onDeleteSkill(contextMenu.skill)
              else if (id.startsWith('move:')) void props.moveSkill(contextMenu.skill, id.slice(5))
            },
          })
        }
      }

      return h('div', { className: 'ssSplit ssSkillsSplit' }, list, pane, ctxNode)
    }

    function WorkspaceSkillsPage(props) {
      const { context, data } = props
      const t = context.t
      const [contextMenu, setContextMenu] = useState(null)

      if (data === null) return h(Spinner, { label: t('common.loading') })

      const needle = props.query.trim().toLowerCase()
      const workspaces = (data.workspaces ?? []).map((ws) => {
        const filtered = (ws.skills ?? []).filter((skill) => needle === ''
          || skill.name.toLowerCase().includes(needle)
          || String(skill.description).toLowerCase().includes(needle)
          || ws.name.toLowerCase().includes(needle))
        return { ...ws, workspacePath: ws.path, skills: filtered, allSkills: ws.skills ?? [] }
      })

      const allSkills = (data.workspaces ?? []).flatMap((ws) => ws.skills ?? [])
      const current = allSkills.find((skill) => skill.key === props.selected)

      const visibleWs = workspaces.filter((ws) => needle === '' || ws.skills.length > 0 || ws.name.toLowerCase().includes(needle))
      const openWsCount = visibleWs.filter((ws) => props.expandedWs.has(ws.id)).length

      const list = h('aside', { className: 'ssList' },
        h('header', { className: 'ssListBar' },
          h('div', { className: 'ssSearchWrap' },
            h(IconSearch),
            h('input', {
              type: 'search',
              value: props.query,
              placeholder: t('ws.search'),
              'aria-label': t('ws.search'),
              className: 'ssSearch',
              onChange: (event) => props.setQuery(event.target.value),
            })),
          h(Button, { variant: 'outline', onClick: props.onAddWorkspace }, h(IconFolderPlus), t('ws.add'))),
        workspaces.length > 0 && needle === '' ? h('div', { className: 'ssListTools' },
          h('span', { className: 'ssListToolsLabel' }, t('tab.workspace')),
          h('button', {
            type: 'button',
            className: 'ssLink',
            onClick: () => props.setExpandedWs(openWsCount === 0 ? new Set(visibleWs.map((w) => w.id)) : new Set()),
            title: t('group.toggleAllHint'),
          }, openWsCount === 0 ? t('group.expandAll') : t('group.collapseAll'))) : null,
        workspaces.length === 0
          ? h('p', { className: 'ssListNote' }, t('ws.empty'))
          : visibleWs.map((ws) => {
              const expanded = needle !== '' || props.expandedWs.has(ws.id)
              return h('section', { key: ws.id, className: 'ssListGroup ssWsGroup' },
                h('h5', null, h('div', {
                  className: 'ssGroupHead',
                  onContextMenu: (event) => {
                    event.preventDefault()
                    setContextMenu({ kind: 'ws', ws, x: event.clientX ?? 120, y: event.clientY ?? 120 })
                  },
                },
                  h('button', {
                    type: 'button',
                    className: 'ssGroupToggle',
                    title: ws.path,
                    'aria-expanded': expanded,
                    disabled: needle !== '',
                    onClick: () => props.setExpandedWs((cur) => {
                      const next = new Set(cur)
                      if (next.has(ws.id)) next.delete(ws.id)
                      else next.add(ws.id)
                      return next
                    }),
                  },
                  h('span', { 'aria-hidden': 'true' }, expanded ? '⌄' : '›'),
                  h('span', { className: 'ssWsIcon', 'aria-hidden': 'true' }, h(IconFolder)),
                  h('span', { className: 'ssGroupName' }, ws.name),
                  h('span', { className: 'ssGroupCount' }, ws.skills.length),
                  h('span', { className: 'ssGroupMetaSpacer' })),
                  h(GroupSwitch, { context, group: ws, cluster: props.groupBusy }))),
                expanded ? h('div', { className: 'ssTreeChildren' },
                  h('span', { className: 'ssWsPath', title: ws.path }, ws.path),
                  h('div', { className: 'ssWsToolbar' },
                    h(Button, { variant: 'outline', onClick: () => props.onImportGlobal(ws) }, h(IconImport), t('ws.importGlobal')),
                    h(Button, { variant: 'outline', title: t('ws.agentCreateHint'), onClick: () => context.createWorkspaceSkillWithAgent(ws) }, h(IconSparkle), t('ws.agentCreate'))),
                  ws.skills.length === 0
                    ? h('div', { className: 'ssWsEmptyRow' }, t('ws.noSkills'))
                    : ws.skills.map((skill) => h(SkillRow, {
                      key: skill.key,
                      context,
                      skill,
                      selected: props.selected === skill.key,
                      onSelect: () => props.setSelected(skill.key),
                      onContextMenu: (event) => {
                        event.preventDefault()
                        setContextMenu({ kind: 'skill', skill, x: event.clientX ?? 120, y: event.clientY ?? 120 })
                      },
                    }))
                ) : null)
            }))

      const pane = h('div', { className: 'ssPane' },
        workspaces.length === 0
          ? h(Empty, {
            glyph: '⌘',
            title: t('ws.empty'),
            action: h(Button, { variant: 'primary', onClick: props.onAddWorkspace }, t('ws.add')),
          }, t('ws.emptyBody'))
          : current === undefined
            ? h(Empty, { glyph: '⌘', title: t('ws.select') }, t('ws.selectBody'))
            : h(SkillDetail, {
              key: current.key,
              context,
              skillKey: current.key,
              onDeleted: () => props.setSelected(undefined),
            }))

      const ctxNode = contextMenu === null ? null : contextMenu.kind === 'ws'
        ? h(ContextMenu, {
          x: contextMenu.x,
          y: contextMenu.y,
          onClose: () => setContextMenu(null),
          items: [
            { id: 'import', label: t('ws.importGlobal') },
            { id: 'agentCreate', label: t('ws.agentCreate') },
            ...(contextMenu.ws.manual ? [{ divider: true }, { id: 'removeWs', label: t('ws.remove'), danger: true }] : []),
          ],
          onSelect: (id) => {
            if (id === 'import') props.onImportGlobal(contextMenu.ws)
            else if (id === 'agentCreate') context.createWorkspaceSkillWithAgent(contextMenu.ws)
            else if (id === 'removeWs') {
              void context.api.removeWorkspace({ path: contextMenu.ws.path })
                .then(() => { context.done(t('ws.removed', { name: contextMenu.ws.name })); context.refresh() })
                .catch(context.fail)
            }
          },
        })
        : h(ContextMenu, {
          x: contextMenu.x,
          y: contextMenu.y,
          onClose: () => setContextMenu(null),
          items: [
            { id: 'deleteSkill', label: t('skills.deleteSkill'), danger: true, disabled: contextMenu.skill.shadowedBy !== undefined },
          ],
          onSelect: (id) => { if (id === 'deleteSkill') props.onDeleteSkill(contextMenu.skill) },
        })

      return h('div', { className: 'ssSplit ssSkillsSplit' }, list, pane, ctxNode)
    }

    function AddWorkspaceDialog(props) {
      const t = props.context.t
      const [path, setPath] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const valid = path.trim() !== ''
      const submit = async () => {
        setBusy(true)
        setError(null)
        try {
          await props.context.api.addWorkspace({ path: path.trim() })
          props.onAdded(path.trim())
        } catch (err) {
          setError(errorText(err))
          setBusy(false)
        }
      }
      return h(Modal, {
        title: t('ws.addTitle'),
        onClose: props.onClose,
        footer: [
          error === null ? null : h('span', { key: 'e', className: 'ssFormError' }, error),
          h(Button, { key: 'c', variant: 'ghost', onClick: props.onClose }, t('common.cancel')),
          h(Button, { key: 'o', variant: 'primary', disabled: !valid || busy, onClick: () => void submit() }, t('common.save')),
        ],
      }, h('div', { className: 'ssForm' },
        h(Field, { label: t('ws.path'), hint: t('ws.pathHint') }, (control) => h('input', {
          ...control,
          value: path,
          autoFocus: true,
          placeholder: 'E:\\Projects\\my-app',
          onChange: (event) => setPath(event.target.value),
          onKeyDown: (event) => { if (event.key === 'Enter' && valid && !busy) void submit() },
        }))))
    }

    function ImportGlobalDialog(props) {
      const t = props.context.t
      const existingNames = useMemo(() => new Set((props.workspace.allSkills ?? props.workspace.skills ?? []).map((s) => s.name)), [props.workspace])
      const [needle, setNeedle] = useState('')
      const [checked, setChecked] = useState(() => new Set())
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)

      const q = needle.trim().toLowerCase()
      const list = (props.globalSkills ?? []).filter((s) => s.shadowedBy === undefined && (q === ''
        || s.name.toLowerCase().includes(q)
        || String(s.description).toLowerCase().includes(q)))

      const toggle = (key) => setChecked((cur) => {
        const next = new Set(cur)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        return next
      })

      const submit = async () => {
        setBusy(true)
        setError(null)
        try {
          const result = await props.context.api.importToWorkspace({ workspace: props.workspace.path, keys: [...checked] })
          props.onImported(result)
        } catch (err) {
          setError(errorText(err))
          setBusy(false)
        }
      }

      return h(Modal, {
        title: t('ws.importTitle', { name: props.workspace.name }),
        onClose: props.onClose,
        footer: [
          error === null ? null : h('span', { key: 'e', className: 'ssFormError' }, error),
          h(Button, { key: 'c', variant: 'ghost', onClick: props.onClose }, t('common.cancel')),
          h(Button, { key: 'o', variant: 'primary', disabled: checked.size === 0 || busy, onClick: () => void submit() },
            t('ws.importSubmit', { count: checked.size })),
        ],
      }, h('div', null,
        h('p', { className: 'ssImportNote' }, t('ws.importNote')),
        h('input', {
          type: 'search',
          className: 'ssSearch',
          value: needle,
          placeholder: t('ws.searchGlobal'),
          onChange: (event) => setNeedle(event.target.value),
        }),
        h('div', { className: 'ssImportList' }, list.map((skill) => {
          const exists = existingNames.has(skill.name)
          return h('label', { key: skill.key, className: 'ssImportItem', 'data-disabled': exists ? '' : undefined },
            h('input', {
              type: 'checkbox',
              disabled: exists,
              checked: checked.has(skill.key),
              onChange: () => toggle(skill.key),
            }),
            h('span', { className: 'ssImportItemText' },
              h('strong', null,
                h('span', null, skill.name),
                h(Tag, { tone: 'quiet' }, rootLabel(t, skill.root)),
                exists ? h(Tag, { tone: 'outline' }, t('ws.alreadyExists')) : null),
              skill.description === '' ? null : h('small', null, skill.description)))
        }))))
    }

    /**
     * The plugin skills tab.
     *
     * Everything here is read-only, so this page has no switch, no menu, no
     * dialog and no write call. The grouping is the package that ships each
     * skill — not the reader's own groups — because that is the only grouping
     * that stays true across a plugin update.
     */
    function PluginSkillsPage(props) {
      const t = props.context.t
      const data = props.data
      const [needle, setNeedle] = useState('')
      const [selected, setSelected] = useState(undefined)
      /*
       * Groups start collapsed, the same way the reader's own groups do: the
       * list is a table of contents first, and opening one is the deliberate
       * act of reading it.
       */
      const [expanded, setExpanded] = useState(() => new Set())

      if (data === null) return h(Spinner, { label: t('common.loading') })

      const query = needle.trim().toLowerCase()
      const matches = (skill) => query === ''
        || skill.name.toLowerCase().includes(query)
        || String(skill.description).toLowerCase().includes(query)
      const skills = (data.skills ?? []).filter(matches)
      const byKey = new Map(skills.map((skill) => [skill.key, skill]))
      const groups = (data.plugins ?? [])
        .map((group) => ({
          ...group,
          skills: (group.memberKeys ?? []).map((key) => byKey.get(key)).filter((skill) => skill !== undefined),
        }))
        .filter((group) => group.skills.length > 0)
      const all = data.skills ?? []
      const current = all.find((skill) => skill.key === selected)

      /*
       * Nothing to split when no package ships a skill: an empty split would
       * still claim the tab's full height and show two blank columns.
       */
      if (all.length === 0) {
        return h('div', { className: 'ssPane' },
          h(Empty, { glyph: '⬡', title: t('plugin.empty') }, t('plugin.emptyBody')))
      }

      const list = h('aside', { className: 'ssList' },
        h('header', { className: 'ssListBar' },
          h('input', {
            type: 'search',
            value: needle,
            placeholder: t('plugin.search'),
            'aria-label': t('plugin.search'),
            className: 'ssSearch',
            onChange: (event) => setNeedle(event.target.value),
          })),
        query !== '' && skills.length === 0 ? h('p', { className: 'ssListNote' }, t('plugin.noMatch')) : null,
        groups.map((group) => {
          // A search always shows its matches; otherwise only what was opened.
          const open = query !== '' || expanded.has(group.id)
          return h('section', { key: group.id, className: 'ssListGroup' },
            h('h5', null, h('div', { className: 'ssGroupHead' },
              h('button', {
                type: 'button',
                className: 'ssGroupToggle',
                'aria-expanded': open,
                disabled: query !== '',
                onClick: () => setExpanded((currentSet) => {
                  const next = new Set(currentSet)
                  if (next.has(group.id)) next.delete(group.id)
                  else next.add(group.id)
                  return next
                }),
              },
              h('span', { 'aria-hidden': 'true' }, open ? '▾' : '▸'),
              h('span', { className: 'ssGroupName' }, group.name),
              group.version === undefined ? null : h('span', { className: 'ssGroupCount' }, t('plugin.version', { version: group.version })),
              h('span', { className: 'ssGroupCount' }, group.skills.length)))),
            open ? group.skills.map((skill) => h(PluginSkillRow, {
              key: skill.key,
              t,
              skill,
              selected: selected === skill.key,
              onSelect: () => setSelected(skill.key),
            })) : null)
        }))

      /*
       * The same two-column split the skills tab uses, at the same height, so
       * both lists scroll the same way. The explanation sits inside the pane
       * above the detail: a wrapper around the split would take height from it
       * and change how the list scrolls.
       */
      return h('div', { className: 'ssSplit ssSkillsSplit' }, list,
        h('div', { className: 'ssPane ssPaneStack' },
          h('p', { className: 'ssPluginIntro' }, t('plugin.body')),
          data.catalogError === undefined ? null : h('p', { className: 'ssListNote' },
            t('plugin.catalogError', { reason: data.catalogError })),
          current === undefined
            ? h(Empty, { glyph: '⬡', title: t('plugin.select') }, t('plugin.selectBody'))
            : h(PluginSkillDetail, { key: current.key, context: props.context, skillKey: current.key })))
    }

    /** The one status badge a plugin skill can carry, and why it says that. */
    function PluginStatus(props) {
      const t = props.t
      const status = props.status ?? 'unregistered'
      const hint = t(`plugin.${status}Hint`)
      return h('span', { className: 'ssTag', 'data-tone': status === 'loaded' ? 'accent' : 'quiet', title: hint },
        t(`plugin.${status}`))
    }

    function PluginSkillRow(props) {
      const t = props.t
      const skill = props.skill
      return h('button', {
        type: 'button',
        className: 'ssRow',
        'data-active': props.selected ? '' : undefined,
        'aria-current': props.selected ? 'true' : undefined,
        onClick: props.onSelect,
      },
      h('span', { className: 'ssRowMain' },
        h('span', { className: 'ssRowText' },
          h('strong', null, h('span', null, skill.name), h(PluginStatus, { t, status: skill.status })),
          skill.description === '' ? null : h('small', null, skill.description))))
    }

    function PluginSkillDetail(props) {
      const t = props.context.t
      const [detail, setDetail] = useState(null)
      const [error, setError] = useState(null)
      const translation = useTranslation(props.context, 'plugin', props.skillKey)
      const summary = useTranslation(props.context, 'plugin', props.skillKey, 'description')

      useEffect(() => {
        let active = true
        setDetail(null)
        setError(null)
        props.context.api.pluginSkill(props.skillKey).then((value) => {
          if (active) setDetail(value)
        }).catch((reason) => {
          if (active) setError(errorText(reason))
        })
        return () => { active = false }
      }, [props.skillKey, props.context.api])

      if (error !== null) {
        return h('article', { className: 'ssDetail' },
          h(Empty, { glyph: '!', title: t('loadFailed') }, error))
      }
      if (detail === null) return h(Spinner, { label: t('common.loading') })

      return h('article', { className: 'ssDetail' },
        h('header', { className: 'ssDetailHead' },
          h('div', { className: 'ssDetailTitleRow' },
            h('h3', null, detail.name),
            h('div', { className: 'ssDetailActions' },
              detail.description === '' ? null : h(Button, { variant: 'ghost', disabled: summary.busy, onClick: summary.run }, summary.label),
              h(Button, { variant: 'outline', disabled: translation.busy, onClick: translation.run }, h(IconTranslate), translation.label),
              h(Button, {
                variant: 'outline',
                title: t('skills.openFolderHint'),
                onClick: () => {
                  void props.context.api.openFolder({ kind: 'plugin', key: detail.key })
                    .then((res) => props.context.done(t('skills.openedFolder', { path: res.opened })))
                    .catch((err) => props.context.fail(err))
                },
              }, h(IconFolder), t('skills.openFolder')),
              h(Tag, { tone: 'quiet' }, t('plugin.readonly')))),
          detail.description === '' ? null : h('p', null, summary.shown && summary.translated !== null ? summary.translated : detail.description),
          h('span', { className: 'ssMeta' },
            h('span', null, h(PluginStatus, { t, status: detail.status })),
            h('code', null, detail.package),
            h('code', { title: detail.path }, detail.path),
            h('span', null, relative(t, detail.updatedAt)),
            h('span', null, size(detail.bytes)))),
        h('div', { className: 'ssInvocation' },
          h('span', { className: 'ssInvocationLabel' }, t('plugin.invocation')),
          h('span', null, t(`invocation.${invocationOf(detail.invocation)}`)),
          h('span', { className: 'ssInvocationHint' }, t(`plugin.${detail.status ?? 'unregistered'}Hint`))),
        (detail.resources ?? []).length === 0 ? null : h('div', { className: 'ssFolds' },
          h(Fold, { title: t('detail.resources'), meta: String(detail.resources.length) },
            h('ul', { className: 'ssResources' }, detail.resources.map((item) => h('li', { key: item.path },
              h('code', null, item.path), h('span', null, size(item.bytes))))))),
        h(SkillBody, { context: props.context, content: detail.content, translation }))
    }

    /**
     * A skill body with an optional translation.
     *
     * The original stays on screen and stays the default: translation is a
     * reading aid, never a replacement, so a failure only costs the aid. Both
     * detail pages use this one component, which keeps the two tabs behaving
     * the same way.
     */
    /**
     * The translation state of one open skill.
     *
     * It lives beside the detail page rather than inside the body so the
     * control can sit in the header with the other actions, where the reader
     * looks for it; the body only renders whichever text is current.
     */
    function useTranslation(context, kind, skillKey, field = 'body') {
      const t = context.t
      const [translated, setTranslated] = useState(null)
      const [shown, setShown] = useState(false)
      const [busy, setBusy] = useState(false)
      // A different skill must not inherit the previous one's translation.
      const [owner, setOwner] = useState(skillKey)
      if (owner !== skillKey) {
        setOwner(skillKey)
        setTranslated(null)
        setShown(false)
      }

      const run = async () => {
        if (translated !== null) {
          setShown((value) => !value)
          return
        }
        setBusy(true)
        try {
          const answer = await context.api.translate({ kind, key: skillKey, field, target: targetOf(t) })
          setTranslated(answer.text)
          setShown(true)
        } catch (error) {
          // A refused translation is not a page error: the text is still there.
          context.fail(error)
        } finally {
          setBusy(false)
        }
      }

      const key = field === 'description' ? 'translate.short' : 'translate.run'
      return {
        translated,
        shown,
        busy,
        run,
        // Only the short field can hide its label: the header row has no space
        // for a sentence, and the state is visible from the text itself.
        label: busy
          ? t('translate.working')
          : translated === null
            ? t(key)
            : shown
              ? t('translate.hide')
              : t('translate.show'),
      }
    }

    /** The body, showing the translation only while the reader asked for it. */
    function SkillBody(props) {
      const t = props.context.t
      const source = props.content.replace(/^---[\s\S]*?\n---\n?/u, '')
      if (source.trim() === '') return h('p', { className: 'ssMuted' }, t('plugin.noContent'))
      const showing = props.translation !== undefined && props.translation.shown && props.translation.translated !== null
      return h('div', { className: 'ssBody2' },
        h('div', { className: 'ssDoc' }, markdown(showing ? props.translation.translated : source)),
        showing ? h('p', { className: 'ssMuted ssBodyNote' }, t('translate.note')) : null)
    }

    /**
     * One group's switch.
     *
     * A group is on only when every member is on; a partly-off group reads as
     * "部分" and its next click turns everything on, because a mixed group
     * treated as on would switch off skills that were already off.
     */
    function GroupSwitch(props) {
      const t = props.context.t
      const { group } = props
      const busy = props.cluster?.[group.id] === true
      // A group with nothing in it has nothing to switch; a disabled lit
      // control would read as "on" while promising an action.
      if (group.skills.length === 0) return null
      const status = group.status ?? 'on'
      return h('span', {
        className: 'ssGroupSwitch',
        'data-status': status,
        title: status === 'mixed' ? t('group.mixedHint') : t('group.toggle', { name: group.name }),
      },
      busy ? h('span', { className: 'ssSpinner', 'aria-hidden': 'true' }) : null,
      h(IndeterminateSwitch, {
        checked: status === 'on',
        mixed: status === 'mixed',
        label: t('group.toggle', { name: group.name }),
        disabled: busy,
        onChange: (next) => props.context.setGroupOn(group, next),
      }))
    }

    /** Ask for a group name. Used for both create and rename. */
    function GroupDialog(props) {
      const t = props.context.t
      const [name, setName] = useState(props.initial ?? '')
      const [parent, setParent] = useState(props.parent ?? 'fixed:dsh')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const valid = name.trim() !== ''
      const submit = async () => {
        setBusy(true)
        setError(null)
        try {
          await props.onSubmit(name.trim(), parent)
        } catch (reason) {
          setError(errorText(reason))
          setBusy(false)
        }
      }
      return h(Modal, {
        title: props.title,
        onClose: props.onClose,
        footer: [
          error === null ? null : h('span', { key: 'e', className: 'ssFormError' }, error),
          h(Button, { key: 'c', variant: 'ghost', onClick: props.onClose }, t('common.cancel')),
          h(Button, { key: 'o', variant: 'primary', disabled: !valid || busy, onClick: () => void submit() }, t('common.save')),
        ],
      }, h('div', { className: 'ssForm' },
        Array.isArray(props.fixedGroups) && props.fixedGroups.length > 0
          ? h(Field, { label: t('group.parent') }, (control) => h('select', {
            ...control,
            value: parent,
            onChange: (event) => setParent(event.target.value),
          }, props.fixedGroups.map((fg) => h('option', { key: fg.id, value: fg.id }, fg.name))))
          : null,
        h(Field, { label: t('group.name') }, (control) => h('input', {
          ...control,
          value: name,
          maxLength: 60,
          autoFocus: true,
          onChange: (event) => setName(event.target.value),
          onKeyDown: (event) => { if (event.key === 'Enter' && valid && !busy) void submit() },
        }))))
    }

    /** The invocation a skill had before it was switched off, so switching back on returns it. */
    const lastMode = new Map()

    /** One skill: icon, name and one line; Use on hover, and its switch. */
    function SkillRow(props) {
      const t = props.context.t
      const { skill } = props
      const [busy, setBusy] = useState(false)
      const invocation = invocationOf(skill.invocation)
      const on = invocation !== 'off'
      if (on) lastMode.set(skill.key, invocation)
      const toggle = async (next) => {
        setBusy(true)
        try {
          // Switching back on restores the mode this skill had: a skill kept at
          // "/ only" or "model only" must not silently become "both".
          const restore = next ? (lastMode.get(skill.key) ?? 'both') : 'off'
          await props.context.api.invocation({ key: skill.key, ...switchesOf(restore), expectedHash: skill.hash })
          props.context.refresh()
          props.context.done(t('saved.toggle'))
        } catch (error) {
          props.context.fail(error)
        } finally {
          setBusy(false)
        }
      }
      const usable = on && skill.invocation.userInvocable
      return h('div', { className: 'ssRow', draggable: false, onContextMenu: props.onContextMenu, 'data-selected': props.selected ? '' : undefined, 'data-off': on && skill.shadowedBy === undefined ? undefined : '' },
        h('button', { type: 'button', className: 'ssRowMain', onClick: props.onSelect },
          h('span', { className: 'ssIcon', 'aria-hidden': 'true' }, skill.name.slice(0, 1).toUpperCase()),
          h('span', { className: 'ssRowText' },
            h('strong', null,
              h('span', null, skill.name),
              skill.shadowedBy === undefined ? null : h(Tag, { tone: 'quiet', title: skill.shadowedBy }, t('skills.shadowed')),
              // The short label names the mode; the title carries the same
              // sentence the detail page spells out, for a row too narrow to
              // hold it.
              on && invocation !== 'both'
                ? h(Tag, { tone: 'outline', title: t(`invocation.${invocation}Hint`, { name: skill.name }) }, t(`invocation.${invocation}Short`))
                : null),
            h('small', null, skill.description))),
        h('div', { className: 'ssRowActions' },
          usable ? h('button', {
            type: 'button',
            className: 'ssButton ssUse',
            'data-variant': 'outline',
            title: t('skills.useHint', { name: skill.name }),
            onClick: () => props.context.useSkill(skill.name),
          }, t('skills.use')) : null,
          h(Switch, {
            checked: on,
            label: t('skills.toggle', { name: skill.name }),
            disabled: busy,
            onChange: (next) => { void toggle(next) },
          }),
          ))
    }

    function SkillDetail(props) {
      const t = props.context.t
      const translation = useTranslation(props.context, 'own', props.skillKey)
      const summary = useTranslation(props.context, 'own', props.skillKey, 'description')
      const [skill, setSkill] = useState(null)
      const hintId = React.useId()
      // `api` and `fail` are stable; the revision only says when to re-read.
      const [editing, setEditing] = useState(null)
      const [busy, setBusy] = useState(false)
      const [deleting, setDeleting] = useState(false)
      const [comparing, setComparing] = useState(null)
      const [reload, setReload] = useState(0)

      const api = props.context.api
      const fail = props.context.fail
      const revision = props.context.revision
      useEffect(() => {
        let active = true
        api.skill(props.skillKey).then((value) => { if (active) setSkill(value) }).catch(fail)
        return () => { active = false }
      }, [api, fail, props.skillKey, revision, reload])

      if (skill === null) return h(Spinner, { label: t('common.loading') })

      /** Run one write, then say so: a silent save leaves the reader unsure it happened. */
      const write = async (operation, said) => {
        setBusy(true)
        try {
          await operation()
          setReload((value) => value + 1)
          props.context.refresh()
          props.context.done(said)
        } catch (error) {
          props.context.fail(error)
        } finally {
          setBusy(false)
        }
      }

      const invocation = invocationOf(skill.invocation)
      const shadowed = skill.shadowedBy !== undefined
      const usable = invocation !== 'off' && skill.invocation.userInvocable && !shadowed

      return h('article', { className: 'ssDetail' },
        shadowed ? h('p', { className: 'ssWarn' }, t('skills.shadowedBy', { key: skill.shadowedBy })) : null,
        h('header', { className: 'ssDetailHead' },
          h('div', { className: 'ssDetailTitleRow' },
            h('h3', null, skill.name),
            h('div', { className: 'ssDetailActions' },
              usable ? h(Button, { variant: 'primary', onClick: () => props.context.useSkill(skill.name) }, t('skills.use')) : null,
              h(Button, {
                variant: 'outline',
                disabled: busy || shadowed,
                title: t('skills.iterateHint'),
                onClick: () => props.context.iterateSkill(skill),
              }, h(IconSparkle), t('skills.iterate')),
              skill.description === '' ? null : h(Button, { variant: 'ghost', disabled: summary.busy, onClick: summary.run }, summary.label),
              h(Button, { variant: 'outline', disabled: translation.busy, onClick: translation.run }, h(IconTranslate), translation.label),
              h(MoreMenu, {
                label: t('common.more'),
                items: [
                  { id: 'edit', label: t('common.edit'), disabled: busy || shadowed },
                  { id: 'openFolder', label: t('skills.openFolder'), disabled: busy },
                ],
                onSelect: (id) => {
                  if (id === 'edit') setEditing(skill.content)
                  else if (id === 'openFolder') {
                    void props.context.api.openFolder({ kind: 'own', key: skill.key })
                      .then((res) => props.context.done(t('skills.openedFolder', { path: res.opened })))
                      .catch((err) => props.context.fail(err))
                  }
                },
              }))),
          skill.description === '' ? null : h('p', null, summary.shown && summary.translated !== null ? summary.translated : skill.description),
          h('span', { className: 'ssMeta' },
            h('span', null, rootLabel(t, skill.root)),
            h('code', { title: skill.path }, skill.path),
            h('span', null, relative(t, skill.updatedAt)))),
        h('div', { className: 'ssInvocation' },
          h('span', { className: 'ssInvocationLabel' }, t('invocation.label')),
          h('select', {
            value: invocation,
            disabled: busy,
            'aria-label': t('invocation.label'),
            'aria-describedby': hintId,
            onChange: (event) => {
              const next = switchesOf(event.target.value)
              void write(() => props.context.api.invocation({ key: skill.key, ...next, expectedHash: skill.hash }), t('saved.invocation'))
            },
          }, ['both', 'slash', 'model', 'off'].map((value) => h('option', { key: value, value }, t(`invocation.${value}`)))),
          // The four options are one choice over two surfaces; the line spells
          // out what the chosen one means for this skill by name, so the
          // reader never has to infer it from two flag words.
          h('span', { id: hintId, className: 'ssInvocationHint' }, t(`invocation.${invocation}Hint`, { name: skill.name }))),
        skill.whenToUse === undefined ? null : h('p', { className: 'ssWhen' }, skill.whenToUse),
        h(SkillBody, { context: props.context, content: skill.content, translation }),
        h('div', { className: 'ssFolds' },
          h(Fold, { title: t('versions.title'), meta: String(skill.versions.length) },
            skill.versions.length === 0
              ? h('p', { className: 'ssMuted' }, t('versions.empty'))
              : h('ul', { className: 'ssVersions' }, skill.versions.slice().reverse().map((version) => h('li', { key: version.id },
                h('time', { title: version.createdAt }, stamp(version.createdAt)),
                version.hash === skill.hash ? h(Tag, { tone: 'success' }, t('versions.current')) : null,
                h('span', null),
                version.hash === skill.hash ? null : h('button', {
                  type: 'button',
                  className: 'ssLink',
                  onClick: () => {
                    void props.context.api.version(skill.key, version.id)
                      .then((value) => setComparing({ version, content: value.content }))
                      .catch(props.context.fail)
                  },
                }, t('common.compare')),
                version.hash === skill.hash ? null : h('button', {
                  type: 'button',
                  className: 'ssLink',
                  disabled: busy,
                  onClick: () => void write(() => props.context.api.restoreVersion({ key: skill.key, versionId: version.id, expectedHash: skill.hash }), t('saved.version')),
                }, t('versions.restore')))))),
          (skill.resources ?? []).length === 0 ? null : h(Fold, { title: t('skills.files'), meta: String(skill.resources.length) },
            h('div', { className: 'ssResources' }, skill.resources.map((file) => h('code', { key: file }, file))))),
        editing === null ? null : h(Modal, {
          wide: true,
          title: t('editor.title', { name: skill.name }),
          onClose: () => { if (editing === skill.content || window.confirm(t('editor.discard'))) setEditing(null) },
          footer: [
            h(Button, { key: 'cancel', variant: 'ghost', disabled: busy, onClick: () => setEditing(null) }, t('common.cancel')),
            h(Button, {
              key: 'save',
              variant: 'primary',
              disabled: busy || editing === skill.content,
              onClick: () => void write(async () => {
                await props.context.api.save({ key: skill.key, content: editing, expectedHash: skill.hash })
                setEditing(null)
              }, t('saved.skill')),
            }, busy ? t('common.saving') : t('common.save')),
          ],
        }, h('textarea', {
          className: 'ssEditor',
          spellCheck: false,
          value: editing,
          'aria-label': 'SKILL.md',
          onChange: (event) => setEditing(event.target.value),
        })),
        comparing === null ? null : h(Modal, {
          wide: true,
          title: t('versions.compareTitle', { time: stamp(comparing.version.createdAt) }),
          onClose: () => setComparing(null),
          footer: h(Button, { variant: 'ghost', onClick: () => setComparing(null) }, t('common.close')),
        }, h(DiffBlock, { before: comparing.content, after: skill.content, emptyLabel: t('diff.empty') })),
        deleting ? h(Confirm, {
          danger: true,
          title: t('skills.removeTitle'),
          body: `${skill.name} · ${t('skills.removeBody')}`,
          confirmLabel: t('common.delete'),
          cancelLabel: t('common.cancel'),
          busy,
          onClose: () => setDeleting(false),
          onConfirm: () => void (async () => {
            setBusy(true)
            try {
              await props.context.api.remove({ key: skill.key, expectedHash: skill.hash })
              props.context.done(t('skills.removed', { name: skill.name }))
              setDeleting(false)
              props.onDeleted()
              props.context.refresh()
            } catch (error) {
              props.context.fail(error)
            } finally {
              setBusy(false)
            }
          })(),
        }) : null)
    }

    function Fold(props) {
      const [open, setOpen] = useState(false)
      const id = React.useId()
      return h('section', { className: 'ssFold', 'data-open': open ? '' : undefined },
        h('header', null,
          h('button', {
            type: 'button',
            'aria-expanded': open,
            'aria-controls': id,
            onClick: () => setOpen((value) => !value),
          },
          h('span', { className: 'ssChevron', 'aria-hidden': 'true' }, '▾'),
          h('span', null, props.title),
          props.meta === undefined ? null : h('small', null, props.meta))),
        open ? h('div', { id, className: 'ssFoldBody' }, props.children) : null)
    }

    /** A line diff, enough to see what changed between two versions. */
    function DiffBlock(props) {
      const rows = useMemo(() => diffLines(props.before, props.after), [props.before, props.after])
      if (rows.every((row) => row.kind === 'same')) return h('p', { className: 'ssMuted' }, props.emptyLabel)
      return h('div', { className: 'ssDiff' }, rows.slice(0, 800).map((row, index) => h('div', { key: index, 'data-kind': row.kind },
        h('b', null, String(row.line)),
        h('span', null, row.text === '' ? ' ' : row.text))))
    }

    /** Longest-common-subsequence line diff, capped so a huge file cannot hang the page. */
    function diffLines(before, after) {
      const left = before.split('\n')
      const right = after.split('\n')
      if (left.length * right.length > 250000) {
        return [
          ...left.filter((line) => !right.includes(line)).map((text, index) => ({ kind: 'remove', line: index + 1, text })),
          ...right.filter((line) => !left.includes(line)).map((text, index) => ({ kind: 'add', line: index + 1, text })),
        ]
      }
      const table = Array.from({ length: left.length + 1 }, () => new Uint32Array(right.length + 1))
      for (let i = left.length - 1; i >= 0; i -= 1) {
        for (let j = right.length - 1; j >= 0; j -= 1) {
          table[i][j] = left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1])
        }
      }
      const rows = []
      let i = 0
      let j = 0
      while (i < left.length && j < right.length) {
        if (left[i] === right[j]) { rows.push({ kind: 'same', line: j + 1, text: right[j] }); i += 1; j += 1 }
        else if (table[i + 1][j] >= table[i][j + 1]) { rows.push({ kind: 'remove', line: i + 1, text: left[i] }); i += 1 }
        else { rows.push({ kind: 'add', line: j + 1, text: right[j] }); j += 1 }
      }
      while (i < left.length) { rows.push({ kind: 'remove', line: i + 1, text: left[i] }); i += 1 }
      while (j < right.length) { rows.push({ kind: 'add', line: j + 1, text: right[j] }); j += 1 }
      return rows
    }

    function CreateDialog(props) {
      const t = props.context.t
      const writableRoots = useMemo(() => {
        const list = (props.roots ?? []).filter((kind) => !kind.startsWith('third-'))
        return list.length > 0 ? list : ['user-dsh', 'user-agents']
      }, [props.roots])
      const [root, setRoot] = useState(writableRoots.includes('user-dsh') ? 'user-dsh' : writableRoots[0])
      const [group, setGroup] = useState(props.defaultGroup ?? UNGROUPED)
      const [name, setName] = useState('')
      const [description, setDescription] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)

      const targetFixedId = root === 'user-dsh' ? 'fixed:dsh' : root === 'user-agents' ? 'fixed:shared' : 'fixed:third-party'
      const availableSubGroups = useMemo(() => (props.groups ?? []).filter((item) => (item.parent ?? 'fixed:dsh') === targetFixedId), [props.groups, targetFixedId])

      useEffect(() => {
        if (group !== UNGROUPED && !availableSubGroups.some((item) => item.id === group)) {
          setGroup(UNGROUPED)
        }
      }, [availableSubGroups, group])

      const valid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(name) && name.length <= 64 && description.trim() !== ''
      const submit = async () => {
        setBusy(true)
        setError(null)
        try {
          props.onCreated(await props.context.api.create({ name, description: description.trim(), root, group }))
        } catch (reason) {
          setError(errorText(reason))
        } finally {
          setBusy(false)
        }
      }
      return h(Modal, {
        title: t('create.title'),
        onClose: props.onClose,
        footer: [
          error === null ? null : h('span', { key: 'error', className: 'ssFormError' }, error),
          h(Button, { key: 'cancel', variant: 'ghost', onClick: props.onClose }, t('common.cancel')),
          h(Button, { key: 'ok', variant: 'primary', disabled: !valid || busy, onClick: () => void submit() }, t('create.submit')),
        ],
      }, h('div', { className: 'ssForm' },
        h(Field, { label: t('create.name'), hint: t('create.nameHint') }, (control) => h('input', {
          ...control,
          value: name,
          placeholder: 'release-notes',
          onChange: (event) => setName(event.target.value.trim().toLowerCase()),
        })),
        h(Field, { label: t('create.description'), hint: t('create.descriptionHint') }, (control) => h('textarea', {
          ...control,
          rows: 3,
          value: description,
          onChange: (event) => setDescription(event.target.value),
        })),
        h(Field, { label: t('create.root') }, (control) => h('select', {
          ...control,
          value: root,
          onChange: (event) => setRoot(event.target.value),
        }, writableRoots.map((kind) => h('option', { key: kind, value: kind }, rootLabel(t, kind))))),
        h(Field, { label: t('create.group'), hint: t('create.groupHint') }, (control) => h('select', {
          ...control,
          value: group,
          onChange: (event) => setGroup(event.target.value),
        }, [
          h('option', { key: UNGROUPED, value: UNGROUPED }, t('create.noSubGroup')),
          ...availableSubGroups.map((item) => h('option', { key: item.id, value: item.id }, item.name)),
        ]))))
    }

    function TrashPage(props) {
      const t = props.context.t
      const entries = props.entries
      const [busy, setBusy] = useState(false)
      const [purging, setPurging] = useState(null)
      const [emptying, setEmptying] = useState(false)

      if (entries === null) return h(Spinner, { label: t('common.loading') })

      const run = async (operation, after) => {
        setBusy(true)
        try {
          await operation()
          after()
          props.context.refresh()
        } catch (error) {
          props.context.fail(error)
        } finally {
          setBusy(false)
        }
      }

      return h('article', { className: 'ssDetail' },
        h('header', { className: 'ssDetailHead' },
          h('div', null,
            h('h3', null, t('trash.title')),
            h('p', null, t('trash.body'))),
          entries.length === 0 ? null : h('div', { className: 'ssDetailActions' },
            h(Button, { variant: 'outline', disabled: busy, onClick: () => setEmptying(true) }, t('trash.empty')))),
        entries.length === 0
          ? h(Empty, { glyph: '×', title: t('trash.emptyTitle') }, t('trash.emptyBody'))
          : h('ul', { className: 'ssVersions ssTrashList' }, entries.map((entry) => h('li', { key: entry.id },
            h('span', { className: 'ssIcon', 'aria-hidden': 'true' }, entry.name.slice(0, 1).toUpperCase()),
            h('span', { className: 'ssRowText' },
              h('strong', null, entry.name),
              h('small', null, t('trash.meta', { time: stamp(entry.trashedAt), size: size(entry.bytes) })),
              h('small', { title: entry.originalPath }, h('code', null, entry.originalPath)),
              h('span', { className: 'ssTrashTags' },
                h(Tag, { tone: 'quiet' }, rootLabel(t, entry.root)),
                h(Tag, { tone: 'quiet' }, t(entry.kind === 'file' ? 'trash.file' : 'trash.bundle')))),
            h('span', { className: 'ssTrashActions' },
              h(Button, {
                variant: 'ghost',
                disabled: busy,
                title: t('skills.openFolderHint'),
                onClick: () => {
                  void props.context.api.openFolder({ kind: 'trash', id: entry.id })
                    .catch((err) => props.context.fail(err))
                },
              }, h(IconFolder), t('skills.openFolder')),
              h(Button, {
                variant: 'outline',
                disabled: busy,
                title: t('trash.restoreHint'),
                onClick: () => void run(
                  () => props.context.api.restoreTrash({ id: entry.id }),
                  () => props.context.done(t('trash.restored', { name: entry.name })),
                ),
              }, t('common.restore')),
              h(Button, { variant: 'ghost', disabled: busy, onClick: () => setPurging(entry) }, t('trash.purge')))))),
        purging === null ? null : h(PurgeDialog, {
          t,
          entry: purging,
          busy,
          onClose: () => setPurging(null),
          onConfirm: () => void run(
            () => props.context.api.purgeTrash({ id: purging.id }),
            () => {
              props.context.done(t('trash.purged', { name: purging.name }))
              setPurging(null)
            },
          ),
        }),
        emptying ? h(Confirm, {
          danger: true,
          title: t('trash.clearTitle', { count: entries.length }),
          body: t('trash.clearBody'),
          confirmLabel: t('trash.empty'),
          cancelLabel: t('common.cancel'),
          busy,
          onClose: () => setEmptying(false),
          onConfirm: () => void run(
            () => props.context.api.emptyTrash(),
            () => {
              props.context.done(t('trash.emptied', { count: entries.length }))
              setEmptying(false)
            },
          ),
        }) : null)
    }

    function PurgeDialog(props) {
      const t = props.t
      return h(Confirm, {
        danger: true,
        title: t('trash.purgeTitle', { name: props.entry.name }),
        body: t('trash.purgeBody'),
        confirmLabel: t('trash.purge'),
        cancelLabel: t('common.cancel'),
        busy: props.busy,
        onClose: props.onClose,
        onConfirm: props.onConfirm,
      })
    }

    /* --------------------------------------------------------------- settings */

    /**
     * The plugin's preferences, shared by the detail page and the composer.
     *
     * A tiny observable rather than a hook: the detail page writes it, and the
     * composer button — mounted in a different slot, possibly in another
     * session — must disappear the moment the switch flips, without a reload.
     */
    const settingsStore = (() => {
      let value = { composerButton: true }
      const listeners = new Set()
      let loaded = null
      return {
        getSnapshot: () => value,
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        /** Read once from the Host; later callers share the same request. */
        load() {
          loaded ??= api.settings()
            .then((next) => {
              value = { composerButton: next.composerButton !== false }
              for (const listener of listeners) listener()
              return value
            })
            .catch(() => value)
          return loaded
        },
        async set(next) {
          const previous = value
          value = { composerButton: next.composerButton !== false }
          for (const listener of listeners) listener()
          try {
            await api.settingsSave(value)
          } catch (error) {
            value = previous
            for (const listener of listeners) listener()
            throw error
          }
        },
      }
    })()

    /* ------------------------------------------------------- the composer link */

    /** Where `/name` goes in a draft: first, once, ahead of what is already typed. */
    function draftWithSkill(draft, name) {
      const token = `/${name}`
      if (new RegExp(`(^|\\s)${token.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}(\\s|$)`, 'u').test(draft)) return draft
      const rest = draft.trimStart()
      return rest === '' ? `${token} ` : `${token} ${rest}`
    }

    /**
     * A request no composer has taken yet.
     *
     * Our panel replaces the Conversation, so the composer that would take
     * `/name` is unmounted at the moment "Use" runs; the request waits here for
     * the composer that mounts when the page returns to the conversation.
     */
    let pending

    /**
     * Ask the open composer to take `/name`, queueing it when none is mounted.
     * @returns whether a composer took it at once.
     */
    function requestSkillUse(name) {
      const detail = { mode: 'skill', name, handled: false }
      window.dispatchEvent(new CustomEvent(USE_EVENT, { detail }))
      pending = detail.handled ? undefined : { detail, at: Date.now() }
      return detail.handled
    }

    /** 注入模板提示词到输入框（不自动发送），若当前未挂载输入框则排队等待切回会话后自动填入 */
    function requestComposerDraft(text) {
      const detail = { mode: 'draft', text, handled: false }
      window.dispatchEvent(new CustomEvent(USE_EVENT, { detail }))
      pending = detail.handled ? undefined : { detail, at: Date.now() }
      return detail.handled
    }

    /**
     * The composer's skill picker: a button beside the plus control that picks
     * a skill without typing `/name`.
     *
     * It writes the same `/name` token the slash gesture would, so nothing
     * downstream changes: DSH still adjudicates the literal text on send. The
     * button exists because the slash gesture is invisible unless you already
     * know it.
     */
    function SkillPicker(props) {
      const [open, setOpen] = useState(false)
      const [catalog, setCatalog] = useState(null)
      const [query, setQuery] = useState('')
      const [place, setPlace] = useState(null)
      const ref = useRef(null)
      const t = props.t

      /*
       * The list is every skill the composer can actually take, which is not
       * only what lives under the local skill roots.
       *
       * DSH resolves `/name` against its own registry, and that registry also
       * carries skills bundled inside installed plugins — those never appear in
       * this plugin's own catalog scan, because that scan reads directories and
       * plugin skills live in node_modules. Reading both keeps the button and
       * the slash gesture offering the same set: a skill you can type must be a
       * skill you can click.
       *
       * Only `loaded` plugin skills are offered. A `scoped` one loads solely
       * inside its plugin's own mode, and an `unregistered` one never loads at
       * all, so listing either would write a token DSH then refuses.
       */
      useEffect(() => {
        if (!open || catalog !== null) return undefined
        let active = true
        Promise.all([
          api.catalog().then((value) => value.skills.filter((skill) => skill.invocation.userInvocable && skill.shadowedBy === undefined)),
          // A profile without the plugin tab's endpoint still gets the local list.
          api.pluginSkills()
            .then((value) => (value.skills ?? [])
              .filter((skill) => skill.status === 'loaded' && skill.invocation.userInvocable)
              .map((skill) => ({ ...skill, root: 'plugin', plugin: skill.package })))
            .catch(() => []),
        ]).then(([own, bundled]) => {
          if (active) setCatalog([...own, ...bundled])
        }).catch(() => { if (active) setCatalog([]) })
        return () => { active = false }
      }, [open, catalog])

      const measure = useCallback(() => {
        const trigger = ref.current?.firstChild
        if (trigger === undefined || trigger === null) return
        const box = trigger.getBoundingClientRect()
        const width = 300
        const below = box.bottom + 6
        const space = window.innerHeight - below
        const flip = space < 260 && box.top > 280
        setPlace({
          top: flip ? undefined : below,
          bottom: flip ? window.innerHeight - box.top + 6 : undefined,
          left: Math.max(8, Math.min(box.left, window.innerWidth - width - 8)),
          width,
        })
      }, [])

      useEffect(() => {
        if (!open) return undefined
        measure()
        const close = (event) => {
          if (ref.current !== null && ref.current.contains(event.target)) return
          if (event.target instanceof Element && event.target.closest('.ssPicker') !== null) return
          setOpen(false)
        }
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          setOpen(false)
          ref.current?.querySelector('button')?.focus()
        }
        window.addEventListener('mousedown', close)
        window.addEventListener('keydown', onKey)
        window.addEventListener('resize', measure)
        window.addEventListener('scroll', measure, true)
        return () => {
          window.removeEventListener('mousedown', close)
          window.removeEventListener('keydown', onKey)
          window.removeEventListener('resize', measure)
          window.removeEventListener('scroll', measure, true)
        }
      }, [open, measure])

      const pick = (skill) => {
        requestSkillUse(skill.name)
        setOpen(false)
        setQuery('')
      }

      const visible = (catalog ?? []).filter((skill) => {
        const needle = query.trim().toLowerCase()
        return needle === '' || skill.name.toLowerCase().includes(needle)
          || String(skill.description).toLowerCase().includes(needle)
      })

      const panel = open
        ? createPortal(h('div', {
          className: 'ssPicker',
          role: 'dialog',
          'aria-label': t('picker.title'),
          style: place === null
            ? { position: 'fixed', visibility: 'hidden', top: '0px', left: '0px', width: '300px' }
            : {
              position: 'fixed',
              top: place.top === undefined ? undefined : `${place.top}px`,
              bottom: place.bottom === undefined ? undefined : `${place.bottom}px`,
              left: `${place.left}px`,
              width: `${place.width}px`,
            },
        },
        h('header', { className: 'ssPickerHead' },
          h('input', {
            type: 'search',
            className: 'ssSearch',
            value: query,
            autoFocus: true,
            placeholder: t('picker.search'),
            'aria-label': t('picker.search'),
            onChange: (event) => setQuery(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter' && visible.length > 0) pick(visible[0])
            },
          })),
        catalog === null
          ? h('p', { className: 'ssMuted ssPickerNote' }, t('common.loading'))
          : visible.length === 0
            ? h('p', { className: 'ssMuted ssPickerNote' },
              catalog.length === 0 ? t('picker.empty') : t('skills.noMatch'))
            : h('ul', { className: 'ssPickerList' }, visible.map((skill) => h('li', { key: skill.key },
              h('button', {
                type: 'button',
                className: 'ssPickerItem',
                onClick: () => pick(skill),
              },
              h('strong', null, skill.name),
              h('small', null, skill.description))))),
        h('footer', { className: 'ssPickerFoot' },
          h('button', {
            type: 'button',
            className: 'ssLink',
            onClick: () => {
              setOpen(false)
              try { props.openPanel?.() } catch { /* a composition without panels keeps the composer */ }
            },
          }, t('picker.manage')))), document.body)
        : null

      return h('span', { className: 'ssPickerAnchor', ref },
        h('button', {
          type: 'button',
          className: 'ssPickerButton',
          'aria-label': t('picker.open'),
          title: t('picker.open'),
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          onMouseDown: (event) => event.preventDefault(),
          onClick: () => setOpen((value) => !value),
        }, h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', 'aria-hidden': 'true' },
          h('path', { d: 'M8 1.9l1.75 3.55 3.9.57-2.82 2.75.66 3.89L8 10.83l-3.49 1.83.66-3.89L2.35 6.02l3.9-.57L8 1.9Z', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round' }))),
        panel)
    }

    /**
     * Mounted in the composer row; renders nothing and answers "Use" for its
     * own session by putting `/name` into that session's draft.
     *
     * Without `useInput` there is no draft to append to, so the request is left
     * queued rather than overwriting whatever the reader already typed.
     */
    function SkillUseBridge(props) {
      const useInput = props.useInput
      const draft = useInput === undefined ? undefined : useInput((state) => state.draft)
      const latest = useRef(draft)
      latest.current = draft
      useEffect(() => {
        const take = (detail) => {
          if (detail === undefined || detail.handled || props.inputActions === undefined || useInput === undefined) return
          if (detail.mode === 'draft') {
            props.inputActions.setDraft(String(detail.text ?? ''))
          } else {
            props.inputActions.setDraft(draftWithSkill(latest.current ?? '', detail.name))
          }
          detail.handled = true
          if (pending?.detail === detail) pending = undefined
        }
        if (pending !== undefined && Date.now() - pending.at < PENDING_MS) take(pending.detail)
        const listener = (event) => take(event.detail)
        window.addEventListener(USE_EVENT, listener)
        return () => window.removeEventListener(USE_EVENT, listener)
      }, [props.inputActions])
      return null
    }

    /* --------------------------------------------------------------- the shell */

    const icon = (props) => h('span', { 'data-dsh-part': 'skill-workshop-icon', style: { display: 'inline-flex' } },
      h('svg', { viewBox: '0 0 16 16', width: props?.size ?? 16, height: props?.size ?? 16, fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M2.2 3.4A1.2 1.2 0 0 1 3.4 2.2h3.1c.6 0 1.2.3 1.5.8.3-.5.9-.8 1.5-.8h3.1a1.2 1.2 0 0 1 1.2 1.2v8.8a.6.6 0 0 1-.7.6c-1.4-.2-3-.1-4.3.7a1.5 1.5 0 0 1-1.6 0c-1.3-.8-2.9-.9-4.3-.7a.6.6 0 0 1-.7-.6V3.4Z',
          stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round',
        }),
        h('path', { d: 'M8 3v10.2', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' })))

    const CSS_ID = 'dsh-skill-workshop/styles'

    function installStyles() {
      if (typeof document === 'undefined') return () => {}
      let tag = document.querySelector(`style[data-plugin-css=${JSON.stringify(CSS_ID)}]`)
      if (tag === null) {
        tag = document.createElement('style')
        tag.dataset.pluginCss = CSS_ID
        document.head.appendChild(tag)
      }
      tag.textContent = "/*\n * 技能管理 (dsh-skill-workshop).\n * Modern, quiet, high-contrast workspace built on DSH theme tokens with clean\n * fallbacks so it renders crisply in both light and dark modes.\n */\n\n.ssShell {\n  --ss-head-top: 46px;\n  --ss-bg: var(--dsw-alias-bg-base, #f8fafc);\n  --ss-layer-1: var(--dsw-alias-bg-layer-1, #ffffff);\n  --ss-fill: var(--dsw-alias-bg-module-platform, #f1f5f9);\n  --ss-input: var(--dsw-alias-bg-layer-1, #ffffff);\n  --ss-text: var(--dsw-alias-label-primary, #0f172a);\n  --ss-muted: var(--dsw-alias-label-secondary, #475569);\n  --ss-faint: var(--dsw-alias-label-tertiary, #64748b);\n  --ss-line: var(--dsw-alias-border-l2, rgba(148, 163, 184, 0.24));\n  --ss-line-strong: var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.38));\n  --ss-field-line: var(--dsw-alias-border-l4, rgba(148, 163, 184, 0.42));\n  --ss-card-line: var(--dsw-alias-settings-card-stroke, rgba(148, 163, 184, 0.26));\n  --ss-accent: var(--dsw-alias-state-business-primary, #2563eb);\n  --ss-hover: var(--dsw-alias-interactive-bg-hover, rgba(148, 163, 184, 0.12));\n  --ss-danger: var(--dsw-alias-state-error-primary, #dc2626);\n  --ss-success: var(--dsw-alias-state-success-primary, #16a34a);\n  --ss-warn: var(--dsw-alias-state-warn-primary, #d97706);\n  --ss-focus: var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #2563eb));\n  --ss-code: var(--ds-font-family-code, \"SFMono-Regular\", Consolas, \"Liberation Mono\", Menlo, monospace);\n  --ss-sans: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, \"Segoe UI\", \"PingFang SC\", \"Microsoft YaHei\", sans-serif);\n  --ss-radius-sm: var(--dsw-radius-sm, 6px);\n  --ss-radius-md: var(--dsw-radius-md, 10px);\n  --ss-radius-lg: var(--dsw-radius-lg, 14px);\n  --ss-shadow-sm: 0 1px 2px rgb(0 0 0 / 4%), 0 1px 1px rgb(0 0 0 / 2%);\n  --ss-shadow-md: 0 8px 24px rgb(0 0 0 / 12%), 0 2px 6px rgb(0 0 0 / 6%);\n\n  box-sizing: border-box;\n  display: flex;\n  min-width: 0;\n  min-height: 0;\n  flex-direction: column;\n  overflow: hidden;\n  height: 100%;\n  color: var(--ss-text);\n  background: var(--ss-bg);\n  font: 13px/20px var(--ss-sans);\n  -webkit-tap-highlight-color: transparent;\n}\n\nhtml[data-windows-titlebar] .ssShell { --ss-head-top: 46px; }\nhtml[data-platform='darwin'] .ssShell { --ss-head-top: var(--dsh-frame-top-clearance, 48px); }\nhtml[data-platform='darwin'][data-fullscreen] .ssShell { --ss-head-top: 20px; }\nhtml[data-windows-titlebar][data-fullscreen] .ssShell { --ss-head-top: 16px; }\nhtml:not([data-platform]):not([data-windows-titlebar]) .ssShell { --ss-head-top: 24px; }\n\n.ssShell *,\n.ssShell *::before,\n.ssShell *::after { box-sizing: border-box; }\n:where(.ssShell) :where(button, input, select, textarea) { color: inherit; font: inherit; }\n.ssShell button:focus-visible,\n.ssShell input:focus-visible,\n.ssShell select:focus-visible,\n.ssShell textarea:focus-visible,\n.ssShell summary:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--ss-focus); outline-offset: 2px; }\n.ssShell :is(textarea, input:not([type='checkbox'], [type='radio'])):focus-visible { outline: none; }\n.ssShell input[type='search']:focus-visible { outline: none; }\n.ssShell code { font-family: var(--ss-code); font-size: .92em; }\n\n/* ---- header & segmented tabs ---------------------------------------------- */\n\n.ssHead {\n  display: flex;\n  flex: none;\n  flex-direction: column;\n  gap: 10px;\n  padding-bottom: 12px;\n  border-bottom: 1px solid var(--ss-line);\n  background: var(--ss-bg);\n}\n\n.ssMasthead {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 16px;\n  padding: var(--ss-head-top, 46px) 64px 0;\n  text-align: center;\n}\n\n.ssHeading {\n  display: flex;\n  min-width: 0;\n  flex: 1;\n  flex-direction: column;\n  align-items: center;\n  gap: 3px;\n}\n\n.ssHeadingRow {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 10px;\n}\n\n.ssBrandBadge {\n  display: grid;\n  width: 28px;\n  height: 28px;\n  flex: none;\n  place-items: center;\n  border-radius: 8px;\n  color: var(--ss-accent);\n  background: color-mix(in srgb, var(--ss-accent) 12%, transparent);\n  border: 1px solid color-mix(in srgb, var(--ss-accent) 22%, transparent);\n}\n\n.ssHeading h2 {\n  margin: 0;\n  font-size: 16px;\n  font-weight: 600;\n  letter-spacing: -0.01em;\n  line-height: 24px;\n}\n\n.ssHeading p {\n  margin: 0;\n  overflow: hidden;\n  color: var(--ss-faint);\n  font-size: 12px;\n  line-height: 18px;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.ssMastheadActions {\n  position: absolute;\n  right: 24px;\n  top: var(--ss-head-top, 46px);\n  display: flex;\n  flex: none;\n  align-items: center;\n  gap: 8px;\n}\n\n.ssTabs {\n  display: inline-flex;\n  align-self: center;\n  min-width: 0;\n  flex: none;\n  gap: 4px;\n  overflow-x: auto;\n  margin: 0 24px;\n  padding: 3px;\n  border-radius: var(--ss-radius-md);\n  background: var(--ss-fill);\n  border: 1px solid var(--ss-line);\n  scrollbar-width: none;\n}\n.ssTabs::-webkit-scrollbar { display: none; }\n.ssTabs button {\n  position: relative;\n  min-width: max-content;\n  border: 0;\n  border-radius: calc(var(--ss-radius-md) - 3px);\n  padding: 5px 14px;\n  color: var(--ss-muted);\n  background: transparent;\n  font-size: 12.5px;\n  font-weight: 500;\n  line-height: 18px;\n  cursor: pointer;\n  transition: color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;\n}\n.ssTabs button:hover { color: var(--ss-text); }\n.ssTabs button[data-active] {\n  color: var(--ss-text);\n  background: var(--ss-layer-1);\n  box-shadow: 0 1px 2px rgb(0 0 0 / 8%);\n}\n\n.ssBody {\n  flex: 1;\n  min-height: 0;\n  overflow-y: auto;\n  overscroll-behavior-y: contain;\n  padding: 16px 24px 24px;\n}\n\n.ssPage {\n  display: flex;\n  min-width: 0;\n  flex-direction: column;\n  gap: 12px;\n  animation: ss-arrive 200ms cubic-bezier(.2, 0, 0, 1);\n}\n\n@keyframes ss-arrive {\n  from { opacity: 0; transform: translateY(4px); }\n  to { opacity: 1; transform: none; }\n}\n@keyframes ss-spin {\n  to { transform: rotate(360deg); }\n}\n\n/* ---- text, links, feedback ------------------------------------------------ */\n\n.ssMuted { margin: 0; color: var(--ss-faint); font-size: 12px; line-height: 18px; }\n.ssBusy { display: inline-flex; align-items: center; gap: 8px; padding: 10px 0; color: var(--ss-muted); font-size: 12px; line-height: 18px; }\n.ssSpinner {\n  width: 14px;\n  height: 14px;\n  flex: none;\n  border: 1.5px solid var(--ss-line-strong);\n  border-top-color: var(--ss-accent);\n  border-radius: 999px;\n  animation: ss-spin 760ms linear infinite;\n}\n\n.ssLink {\n  border: 0;\n  border-radius: 5px;\n  padding: 2px 6px;\n  color: var(--ss-accent);\n  background: transparent;\n  font: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  line-height: 18px;\n  cursor: pointer;\n  transition: background-color 120ms ease;\n}\n.ssLink:hover { background: color-mix(in srgb, var(--ss-accent) 10%, transparent); }\n\n.ssAlert,\n.ssNotice {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  margin-bottom: 12px;\n  padding: 9px 12px 9px 14px;\n  border-radius: var(--ss-radius-md);\n  border: 1px solid transparent;\n  color: var(--ss-text);\n  font-size: 12.5px;\n  line-height: 18px;\n}\n.ssAlert {\n  background: color-mix(in srgb, var(--ss-danger) 8%, var(--ss-layer-1));\n  border-color: color-mix(in srgb, var(--ss-danger) 24%, transparent);\n}\n.ssNotice {\n  background: color-mix(in srgb, var(--ss-success) 8%, var(--ss-layer-1));\n  border-color: color-mix(in srgb, var(--ss-success) 24%, transparent);\n}\n.ssAlert > span,\n.ssNotice > span { min-width: 0; flex: 1; overflow-wrap: anywhere; }\n.ssAlertDetail { flex: 1 1 100%; min-width: 0; }\n.ssAlertDetail summary { width: fit-content; color: var(--ss-muted); cursor: pointer; }\n.ssAlertDetail ul { display: grid; gap: 4px; margin: 6px 0 0; padding: 0; list-style: none; }\n.ssAlertDetail li { display: flex; gap: 8px; min-width: 0; }\n.ssAlertDetail code { flex: none; color: var(--ss-text); font: 11px/18px var(--ss-code); }\n.ssAlertDetail li > span { min-width: 0; overflow-wrap: anywhere; color: var(--ss-muted); }\n.ssAlert:has(.ssAlertDetail) { flex-wrap: wrap; }\n\n.ssDismiss {\n  display: grid;\n  width: 22px;\n  height: 22px;\n  flex: none;\n  place-items: center;\n  border: 0;\n  border-radius: var(--ss-radius-sm);\n  padding: 0;\n  color: inherit;\n  background: transparent;\n  font-size: 16px;\n  line-height: 1;\n  opacity: .6;\n  cursor: pointer;\n  transition: opacity 120ms ease, background-color 120ms ease;\n}\n.ssDismiss:hover { background: var(--ss-hover); opacity: 1; }\n\n.ssWarn {\n  margin: 0;\n  padding: 10px 12px;\n  border-radius: var(--ss-radius-md);\n  border: 1px solid color-mix(in srgb, var(--ss-warn) 28%, transparent);\n  color: var(--ss-text);\n  background: color-mix(in srgb, var(--ss-warn) 10%, var(--ss-layer-1));\n  font-size: 12px;\n  line-height: 18px;\n}\n\n/* ---- quiet buttons -------------------------------------------------------- */\n\n.ssIconButton {\n  display: grid;\n  width: 30px;\n  height: 30px;\n  flex: none;\n  place-items: center;\n  border: 1px solid transparent;\n  border-radius: var(--ss-radius-sm);\n  padding: 0;\n  color: var(--ss-muted);\n  background: transparent;\n  cursor: pointer;\n  transition: color 120ms ease, background-color 120ms ease, border-color 120ms ease;\n}\n.ssIconButton:hover:not(:disabled),\n.ssIconButton[aria-expanded='true'] {\n  color: var(--ss-text);\n  background: var(--ss-hover);\n  border-color: var(--ss-line);\n}\n.ssIconButton:disabled { cursor: default; opacity: .45; }\n\n/* ---- empty states --------------------------------------------------------- */\n\n.ssEmpty {\n  display: grid;\n  min-height: 300px;\n  place-content: center;\n  justify-items: center;\n  gap: 8px;\n  padding: 24px;\n  animation: ss-arrive 240ms cubic-bezier(.2, 0, 0, 1);\n}\n.ssEmptyGlyph {\n  display: grid;\n  width: 44px;\n  height: 44px;\n  place-items: center;\n  border-radius: 12px;\n  color: var(--ss-muted);\n  background: var(--ss-fill);\n  border: 1px solid var(--ss-line);\n  font-size: 20px;\n  line-height: 1;\n}\n.ssEmptyTitle { margin: 2px 0 0; font-size: 14px; font-weight: 600; line-height: 22px; }\n.ssEmptyBody { margin: 0; max-width: 44ch; color: var(--ss-muted); font-size: 12.5px; line-height: 19px; text-align: center; }\n.ssEmptyActions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 6px; }\n\n/* ---- list and detail split ------------------------------------------------ */\n\n.ssSplit {\n  display: grid;\n  min-height: 520px;\n  grid-template-columns: minmax(236px, 276px) minmax(0, 1fr);\n  gap: 14px;\n}\n\n.ssList,\n.ssPane {\n  min-width: 0;\n  background: var(--ss-layer-1);\n  border: 1px solid var(--ss-card-line);\n  border-radius: var(--ss-radius-lg);\n  box-shadow: var(--ss-shadow-sm);\n}\n\n.ssList {\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  padding-bottom: 8px;\n}\n\n.ssPane {\n  padding: clamp(18px, 2.2vw, 26px);\n  overflow: hidden;\n}\n\n.ssSkillsSplit { height: max(380px, calc(100dvh - 220px)); min-height: 0; }\n.ssSkillsSplit > .ssList,\n.ssSkillsSplit > .ssPane { min-height: 0; overflow-y: auto; overscroll-behavior-y: contain; }\n.ssSkillsSplit > .ssList > * { flex-shrink: 0; }\n.ssSkillsSplit > .ssList { height: 100%; }\n\n.ssListBar {\n  position: sticky;\n  top: 0;\n  z-index: 2;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 10px 10px 9px;\n  background: var(--ss-layer-1);\n  border-bottom: 1px solid var(--ss-line);\n}\n.ssSearchWrap {\n  position: relative;\n  display: flex;\n  align-items: center;\n  width: 100%;\n}\n.ssSearchIcon {\n  position: absolute;\n  left: 10px;\n  color: var(--ss-faint);\n  pointer-events: none;\n}\n.ssSearchWrap .ssSearch { padding-left: 30px; }\n.ssListBarBtns {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 8px;\n}\n.ssListBarBtns .ssButton { width: 100%; }\n\n.ssSearch {\n  width: 100%;\n  min-width: 0;\n  height: 30px;\n  border: 1px solid var(--ss-field-line);\n  border-radius: var(--ss-radius-sm);\n  outline: 0;\n  padding: 0 10px;\n  color: var(--ss-text);\n  background: var(--ss-fill);\n  font: inherit;\n  font-size: 12.5px;\n  line-height: 28px;\n  transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;\n}\n.ssSearch::placeholder { color: var(--ss-faint); }\n.ssSearch:focus {\n  border-color: var(--ss-accent);\n  background: var(--ss-input);\n  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ss-accent) 14%, transparent);\n}\n\n.ssListNote { margin: 0; padding: 20px 16px; color: var(--ss-faint); font-size: 12px; line-height: 18px; text-align: center; }\n\n.ssListGroup {\n  margin: 5px 8px 0;\n  border: 1px solid var(--ss-line);\n  border-radius: var(--ss-radius-md);\n  background: color-mix(in srgb, var(--ss-fill) 45%, var(--ss-layer-1));\n  overflow: hidden;\n  transition: border-color 140ms ease, background-color 140ms ease;\n}\n.ssListGroup:hover { border-color: var(--ss-line-strong); }\n.ssListGroup h5 {\n  display: flex;\n  align-items: center;\n  margin: 0;\n  padding: 5px 8px;\n  color: var(--ss-text);\n  font-size: 12px;\n  font-weight: 600;\n  letter-spacing: .01em;\n  line-height: 20px;\n  transition: background-color 120ms ease;\n}\n.ssListGroup h5:hover { background: var(--ss-hover); }\n\n.ssGroupToggle {\n  display: flex;\n  width: 100%;\n  align-items: center;\n  gap: 6px;\n  border: 0;\n  padding: 4px 0;\n  color: inherit;\n  background: transparent;\n  font: inherit;\n  text-align: start;\n  cursor: pointer;\n}\n.ssGroupToggle > :nth-child(2) { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; }\n.ssGroupToggle > :last-child { flex: none; }\n.ssGroupToggle small { display: block; overflow: hidden; font-size: 10px; font-weight: 400; text-overflow: ellipsis; }\n\n/* Skill row */\n.ssIcon {\n  display: grid;\n  width: 32px;\n  height: 32px;\n  flex: none;\n  place-items: center;\n  border-radius: 9px;\n  color: var(--ss-accent);\n  background: color-mix(in srgb, var(--ss-accent) 10%, var(--ss-fill));\n  border: 1px solid color-mix(in srgb, var(--ss-accent) 16%, transparent);\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 1;\n  transition: color 140ms ease, background-color 140ms ease, border-color 140ms ease;\n}\n\n.ssRow {\n  position: relative;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  margin: 2px 8px 0;\n  padding-right: 8px;\n  border-radius: var(--ss-radius-md);\n  border: 1px solid transparent;\n  transition: background-color 140ms ease, border-color 140ms ease;\n}\n.ssRow:hover { background: var(--ss-hover); }\n.ssRow[data-selected],\n.ssRow[data-active] {\n  background: color-mix(in srgb, var(--ss-accent) 8%, var(--ss-fill));\n  border-color: color-mix(in srgb, var(--ss-accent) 22%, transparent);\n}\n.ssRow[data-selected]::before,\n.ssRow[data-active]::before {\n  content: '';\n  position: absolute;\n  left: 2px;\n  top: 8px;\n  bottom: 8px;\n  width: 3px;\n  border-radius: 999px;\n  background: var(--ss-accent);\n  box-shadow: 0 0 8px color-mix(in srgb, var(--ss-accent) 60%, transparent);\n}\n.ssRow[data-selected] .ssIcon,\n.ssRow[data-active] .ssIcon {\n  color: #fff;\n  background: var(--ss-accent);\n  border-color: var(--ss-accent);\n}\n.ssRow[data-off] .ssRowText { opacity: .55; }\n.ssRow[data-off] .ssIcon {\n  color: var(--ss-faint);\n  background: var(--ss-fill);\n  border-color: var(--ss-line);\n}\n\n.ssRowMain {\n  display: flex;\n  min-width: 0;\n  flex: 1;\n  align-items: center;\n  gap: 10px;\n  border: 0;\n  padding: 8px 0 8px 9px;\n  color: var(--ss-text);\n  background: transparent;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n.ssRowMain:focus-visible { border-radius: var(--ss-radius-md); outline: none; box-shadow: inset 0 0 0 2px var(--ss-focus); }\n\n.ssRowText { display: grid; min-width: 0; gap: 2px; transition: opacity 140ms ease; }\n.ssRowText strong {\n  display: flex;\n  min-width: 0;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 3px 6px;\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 19px;\n  white-space: nowrap;\n}\n.ssRowText strong > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n.ssRowText small { overflow: hidden; color: var(--ss-faint); font-size: 11.5px; line-height: 17px; text-overflow: ellipsis; white-space: nowrap; }\n\n.ssRowActions { display: flex; flex: none; align-items: center; gap: 6px; }\n.ssUse { opacity: 0; transform: translateX(4px); pointer-events: none; transition: opacity 140ms ease, transform 160ms cubic-bezier(.2, 0, 0, 1); }\n.ssRow:hover .ssUse,\n.ssRow:focus-within .ssUse { opacity: 1; transform: none; pointer-events: auto; }\n@media (hover: none) { .ssUse { opacity: 1; transform: none; pointer-events: auto; } }\n\n.ssProblems { margin: 12px 12px 4px; color: var(--ss-faint); font-size: 12px; line-height: 18px; }\n.ssProblems summary { width: fit-content; border-radius: 5px; padding: 0 2px; cursor: pointer; }\n.ssProblems summary:hover { color: var(--ss-muted); }\n.ssProblems ul { display: grid; gap: 6px; margin: 8px 0 0; padding: 0; list-style: none; }\n.ssProblems li { display: grid; gap: 2px; }\n.ssProblems code { color: var(--ss-muted); font: 11px/16px var(--ss-code); }\n\n/* ---- detail view ---------------------------------------------------------- */\n\n.ssDetail {\n  display: grid;\n  min-width: 0;\n  grid-template-columns: minmax(0, 1fr);\n  gap: 16px;\n  animation: ss-arrive 180ms cubic-bezier(.2, 0, 0, 1);\n}\n\n.ssDetailHead {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding-bottom: 14px;\n  border-bottom: 1px solid var(--ss-line);\n}\n.ssDetailTitleRow {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px 12px;\n  width: 100%;\n  min-width: 0;\n}\n.ssDetailTitleRow h3 {\n  flex: 1 1 160px;\n  min-width: 0;\n  margin: 0;\n  overflow-wrap: anywhere;\n  font-size: 18px;\n  font-weight: 600;\n  letter-spacing: -0.01em;\n  line-height: 26px;\n}\n.ssDetailHead p {\n  width: 100%;\n  min-width: 0;\n  margin: 0;\n  color: var(--ss-muted);\n  font-size: 13px;\n  line-height: 20px;\n  overflow-wrap: anywhere;\n}\n\n.ssDetailActions {\n  display: flex;\n  flex: none;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 6px;\n}\n\n.ssMeta {\n  display: flex;\n  min-width: 0;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  margin-top: 2px;\n  color: var(--ss-faint);\n  font-size: 11.5px;\n  line-height: 18px;\n}\n.ssMeta > span,\n.ssMeta > code {\n  display: inline-flex;\n  align-items: center;\n  padding: 2px 8px;\n  border-radius: 999px;\n  background: var(--ss-fill);\n  color: var(--ss-muted);\n}\n.ssMeta code {\n  min-width: 0;\n  max-width: min(64ch, 100%);\n  overflow: hidden;\n  font: 11px/17px var(--ss-code);\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.ssInvocation {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px 12px;\n  padding: 10px 14px;\n  border-radius: var(--ss-radius-md);\n  background: color-mix(in srgb, var(--ss-warn) 7%, var(--ss-fill));\n  border: 1px solid color-mix(in srgb, var(--ss-warn) 28%, var(--ss-line));\n}\n.ssInvocationHint { flex: 1 1 100%; margin: 0; color: var(--ss-faint); font-size: 12px; line-height: 18px; }\n.ssInvocationLabel { color: var(--ss-text); font-size: 12px; font-weight: 500; line-height: 18px; }\n.ssInvocation select {\n  height: 30px;\n  min-width: 15em;\n  max-width: 100%;\n  border: 1px solid var(--ss-field-line);\n  border-radius: var(--ss-radius-sm);\n  padding: 0 24px 0 10px;\n  color: var(--ss-text);\n  background: var(--ss-input);\n  font-size: 12px;\n  line-height: 28px;\n  cursor: pointer;\n}\n.ssWhen {\n  margin: 0;\n  padding: 8px 12px;\n  border-left: 3px solid var(--ss-accent);\n  border-radius: 0 var(--ss-radius-sm) var(--ss-radius-sm) 0;\n  background: color-mix(in srgb, var(--ss-accent) 6%, var(--ss-fill));\n  color: var(--ss-muted);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n/* ---- SKILL.md markdown body ----------------------------------------------- */\n\n.ssDoc { min-width: 0; overflow-wrap: anywhere; color: var(--ss-text); font-size: 13.5px; line-height: 1.75; }\n.ssDoc > :first-child { margin-top: 0; }\n.ssDoc > :last-child { margin-bottom: 0; }\n.ssDoc h1, .ssDoc h2, .ssDoc h3, .ssDoc h4 { margin: 1.4em 0 .5em; color: var(--ss-text); font-weight: 600; line-height: 1.4; }\n.ssDoc h1 { font-size: 1.25em; }\n.ssDoc h2 { font-size: 1.12em; }\n.ssDoc h3, .ssDoc h4 { font-size: 1em; }\n.ssDoc p, .ssDoc ul, .ssDoc ol, .ssDoc blockquote, .ssDoc table, .ssDoc pre { margin: .75em 0; }\n.ssDoc ul, .ssDoc ol { padding-left: 1.5em; }\n.ssDoc li + li { margin-top: .25em; }\n.ssDoc li::marker { color: var(--ss-faint); }\n.ssDoc blockquote {\n  margin-inline: 0;\n  padding: .25em 1em;\n  border-left: 3px solid var(--ss-accent);\n  background: color-mix(in srgb, var(--ss-fill) 65%, transparent);\n  border-radius: 0 var(--ss-radius-sm) var(--ss-radius-sm) 0;\n  color: var(--ss-muted);\n}\n.ssDoc code { padding: .15em .42em; border-radius: 5px; color: var(--ss-text); background: var(--dsw-alias-markdown-inline-code, var(--ss-fill)); font: .9em/1.55 var(--ss-code); }\n.ssDoc pre {\n  max-width: 100%;\n  overflow: auto;\n  padding: 12px 14px;\n  border: 1px solid var(--ss-line);\n  border-radius: var(--ss-radius-md);\n  background: var(--dsw-alias-markdown-code-block, var(--ss-fill));\n}\n.ssDoc pre code { padding: 0; background: transparent; font-size: 12px; }\n.ssDoc a { color: var(--ss-accent); text-decoration-thickness: 1px; text-underline-offset: 3px; }\n.ssDoc hr { margin: 1.6em 0; border: 0; border-top: 1px solid var(--ss-line); }\n.ssDoc table { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; font-size: 12px; }\n.ssDoc th, .ssDoc td { padding: 7px 11px; border: 1px solid var(--ss-line); text-align: left; vertical-align: top; }\n.ssDoc th { background: var(--ss-fill); font-weight: 600; }\n.ssDoc img { max-width: 100%; height: auto; border-radius: var(--ss-radius-sm); }\n\n/* ---- folded sections ------------------------------------------------------ */\n\n.ssFolds { display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); margin-top: 4px; border-top: 1px solid var(--ss-line); }\n.ssFold { min-width: 0; border-bottom: 1px solid var(--ss-line); }\n.ssFold > header { display: flex; min-height: 42px; align-items: center; justify-content: space-between; gap: 12px; }\n.ssFold > header > button {\n  display: flex;\n  min-width: 0;\n  flex: 1;\n  align-items: center;\n  gap: 8px;\n  margin-left: -4px;\n  border: 0;\n  border-radius: var(--ss-radius-sm);\n  padding: 8px 4px;\n  color: var(--ss-text);\n  background: transparent;\n  font: inherit;\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 20px;\n  text-align: left;\n  cursor: pointer;\n}\n.ssChevron { flex: none; color: var(--ss-faint); transform: rotate(-90deg); transition: transform 180ms cubic-bezier(.2, 0, 0, 1), color 120ms ease; }\n.ssFold[data-open] > header > button > .ssChevron { transform: none; }\n.ssFold > header > button:hover > .ssChevron { color: var(--ss-text); }\n.ssFold > header > button > small {\n  min-width: 0;\n  padding: 1px 7px;\n  border-radius: 999px;\n  background: var(--ss-fill);\n  color: var(--ss-muted);\n  font-size: 11px;\n  font-weight: 500;\n}\n.ssFold > header > div { display: flex; align-items: center; gap: 6px; }\n.ssFoldBody { display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 4px 0 14px; }\n\n/* ---- versions, trash, resources ------------------------------------------- */\n\n.ssVersions { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; margin: 0; padding: 0; list-style: none; }\n.ssVersions li { display: flex; min-height: 36px; align-items: center; gap: 10px; border-radius: var(--ss-radius-sm); padding: 4px 8px; transition: background-color 120ms ease; }\n.ssVersions li:hover { background: var(--ss-hover); }\n.ssVersions time { color: var(--ss-muted); font-size: 12px; font-variant-numeric: tabular-nums; }\n.ssVersions li > span { flex: 1; }\n\n.ssTrashList { gap: 8px; }\n.ssTrashList li {\n  flex-wrap: wrap;\n  padding: 12px 14px;\n  border: 1px solid var(--ss-line);\n  border-radius: var(--ss-radius-md);\n  background: var(--ss-layer-1);\n}\n.ssTrashList li:hover { border-color: var(--ss-line-strong); background: var(--ss-layer-1); }\n.ssTrashList li > span { flex: 0 0 auto; }\n.ssTrashList li > .ssRowText { flex: 1 1 240px; gap: 4px; }\n.ssTrashTags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }\n.ssTrashList li > .ssTrashActions { display: flex; flex: 0 0 auto; flex-wrap: wrap; align-items: center; margin-left: auto; gap: 6px; }\n\n.ssResources { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0; padding: 0; list-style: none; }\n.ssResources li { display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 999px; background: var(--ss-fill); color: var(--ss-muted); font-size: 11px; }\n.ssResources code { padding: 2px 9px; border-radius: 999px; color: var(--ss-muted); background: var(--ss-fill); font: 11px/17px var(--ss-code); }\n.ssResources li code { padding: 0; background: transparent; }\n\n.ssEditor {\n  width: 100%;\n  min-height: 440px;\n  resize: vertical;\n  border: 1px solid var(--ss-field-line);\n  border-radius: var(--ss-radius-md);\n  outline: 0;\n  padding: 12px 14px;\n  color: var(--ss-text);\n  background: var(--ss-fill);\n  font: 12.5px/1.65 var(--ss-code);\n  tab-size: 2;\n  transition: border-color 140ms ease, background-color 140ms ease;\n}\n.ssEditor:focus { border-color: var(--ss-accent); background: var(--ss-input); }\n\n/* ---- dialogs -------------------------------------------------------------- */\n\n.ssForm { display: grid; gap: 14px; }\n.ssField { display: grid; gap: 6px; }\n.ssField > label { color: var(--ss-text); font-size: 12px; font-weight: 600; line-height: 18px; }\n.ssForm input:not([type='checkbox']):not([type='radio']),\n.ssForm textarea,\n.ssForm select {\n  width: 100%;\n  border: 1px solid var(--ss-field-line);\n  border-radius: var(--ss-radius-sm);\n  outline: 0;\n  padding: 7px 10px;\n  color: var(--ss-text);\n  background: var(--ss-input);\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  transition: border-color 140ms ease, box-shadow 140ms ease;\n}\n.ssForm input:not([type='checkbox']):not([type='radio']):focus,\n.ssForm textarea:focus,\n.ssForm select:focus {\n  border-color: var(--ss-accent);\n  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ss-accent) 14%, transparent);\n}\n.ssForm textarea { resize: vertical; }\n.ssForm small { color: var(--ss-faint); font-size: 11.5px; line-height: 16px; }\n.ssFormError { margin-right: auto; color: var(--ss-danger); font-size: 12px; }\n\n/* ---- controls ------------------------------------------------------------- */\n\n.ssButton {\n  display: inline-flex;\n  min-height: 30px;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  border: 1px solid transparent;\n  border-radius: var(--ss-radius-sm);\n  padding: 0 11px;\n  color: var(--ss-text);\n  background: transparent;\n  font: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  line-height: 18px;\n  white-space: nowrap;\n  cursor: pointer;\n  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease, transform 80ms ease;\n}\n.ssButton:active:not(:disabled) { transform: scale(.98); }\n.ssButton:disabled { cursor: default; opacity: .45; }\n.ssButton[data-variant='primary'] { color: var(--dsw-alias-label-inverse, #fff); background: var(--ss-accent); }\n.ssButton[data-variant='primary']:hover:not(:disabled) { background: color-mix(in srgb, var(--ss-accent) 88%, #000); }\n.ssButton[data-variant='outline'] { border-color: var(--ss-field-line); background: var(--ss-layer-1); }\n.ssButton[data-variant='outline']:hover:not(:disabled) { background: var(--ss-hover); border-color: var(--ss-line-strong); }\n.ssButton[data-variant='ghost'] { color: var(--ss-muted); }\n.ssButton[data-variant='ghost']:hover:not(:disabled) { color: var(--ss-text); background: var(--ss-hover); }\n.ssButton[data-variant='danger'] { color: var(--dsw-alias-label-inverse, #fff); background: var(--ss-danger); }\n.ssButton[data-variant='danger']:hover:not(:disabled) { background: color-mix(in srgb, var(--ss-danger) 88%, #000); }\n\n.ssSwitch { position: relative; display: inline-flex; width: 32px; height: 18px; flex: none; }\n.ssSwitch input { position: absolute; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }\n.ssSwitch span {\n  width: 100%;\n  height: 100%;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-label-tertiary, #94a3b8) 42%, var(--dsw-alias-bg-layer-1, transparent));\n  transition: background-color 160ms ease;\n  pointer-events: none;\n}\n.ssSwitch span::after {\n  content: '';\n  position: absolute;\n  top: 2px;\n  left: 2px;\n  width: 14px;\n  height: 14px;\n  border-radius: 999px;\n  background: #fff;\n  box-shadow: 0 1px 2px rgb(0 0 0 / 22%);\n  transition: transform 160ms cubic-bezier(.2, 0, 0, 1);\n}\n.ssSwitch input:checked + span { background: var(--dsw-alias-state-business-primary, #2563eb); }\n.ssSwitch input:checked + span::after { transform: translateX(14px); }\n.ssSwitch input:focus-visible + span { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #2563eb)); outline-offset: 2px; }\n.ssSwitch input:disabled ~ span { opacity: .45; }\n\n.ssTag {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  border: 1px solid var(--ss-line);\n  border-radius: 999px;\n  padding: 1px 8px;\n  color: var(--ss-muted);\n  font-size: 11px;\n  font-weight: 500;\n  line-height: 16px;\n  white-space: nowrap;\n}\n.ssTag[data-tone='quiet'] { border-color: transparent; background: var(--ss-fill); color: var(--ss-faint); }\n.ssTag[data-tone='accent'] { border-color: transparent; background: color-mix(in srgb, var(--ss-accent) 12%, transparent); color: var(--ss-accent); }\n.ssTag[data-tone='success'] { border-color: transparent; background: color-mix(in srgb, var(--ss-success) 12%, transparent); color: var(--ss-success); }\n\n/* ---- portalled menus ------------------------------------------------------ */\n\n.ssMenu {\n  --ss-layer-1: var(--dsw-alias-bg-layer-1, #ffffff);\n  --ss-text: var(--dsw-alias-label-primary, #0f172a);\n  --ss-muted: var(--dsw-alias-label-secondary, #475569);\n  --ss-hover: var(--dsw-alias-interactive-bg-hover, rgba(148, 163, 184, 0.12));\n  --ss-danger: var(--dsw-alias-state-error-primary, #dc2626);\n  --ss-focus: var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #2563eb));\n  --ss-card-line: var(--dsw-alias-settings-card-stroke, rgba(148, 163, 184, 0.28));\n\n  z-index: 1000;\n  display: grid;\n  gap: 2px;\n  border: 1px solid var(--ss-card-line);\n  border-radius: var(--dsw-radius-md, 10px);\n  padding: 5px;\n  background: var(--ss-layer-1);\n  color: var(--ss-text);\n  font: 13px/20px var(--dsw-font-family, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif);\n  box-shadow: 0 10px 28px rgb(0 0 0 / 18%);\n  animation: ss-menu-in 120ms cubic-bezier(.2, 0, 0, 1);\n}\n@keyframes ss-menu-in {\n  from { opacity: 0; transform: translateY(-3px); }\n  to { opacity: 1; transform: none; }\n}\n.ssMenu button {\n  border: 0;\n  border-radius: var(--dsw-radius-sm, 6px);\n  padding: 6px 10px;\n  color: var(--ss-text);\n  background: transparent;\n  font: inherit;\n  font-size: 12.5px;\n  line-height: 18px;\n  text-align: left;\n  cursor: pointer;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.ssMenu button:hover:not(:disabled),\n.ssMenu button:focus-visible { background: var(--ss-hover); }\n.ssMenu button:focus-visible { outline: 2px solid var(--ss-focus); outline-offset: -2px; }\n.ssMenu button:disabled { opacity: .45; cursor: default; }\n.ssMenu button[data-danger] { color: var(--ss-danger); }\n.ssMenuDivider { height: 1px; margin: 3px 4px; background: var(--ss-line, rgba(148, 163, 184, 0.24)); }\n.ssMenuLabel { padding: 4px 10px 2px; color: var(--dsw-alias-label-tertiary, #64748b); font-size: 11px; font-weight: 500; line-height: 16px; }\n.ssMenuAnchor { position: relative; display: inline-flex; }\n\n/* ---- modal ---------------------------------------------------------------- */\n\n.ssModalMask {\n  position: fixed;\n  inset: 0;\n  z-index: 900;\n  display: grid;\n  place-items: center;\n  padding: 24px;\n  background: rgb(15 23 42 / 38%);\n  backdrop-filter: blur(4px);\n  animation: ss-fade 140ms ease;\n}\n@keyframes ss-fade {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}\n.ssModal {\n  display: flex;\n  width: min(520px, 100%);\n  max-height: min(82vh, 760px);\n  flex-direction: column;\n  gap: 14px;\n  border: 1px solid var(--ss-card-line);\n  border-radius: var(--ss-radius-lg);\n  padding: 20px 22px;\n  color: var(--ss-text);\n  background: var(--ss-layer-1);\n  box-shadow: 0 24px 64px rgb(0 0 0 / 28%);\n  animation: ss-arrive 160ms cubic-bezier(.2, 0, 0, 1);\n}\n.ssModal[data-wide] { width: min(920px, 100%); }\n.ssModalHead { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }\n.ssModalHead h3 { margin: 0; font-size: 16px; font-weight: 600; line-height: 24px; }\n.ssModalHead p { margin: 3px 0 0; color: var(--ss-muted); font-size: 12.5px; line-height: 18px; }\n.ssModalBody { min-height: 0; flex: 1; overflow-y: auto; }\n.ssModalFoot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; padding-top: 4px; }\n\n/* ---- line diff ------------------------------------------------------------ */\n\n.ssDiff { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0; overflow: auto; border: 1px solid var(--ss-line); border-radius: var(--ss-radius-md); font: 12px/1.65 var(--ss-code); }\n.ssDiff div { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 8px; padding: 0 10px; white-space: pre-wrap; overflow-wrap: anywhere; }\n.ssDiff div > b { color: var(--ss-faint); font-weight: 400; text-align: right; font-variant-numeric: tabular-nums; }\n.ssDiff div[data-kind='add'] { background: color-mix(in srgb, var(--ss-success) 12%, transparent); }\n.ssDiff div[data-kind='remove'] { background: color-mix(in srgb, var(--ss-danger) 12%, transparent); }\n\n/* ---- groups --------------------------------------------------------------- */\n\n.ssListGroup { position: relative; }\n.ssListTools { display: flex; align-items: center; justify-content: space-between; margin: 8px 10px 4px; }\n.ssListTools .ssLink { font-size: 11.5px; }\n\n.ssGroupName { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n\n.ssDragGrip {\n  display: grid;\n  width: 14px;\n  height: 18px;\n  flex: none;\n  place-items: center;\n  border-radius: 4px;\n  color: var(--ss-faint);\n  opacity: .55;\n  cursor: grab;\n  transition: color 140ms ease, opacity 140ms ease, background-color 140ms ease;\n}\n.ssDragGrip:hover,\n.ssDragGrip:focus-visible { color: var(--ss-text); opacity: 1; background: var(--ss-hover); }\n.ssDragGrip:focus-visible { outline: 2px solid var(--ss-focus); outline-offset: 1px; }\n.ssDragGrip:active { cursor: grabbing; }\n\n.ssListGroup[data-dragging] { opacity: .4; }\n.ssListGroup[data-drop]::before {\n  content: '';\n  position: absolute;\n  inset-inline: 8px;\n  top: -1px;\n  height: 2px;\n  border-radius: 999px;\n  background: var(--ss-accent);\n}\n.ssListGroup[data-drop] { background: color-mix(in srgb, var(--ss-accent) 7%, transparent); }\n\n.ssGroupHead { display: flex; flex: 1; min-width: 0; align-items: center; gap: 4px; }\n.ssGroupHead .ssGroupToggle { flex: 1; min-width: 0; }\n.ssGroupCount {\n  flex: none;\n  padding: 0 6px;\n  border-radius: 999px;\n  background: var(--ss-fill);\n  color: var(--ss-faint);\n  font-size: 10.5px;\n  font-weight: 500;\n  font-variant-numeric: tabular-nums;\n  line-height: 16px;\n}\n.ssGroupSwitch { display: inline-flex; flex: none; align-items: center; gap: 4px; }\n.ssGroupSwitch .ssSwitch { width: 26px; height: 16px; }\n.ssGroupSwitch .ssSwitch span::after { width: 12px; height: 12px; }\n.ssGroupSwitch .ssSwitch input:checked + span::after { transform: translateX(10px); }\n.ssSwitch[data-mixed] span { background: var(--dsw-alias-state-warn-primary, #d97706); }\n.ssSwitch[data-mixed] span::after { transform: translateX(6px); }\n\n/* ---- composer skill picker ------------------------------------------------ */\n\n.ssPickerAnchor { display: inline-flex; }\n.ssPickerButton {\n  display: grid;\n  width: 26px;\n  height: 26px;\n  place-items: center;\n  border: 0;\n  border-radius: var(--ss-radius-sm);\n  padding: 0;\n  color: var(--dsw-alias-label-tertiary, #64748b);\n  background: transparent;\n  cursor: pointer;\n  transition: color 120ms ease, background-color 120ms ease;\n}\n.ssPickerButton:hover,\n.ssPickerButton[aria-expanded='true'] { color: var(--dsw-alias-label-primary, #0f172a); background: var(--dsw-alias-interactive-bg-hover, rgba(148, 163, 184, 0.12)); }\n.ssPickerButton:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #2563eb)); outline-offset: 1px; }\n\n.ssPicker {\n  --ss-text: var(--dsw-alias-label-primary, #0f172a);\n  --ss-muted: var(--dsw-alias-label-secondary, #475569);\n  --ss-faint: var(--dsw-alias-label-tertiary, #64748b);\n  --ss-line: var(--dsw-alias-border-l2, rgba(148, 163, 184, 0.24));\n  --ss-card-line: var(--dsw-alias-settings-card-stroke, rgba(148, 163, 184, 0.26));\n  --ss-field-line: var(--dsw-alias-border-l4, rgba(148, 163, 184, 0.42));\n  --ss-input: var(--dsw-alias-bg-layer-1, #ffffff);\n  --ss-layer-1: var(--dsw-alias-bg-layer-1, #ffffff);\n  --ss-hover: var(--dsw-alias-interactive-bg-hover, rgba(148, 163, 184, 0.12));\n  --ss-accent: var(--dsw-alias-state-business-primary, #2563eb);\n  --ss-code: var(--ds-font-family-code, Consolas, monospace);\n  --ss-focus: var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #2563eb));\n\n  z-index: 1000;\n  display: flex;\n  overflow: hidden;\n  flex-direction: column;\n  max-height: min(420px, 60vh);\n  border: 1px solid var(--ss-card-line);\n  border-radius: var(--dsw-radius-lg, 14px);\n  background: var(--ss-layer-1);\n  color: var(--ss-text);\n  font: 13px/20px var(--dsw-font-family, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif);\n  box-shadow: 0 12px 32px rgb(0 0 0 / 20%);\n  animation: ss-menu-in 120ms cubic-bezier(.2, 0, 0, 1);\n}\n.ssPickerHead { flex: none; padding: 8px; border-bottom: 1px solid var(--ss-line); }\n.ssPickerHead .ssSearch { width: 100%; }\n.ssPickerList { min-height: 0; flex: 1; overflow-y: auto; margin: 0; padding: 4px; list-style: none; }\n.ssPickerItem {\n  display: grid;\n  width: 100%;\n  gap: 1px;\n  border: 0;\n  border-radius: var(--dsw-radius-md, 10px);\n  padding: 7px 9px;\n  color: var(--ss-text);\n  background: transparent;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n.ssPickerItem:hover,\n.ssPickerItem:focus-visible { background: var(--ss-hover); outline: none; }\n.ssPickerItem strong { font-size: 13px; font-weight: 500; }\n.ssPickerItem small { overflow: hidden; color: var(--ss-faint); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }\n.ssPickerNote { padding: 14px 12px; text-align: center; }\n.ssPickerFoot { flex: none; padding: 6px 10px; border-top: 1px solid var(--ss-line); }\n.ssPickerFoot .ssLink { color: var(--ss-accent); }\n\n/* ---- plugin settings row -------------------------------------------------- */\n\n.ssSetting { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 12px 0; }\n.ssSettingText { min-width: 0; flex: 1; }\n.ssSettingText h4 { margin: 0; color: var(--dsw-alias-label-primary, #0f172a); font-size: 13px; font-weight: 600; line-height: 20px; }\n.ssSettingText p { margin: 2px 0 0; color: var(--dsw-alias-label-tertiary, #64748b); font-size: 12px; line-height: 18px; }\n.ssSettingError { flex: 1 1 100%; margin: 0; color: var(--dsw-alias-state-error-primary, #dc2626); font-size: 12px; }\n\n/* ---- responsive ----------------------------------------------------------- */\n\n@media (max-width: 860px) {\n  .ssSplit { grid-template-columns: minmax(0, 1fr); }\n  .ssList { max-height: 360px; overflow-y: auto; }\n  .ssSkillsSplit { height: auto; }\n  .ssSkillsSplit > .ssList { height: auto; }\n  .ssSkillsSplit > .ssPane { overflow: visible; overscroll-behavior-y: auto; }\n}\n\n@media (max-width: 560px) {\n  .ssDetailHead { flex-direction: column; }\n  .ssDetailActions { justify-content: flex-start; }\n  .ssTabs { margin: 0 16px; }\n  .ssBody { padding: 12px 16px 20px; }\n  .ssMasthead { padding: var(--ss-head-top, 46px) 52px 0; }\n  .ssMastheadActions { right: 16px; }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .ssPage, .ssDetail, .ssEmpty { animation: none; }\n  .ssUse, .ssChevron { transition: none; }\n  .ssSpinner { animation: none; }\n}\n\n/* ---- plugin skills & translate -------------------------------------------- */\n\n.ssPaneStack { display: flex; flex-direction: column; gap: 12px; }\n.ssPaneStack > .ssPluginIntro,\n.ssPaneStack > .ssListNote { flex: none; margin: 0; }\n.ssPluginIntro {\n  margin: 0;\n  padding: 10px 14px;\n  border: 1px solid var(--ss-line);\n  border-radius: var(--ss-radius-md);\n  color: var(--ss-muted);\n  background: var(--ss-fill);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.ssBody2 { display: flex; flex-direction: column; gap: 8px; min-width: 0; }\n.ssBodyNote { margin: 0; font-size: 12px; line-height: 18px; }\n/* ---- skill library v2: trash button, fixed/sub groups, workspaces --------- */\n\n.ssTrashBtn {\n  width: auto;\n  padding: 0 10px;\n  gap: 5px;\n  font-size: 12px;\n  font-weight: 500;\n}\n.ssTrashBtn[data-active] {\n  color: var(--ss-accent);\n  background: color-mix(in srgb, var(--ss-accent) 12%, transparent);\n  border-color: color-mix(in srgb, var(--ss-accent) 28%, transparent);\n}\n\n.ssListToolsLabel {\n  color: var(--ss-faint);\n  font-size: 11.5px;\n  font-weight: 500;\n  line-height: 18px;\n}\n\n.ssFixedGroup {\n  margin: 6px 8px 0;\n  border: 0;\n  border-radius: 0;\n  background: transparent;\n  overflow: visible;\n}\n.ssFixedGroup:hover { border-color: transparent; }\n.ssFixedGroup > h5 {\n  padding: 6px 10px;\n  border: 1px solid var(--ss-line);\n  border-radius: var(--ss-radius-md);\n  background: color-mix(in srgb, var(--ss-fill) 78%, var(--ss-layer-1));\n  font-size: 13px;\n  font-weight: 600;\n  color: var(--ss-text);\n  transition: border-color 140ms ease, background-color 140ms ease;\n}\n.ssFixedGroup > h5:hover {\n  border-color: var(--ss-line-strong);\n  background: color-mix(in srgb, var(--ss-fill) 92%, var(--ss-layer-1));\n}\n.ssFixedIcon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  flex: none;\n}\n.ssFixedIcon[data-kind='fixed:dsh'] { color: var(--ss-success); }\n.ssFixedIcon[data-kind='fixed:shared'] { color: #60a5fa; }\n.ssFixedIcon[data-kind='fixed:third-party'] { color: #fbbf24; }\n\n.ssFixedBadge {\n  flex: none;\n  padding: 1px 6px;\n  border-radius: 4px;\n  font-size: 10.5px;\n  font-weight: 500;\n  line-height: 15px;\n  color: var(--ss-muted);\n  background: color-mix(in srgb, var(--ss-text) 8%, transparent);\n}\n.ssFixedGroup .ssGroupCount,\n.ssTreeChildren .ssGroupCount {\n  padding: 0 2px;\n  background: transparent;\n  color: var(--ss-faint);\n  font-size: 11.5px;\n  font-weight: 400;\n}\n.ssFixedGroup .ssGroupToggle > :nth-child(2) {\n  flex: 0 1 auto;\n}\n.ssGroupMetaSpacer {\n  flex: 1;\n  min-width: 4px;\n}\n\n.ssTreeChildren {\n  margin: 5px 0 4px 13px;\n  padding-left: 8px;\n  border-left: 1px solid var(--ss-line-strong);\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.ssSubGroup,\n.ssPresetGroup {\n  margin: 0;\n  border: 0;\n  border-radius: var(--ss-radius-sm);\n  background: transparent;\n  overflow: visible;\n}\n.ssSubGroup:hover,\n.ssPresetGroup:hover { border-color: transparent; }\n.ssSubGroup > h5,\n.ssPresetGroup > h5 {\n  padding: 4px 8px;\n  border-radius: var(--ss-radius-sm);\n  font-size: 12.5px;\n  font-weight: 500;\n  color: var(--ss-text);\n  background: transparent;\n}\n.ssSubGroup > h5:hover,\n.ssPresetGroup > h5:hover {\n  background: var(--ss-hover);\n}\n.ssSubGroup .ssGroupToggle,\n.ssPresetGroup .ssGroupToggle {\n  gap: 6px;\n}\n.ssSubGroup .ssGroupToggle > :nth-child(2),\n.ssPresetGroup .ssGroupToggle > :nth-child(2) {\n  flex: 0 1 auto;\n}\n.ssPresetBadge {\n  flex: none;\n  padding: 1px 5px;\n  border-radius: 4px;\n  font-size: 10px;\n  font-weight: 500;\n  line-height: 14px;\n  color: var(--ss-faint);\n  background: color-mix(in srgb, var(--ss-text) 7%, transparent);\n}\n\n.ssWsGroup {\n  margin: 6px 8px 0;\n  border: 0;\n  border-radius: 0;\n  background: transparent;\n  overflow: visible;\n}\n.ssWsGroup:hover { border-color: transparent; }\n.ssWsGroup > h5 {\n  padding: 6px 10px;\n  border: 1px solid var(--ss-line);\n  border-radius: var(--ss-radius-md);\n  background: color-mix(in srgb, var(--ss-fill) 78%, var(--ss-layer-1));\n  font-size: 13px;\n  font-weight: 600;\n  color: var(--ss-text);\n  transition: border-color 140ms ease, background-color 140ms ease;\n}\n.ssWsGroup > h5:hover {\n  border-color: var(--ss-line-strong);\n  background: color-mix(in srgb, var(--ss-fill) 92%, var(--ss-layer-1));\n}\n.ssWsGroup .ssGroupToggle > :nth-child(2) { flex: 0 1 auto; }\n.ssWsGroup .ssGroupCount {\n  padding: 0 2px;\n  background: transparent;\n  color: var(--ss-faint);\n  font-size: 11.5px;\n  font-weight: 400;\n}\n.ssWsIcon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  flex: none;\n  color: var(--ss-accent);\n}\n.ssWsPath {\n  display: block;\n  padding: 2px 6px 4px;\n  color: var(--ss-faint);\n  font: 10.5px/14px var(--ss-code);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  opacity: .75;\n}\n.ssWsToolbar {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 6px;\n  padding: 2px 4px 4px;\n}\n.ssWsToolbar .ssButton {\n  width: 100%;\n  min-height: 26px;\n  padding: 0 8px;\n  font-size: 11.5px;\n  color: var(--ss-muted);\n  border-color: var(--ss-line);\n  background: transparent;\n}\n.ssWsToolbar .ssButton:hover:not(:disabled) {\n  color: var(--ss-text);\n  border-color: var(--ss-line-strong);\n  background: var(--ss-hover);\n}\n.ssWsEmptyRow {\n  padding: 6px 8px;\n  color: var(--ss-faint);\n  font-size: 11.5px;\n  line-height: 16px;\n  opacity: .8;\n}\n\n.ssImportNote {\n  margin: 0 0 12px;\n  padding: 10px 12px;\n  border-radius: var(--ss-radius-md);\n  background: color-mix(in srgb, var(--ss-accent) 8%, var(--ss-fill));\n  border: 1px solid color-mix(in srgb, var(--ss-accent) 24%, transparent);\n  color: var(--ss-text);\n  font-size: 12px;\n  line-height: 18px;\n}\n.ssImportList {\n  display: grid;\n  gap: 4px;\n  max-height: 320px;\n  overflow-y: auto;\n  margin-top: 10px;\n  padding: 2px;\n}\n.ssImportItem {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 8px 10px;\n  border: 1px solid var(--ss-line);\n  border-radius: var(--ss-radius-sm);\n  cursor: pointer;\n  transition: background-color 120ms ease, border-color 120ms ease;\n}\n.ssImportItem:hover { background: var(--ss-hover); }\n.ssImportItem[data-disabled] { opacity: .55; cursor: default; }\n.ssImportItem input { margin-top: 3px; flex: none; }\n.ssImportItemText { display: grid; min-width: 0; flex: 1; gap: 2px; }\n.ssImportItemText strong { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; }\n.ssImportItemText small { color: var(--ss-faint); font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n"
      return () => {
        if (tag !== null && tag.parentNode !== null) tag.parentNode.removeChild(tag)
      }
    }

    /** The one switch this plugin owns, rendered on its page in the Plugins panel. */
    function ComposerSetting(props) {
      const t = props.t
      const [, force] = useState(0)
      const [error, setError] = useState(null)
      const settings = props.settings

      useEffect(() => {
        if (settings === undefined) return undefined
        void settings.load()
        return settings.subscribe(() => force((value) => value + 1))
      }, [settings])

      const on = settings === undefined ? true : settings.getSnapshot().composerButton
      return h('section', { className: 'ssSetting' },
        h('div', { className: 'ssSettingText' },
          h('h4', null, t('setting.composer')),
          h('p', null, t('setting.composerHint'))),
        h(Switch, {
          checked: on,
          label: t('setting.composer'),
          disabled: settings === undefined,
          onChange: (next) => {
            setError(null)
            void settings.set({ composerButton: next }).catch(() => setError(t('setting.failed')))
          },
        }),
        error === null ? null : h('p', { className: 'ssSettingError', role: 'alert' }, error))
    }

    /**
     * The composer row's occupant: the picker button when it is switched on,
     * plus the bridge that always answers "Use" from the page.
     *
     * Both live here because they share one registration: a reader who turns
     * the button off still needs `/name` from the page to arrive in the draft.
     */
    function ComposerRow(props) {
      const t = props.t
      const [, force] = useState(0)
      const settings = props.settings

      useEffect(() => {
        if (settings === undefined) return undefined
        void settings.load()
        return settings.subscribe(() => force((value) => value + 1))
      }, [settings])

      const showButton = settings === undefined ? true : settings.getSnapshot().composerButton
      return h(React.Fragment, null,
        showButton ? h(SkillPicker, { t, openPanel: () => props.openPanel?.() }) : null,
        h(SkillUseBridge, { useInput: props.useInput, inputActions: props.inputActions, sessionId: props.sessionId }))
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'skill-workshop: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => installStyles(), 'skill-workshop: styles')

        const selectPanel = (id) => {
          try { ctx.layout?.selectPanel(id) } catch { /* a composition without panels keeps the page */ }
        }

        const openNewSessionWithDraft = (text, workspacePath) => {
          requestComposerDraft(text)
          const opts = workspacePath ? { workspace: workspacePath, cwd: workspacePath } : {}
          try {
            const sessions = ctx.get('sessions') ?? ctx.get('session')
            if (typeof sessions?.create === 'function') {
              void Promise.resolve(sessions.create(opts)).catch(() => {})
            } else if (typeof sessions?.newSession === 'function') {
              void Promise.resolve(sessions.newSession(opts)).catch(() => {})
            } else if (typeof ctx.layout?.newSession === 'function') {
              void Promise.resolve(ctx.layout.newSession(opts)).catch(() => {})
            }
          } catch { /* fallback to active session composer */ }
          selectPanel(null)
        }

        /**
         * Open this bundle's own page in the official Plugins panel.
         *
         * `pluginNavigation` exists only while that page's registration is
         * alive, so it is looked up at click time rather than captured on
         * mount: a page opened before the Plugins panel first mounts would
         * otherwise keep a dead reference. A composition without it throws,
         * and the page turns that into a message.
         */
        const openSettings = () => {
          const navigation = ctx.get('pluginNavigation')
          if (navigation === undefined) throw new Error('plugin page unavailable')
          navigation.openBundle(PACKAGE)
        }

        ctx.slots.inject('main', () => ctx.slots.inject('sidebar.panellist', () => {
          const stopMain = ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ selectPanel, openSettings, openNewSessionWithDraft }),
          }, (props) => h(SkillStudio, { ...props, t: props.t ?? t }))

          let stopIcon
          try {
            stopIcon = ctx.slots.register({
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 32,
              label: () => t('panel.label'),
              locale: NS,
            }, icon)
          } catch (error) {
            stopMain()
            throw error
          }
          return () => {
            stopIcon?.()
            stopMain()
          }
        }))

        /*
         * One composer-row registration carries both halves: the picker button
         * (when the reader left it on) and the bridge that answers "Use" from
         * the page. Registering them together keeps the button and the queue
         * it feeds from ever being out of step.
         */
        /*
         * The switch lives on this plugin's own page in the Plugins panel: that
         * is where a reader looks for "settings for this plugin", and the
         * composer button must be switchable without hunting a menu.
         */
        ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
          name: 'plugins.detail.section',
          id: 'skill-workshop.composer',
          order: 10,
          locale: NS,
          inject: () => ({ settings: settingsStore, t }),
        }, (props) => {
          if (props.subject?.kind !== 'bundle' || props.subject.pkg?.name !== PACKAGE) return null
          return h(ComposerSetting, props)
        }))

        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'skill-workshop/use',
          order: 1000,
          locale: NS,
          inject: () => ({ settings: settingsStore, t, openPanel: () => selectPanel(PANEL_ID) }),
        }, ComposerRow))
      },
    }
  },
})
