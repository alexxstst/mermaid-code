export const languages = { auto: 'Auto', ru: 'Русский', en: 'English', 'zh-CN': '简体中文' };
export type Preference = keyof typeof languages;
export type Language = Exclude<Preference, 'auto'>;
export function locale(language: string): Language {
  const [tag] = language.toLowerCase().split(/[-_.]/);
  return tag === 'ru' ? 'ru' : tag === 'zh' ? 'zh-CN' : 'en';
}
const strings = {
  new: ['Новая схема', 'New diagram', '新建图表'],
  open: ['Открыть файл', 'Open file', '打开文件'],
  folder: ['Открыть папку', 'Open folder', '打开文件夹'],
  save: ['Сохранить', 'Save', '保存'],
  saveAs: ['Сохранить как…', 'Save as…', '另存为…'],
  close: ['Закрыть', 'Close', '关闭'],
  quit: ['Выйти', 'Quit', '退出'],
  hide: ['Свернуть в трей', 'Hide to tray', '隐藏到托盘'],
  settings: ['Настройки', 'Settings', '设置'],
  auto: ['Системный', 'System', '跟随系统'],
  language: ['Язык', 'Language', '语言'],
  theme: ['Сменить тему', 'Switch theme', '切换主题'],
  draft: ['Черновик', 'Draft', '草稿'],
  demo: ['Публикация', 'Publishing', '发布流程'],
  publish: ['Публикация', 'Publish', '发布'],
  start: ['Заявка', 'Request', '申请'],
  review: ['Проверка', 'Review', '审核'],
  approved: ['Одобрено?', 'Approved?', '通过？'],
  yes: ['Да', 'Yes', '是'],
  no: ['Нет', 'No', '否'],
  revise: ['Доработка', 'Revise', '修改'],
  done: ['Готово', 'Done', '完成'],
  notify: ['Уведомление', 'Notify', '通知'],
  source: ['Исходник', 'Source', '源码'],
  code: ['Показать или скрыть код', 'Toggle source', '切换源码'],
  preview: ['Просмотр', 'Preview', '预览'],
  draw: ['Холст', 'Canvas', '画布'],
  files: ['Файлы', 'Files', '文件'],
  copy: ['Скопировать код', 'Copy source', '复制源码'],
  copied: ['Скопировано', 'Copied', '已复制'],
  templates: ['Шаблоны', 'Templates', '模板'],
  flow: ['Блок-схема', 'Flowchart', '流程图'],
  seq: ['Последовательность', 'Sequence', '时序图'],
  class: ['Классы', 'Classes', '类图'],
  state: ['Состояния', 'States', '状态图'],
  pie: ['Круговая диаграмма', 'Pie chart', '饼图'],
  mind: ['Карта мыслей', 'Mind map', '思维导图'],
  empty: ['Пустой холст', 'Blank canvas', '空白画布'],
  undo: ['Отменить', 'Undo', '撤销'],
  redo: ['Повторить', 'Redo', '重做'],
  select: ['Выделение и перемещение', 'Select and move', '选择和移动'],
  rect: ['Процесс', 'Process', '处理'],
  diamond: ['Условие', 'Decision', '判断'],
  pill: ['Начало или конец', 'Start or end', '开始或结束'],
  circle: ['Круг', 'Circle', '圆形'],
  link: ['Стрелка', 'Arrow', '箭头'],
  properties: ['Свойства', 'Properties', '属性'],
  block: ['Блок', 'Node', '节点'],
  shape: ['Форма', 'Shape', '形状'],
  position: ['Положение', 'Position', '位置'],
  stroke: ['Вид линии', 'Line style', '线型'],
  solid: ['Сплошная стрелка', 'Solid arrow', '实线箭头'],
  dashed: ['Пунктирная стрелка', 'Dotted arrow', '虚线箭头'],
  thick: ['Жирная стрелка', 'Thick arrow', '粗箭头'],
  plain: ['Без наконечника', 'No arrowhead', '无箭头'],
  reverse: ['Сменить направление', 'Reverse direction', '反转方向'],
  from: ['Начало', 'From', '起点'],
  to: ['Конец', 'To', '终点'],
  free: ['Свободная точка', 'Free point', '自由点'],
  automatic: ['По форме', 'By shape', '按形状'],
  green: ['Зелёный', 'Green', '绿色'],
  blue: ['Синий', 'Blue', '蓝色'],
  purple: ['Фиолетовый', 'Purple', '紫色'],
  gold: ['Золотой', 'Gold', '金色'],
  remove: ['Удалить', 'Delete', '删除'],
  rename: ['Подпись', 'Label', '标签'],
  fit: ['Вписать в окно', 'Fit to view', '适应窗口'],
  zoomIn: ['Увеличить', 'Zoom in', '放大'],
  zoomOut: ['Уменьшить', 'Zoom out', '缩小'],
  choose: [
    'Протяните стрелку мышью или выберите два блока',
    'Drag an arrow or click two nodes',
    '拖动绘制箭头或依次点击两个节点'
  ],
  place: [
    'Щёлкните на холсте, чтобы добавить блок',
    'Click the canvas to add a node',
    '点击画布添加节点'
  ],
  tip: ['Добавьте фигуру с панели инструментов', 'Add a shape from the toolbar', '请从工具栏添加形状'],
  only: [
    'Для рисования создайте простую блок-схему. Этот синтаксис доступен в исходнике.',
    'Start a simple flowchart to draw. Edit this syntax in the source panel.',
    '使用简单流程图进行绘制。可在源码中编辑此语法。'
  ],
  nodes: ['Блоков', 'Nodes', '节点'],
  edges: ['Связей', 'Links', '连线'],
  loading: ['Строим схему…', 'Rendering…', '绘制中…'],
  line: ['Строка', 'Line', '行'],
  saved: ['Сохранено', 'Saved', '已保存'],
  unsaved: ['Есть изменения', 'Unsaved', '未保存'],
  discard: ['Закрыть без сохранения изменений?', 'Discard unsaved changes?', '放弃未保存的更改？'],
  changed: [
    'Файл изменился на диске. Перезаписать его?',
    'File changed on disk. Overwrite it?',
    '文件已被修改，是否覆盖？'
  ],
  export: ['Экспорт', 'Export', '导出'],
  picture: ['Изображения', 'Images', '图像'],
  diagram: ['Схемы', 'Diagrams', '图表'],
  clipboard: ['Копировать PNG', 'Copy PNG', '复制 PNG'],
  limit: [
    'Изображение слишком большое. Выберите SVG.',
    'Image too large. Choose SVG.',
    '图像过大，请选择 SVG。'
  ],
  waiting: [
    'Вопрос в очереди. Ответ появится в исходном диалоге, когда клиент MCP заберёт вопрос.',
    'Queued. The answer will appear in the original conversation after the MCP client retrieves this question.',
    '已排队。MCP 客户端收到问题后将在原会话中回答。'
  ],
  question: ['Задать вопрос', 'Ask a question', '提问'],
  send: ['Отправить', 'Send', '发送'],
  attach: ['Приложить текущий исходник', 'Include current source', '附上当前源码'],
  via: [
    'Вопрос вернётся в исходный диалог через MCP. Клиент должен вызвать wait_for_feedback.',
    'Sent to the originating conversation when its client calls wait_for_feedback.',
    '客户端调用 wait_for_feedback 后，问题将返回原会话。'
  ],
  server: ['Сервер MCP', 'MCP server', 'MCP 服务器'],
  enabled: ['Включён', 'On', '已启用'],
  disabled: ['Выключен', 'Off', '已关闭'],
  access: [
    'Локальные приложения получат доступ к списку файлов открытой папки и смогут открывать схемы.',
    'Local clients can list diagrams in the selected folder and open previews.',
    '本机客户端可列出当前文件夹中的图表并打开预览。'
  ],
  updates: ['Проверить обновления', 'Check for updates', '检查更新'],
  latest: ['Установлена последняя версия', 'Up to date', '已是最新版本'],
  install: ['Обновить и перезапустить', 'Install and restart', '更新并重启'],
  protect: ['Сначала сохраните изменения', 'Save changes first', '请先保存更改'],
  cancel: ['Отмена', 'Cancel', '取消'],
  color: ['Цвет', 'Color', '颜色'],
  apply: ['Применить', 'Apply', '应用'],
  trayMissing: ['Трей недоступен', 'Tray unavailable', '系统托盘不可用'],
  confirmStop: [
    'Отключить MCP и удалить ожидающие вопросы?',
    'Disable MCP and clear queued questions?',
    '关闭 MCP 并清空问题队列？'
  ]
} satisfies Record<string, [string, string, string]>;
export type Text = Record<keyof typeof strings, string>;
export const translate = (lang: Language) =>
  Object.fromEntries(
    Object.entries(strings).map(([k, v]) => [k, v[lang === 'ru' ? 0 : lang === 'en' ? 1 : 2]])
  ) as Text;
