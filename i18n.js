// UI translations are applied only inside the inspector; inspected data and exports stay unchanged.
(() => {
  const ru = {
    'Fix notes describe the changes you want to make to a website in Markdown, so you can share them with an AI agent or developer. Switch to inspect mode, select an element and edit its properties or add a free-form comment. Recording starts automatically.':'Заметки позволяют описывать ожидаемые изменения на сайте в md формате, чтобы передать ИИ-агенту или разработчику для правок. Перейдите в режим inspect, выберите элемент и измените его свойства или добавьте свободный комментарий. Запись правок начнётся автоматически.',
    'All changes are collected in one note until you stop recording or start a new one. Click “Show before” to compare the result. Copy or download the note as Markdown.':'Все правки собираются в одну заметку, пока вы не остановите ее запись или не начнете новую. Нажмите «Показать до», чтобы сравнить результат. Скопируйте или скачайте заметку в Markdown.',
    'Element or page changed. Select it again.':'Элемент или страница изменились. Выберите элемент заново.',
    'Saved, but the page changed before preview could apply.':'Сохранено, но страница изменилась до применения предпросмотра.',
    'Settings':'Настройки','Units':'Единицы измерения','Theme':'Тема','View':'Вид','Language':'Язык',
    'English':'English','Russian':'Русский','Auto':'Авто','System':'Система','Light':'Светлая','Dark':'Тёмная',
    'Side panel':'Боковая панель','Popover':'Поверх сайта','Units, theme and view':'Единицы, тема, вид и язык',
    'Start inspecting':'Начать инспекцию','Stop inspecting':'Остановить инспекцию','Close inspector':'Закрыть инспектор',
    'Eyedropper':'Пипетка','Eyedropper — I':'Пипетка — I','Inspect mode shortcuts':'Горячие клавиши в инспекте',
    'Clear selection':'Снять выбор',
    'Select children':'Выбрать дочерние элементы','Select parent':'Выбрать родителя','Measure distance to the selected element':'Измерить расстояние до выбранного объекта',
    'Enable Inspect to check the website':'Для проверки сайта включи Inspect',
    'To check the website, enable':'Для проверки сайта включи',
    'Click an element to inspect its properties':'Нажмите на элемент для просмотра свойств',
    'Select an element on the page to inspect':'Выберите элемент на странице для инспекции',
    'Open Design Inspect from the extension icon to inspect this page':'Откройте Design Inspect через значок расширения для инспекции этой страницы',
    'Show applicable properties':'Показать применимые свойства','Show all properties':'Показать все свойства',
    'Basic properties':'Основные свойства','Layout':'Лейаут','Typography':'Типографика','Appearance':'Оформление',
    'Edited properties':'Изменённые свойства','Element attributes':'Атрибуты элемента','Element size':'Размер элемента',
    'Element hierarchy':'Иерархия элементов','Parent':'Родитель','Current':'Текущий','Child':'Дочерний',
    'CSS size':'Размер в CSS','Box model: margin, border, padding and content':'Блочная модель: margin, border, padding и content',
    'Fix notes':'Заметки с правками','Fix notes list':'Список заметок об исправлениях','Note actions':'Действия с заметкой',
    'Your fix recordings will be stored here':'Здесь будут храниться записи правок',
    'Recording':'Записываются','Completed':'Завершены',
    'Active fix note':'Активная заметка','Completed fix note':'Завершённая заметка','Copy all':'Все заметки',
    'Start new':'Новая запись','Copy':'Скопировать','More':'Ещё','Download':'Скачать','Delete':'Удалить заметку',
    'Show before':'Показать до','Show after':'Показать после','Complete recording':'Завершить запись',
    'Export unsaved changes':'Экспортировать несохранённые изменения','Fixes copied':'Исправления скопированы',
    'Comment for fix note':'Комментарий к правке','Add':'Добавить','Update':'Обновить','Save':'Сохранить',
    'Edit':'Изменить','Edited':'Изменено','Variable':'Переменная','Delete edit':'Удалить правку','Save edit':'Сохранить изменение',
    'Some visual overrides were reset because the element changed. Saved corrections remain in the document.':'Часть визуальных правок сброшена из-за изменения элемента. Сохранённые исправления остались в документе.',
    'Allow iframe inspection':'Разрешить просмотр Iframe',
    'Could not request access. Click to retry':'Не удалось запросить доступ. Нажмите, чтобы повторить',
    'Access denied. Click to retry':'Доступ запрещён. Нажмите, чтобы повторить','Iframe unavailable. Retry inspect':'Iframe недоступен. Повторить инспекцию',
    'Could not switch view. Try again.':'Не удалось переключить вид. Попробуйте ещё раз.',
    'Color unavailable':'Цвет недоступен','Could not sample this page':'Не удалось определить цвет на этой странице',
    'Pixel sampling requires the Chrome extension':'Для определения цвета нужно расширение Chrome',
    'Eyedropper is inactive':'Пипетка выключена','Invalid sample position':'Недопустимая точка измерения',
    'Return to this tab to sample colors':'Вернитесь в эту вкладку для определения цвета','Active tab changed':'Активная вкладка изменилась',
    'Inspector font unavailable':'Шрифт инспектора недоступен','Review storage is unavailable.':'Хранилище исправлений недоступно.',
    'Could not copy fixes.':'Не удалось скопировать исправления.','Export failed.':'Не удалось экспортировать файл.',
    'Element is unavailable. Select it again.':'Элемент недоступен. Выберите его заново.',
    'Choose an available font variable.':'Выберите доступную переменную шрифта.','Note icons are unavailable.':'Значки заметок недоступны.',
    'Inspector is closed.':'Инспектор закрыт.','Unsupported review operation.':'Операция с заметками не поддерживается.',
    'Select the element again.':'Выберите элемент заново.','Selection is no longer active.':'Выделение больше не активно.',
    'Invalid review change.':'Недопустимое изменение.','Comment is too long.':'Комментарий слишком длинный.',
    'Page or viewport changed. Select the element again.':'Страница или размер окна изменились. Выберите элемент заново.',
    'Start a new document before recording changes.':'Создайте новую заметку перед записью изменений.',
    'Unknown review change.':'Неизвестный тип изменения.','Cannot delete another tab’s active note.':'Нельзя удалить активную заметку другой вкладки.',
    'Document is unavailable.':'Документ недоступен.','Unknown review operation.':'Неизвестная операция с заметками.',
    'Attribute is no longer available.':'Атрибут больше недоступен.','Select a connected element and supported property.':'Выберите доступный элемент и поддерживаемое свойство.',
    'The website replaced this preview. Select the element again after reopening the inspector.':'Сайт заменил предпросмотр. Откройте инспектор повторно и выберите элемент заново.',
    'How the element participates in layout and arranges its children.':'Как элемент участвует в компоновке и располагает дочерние элементы.',
    'How the element is positioned: normal flow, offsets, or a viewport/container anchor.':'Как позиционируется элемент: обычный поток, смещения или привязка к окну / контейнеру.',
    'Whether CSS width and height include padding and borders.':'Включают ли width и height внутренние отступы и границы.',
    'The main axis and order of children in a flex container.':'Основная ось и порядок дочерних элементов flex-контейнера.',
    'How free space is distributed along the main axis (or grid inline axis).':'Как свободное пространство распределяется вдоль основной оси (или строчной оси grid).',
    'How children align along the cross axis (or grid block axis).':'Как дочерние элементы выравниваются по поперечной оси (или блочной оси grid).',
    'Space between rows and columns of flex, grid, or multi-column content.':'Расстояние между строками и столбцами flex, grid или многоколоночного содержимого.',
    'Toggle Design Inspect':'Открыть / закрыть Design Inspect',
    'Cannot inspect this page. Open a regular website and try again.':'Эта страница недоступна для инспекции. Откройте обычный сайт и попробуйте снова.'
  };
  const originalByRussian=new Map(Object.entries(ru).map(([source,translated])=>[translated,source]));
  const patterns = [
    [/^(\d+) elements selected\. Click one to see its properties\.$/, n=>`Выбрано элементов: ${n}. Нажмите на один, чтобы изучить свойства.`],
    [/^(\d+) edits$/, n=>`Изменений: ${n}`],
    [/^Edit (.+)$/, value=>`Изменить ${value}`],
    [/^Overridden (.+)$/, value=>`Переопределено: ${value}`],
    [/^Variable: (.+)$/, value=>`Переменная: ${value}`],
    [/^All — (.+)$/, value=>`Всё — ${value}`],
    [/^Attribute value for (.+)$/, value=>`Значение атрибута ${value}`],
    [/^CSS value for (.+)$/, value=>`Значение CSS для ${value}`],
    [/^Depends on (.+)$/, value=>`Зависит от ${value}`],
    [/^Resize inspector from (top|bottom|left|right)$/, side=>`Изменить размер инспектора ${({top:'сверху',bottom:'снизу',left:'слева',right:'справа'})[side]}`],
    [/^Invalid value for (.+)\.$/, value=>`Недопустимое значение для ${value}.`],
    [/^Unsupported property: (.+)$/, value=>`Свойство не поддерживается: ${value}`],
    [/^Not saved: (.+)$/, value=>`Не сохранено: ${translate(value,'ru')}`],
    [/^(Show|Hide) (computed value|variable chain|variable chain and computed value)$/, (action,value)=>`${action==='Show'?'Показать':'Скрыть'} ${value==='computed value'?'вычисленное значение':value==='variable chain'?'цепочку переменных':'цепочку переменных и вычисленное значение'}`],
  ];
  const normalize = language=>/^ru(?:-|$)/i.test(language||'')?'ru':'en';
  function translate(text,language){
    if(language!=='ru')return text;
    if(Object.hasOwn(ru,text))return ru[text];
    for(const [pattern,replace]of patterns){const match=text.match(pattern);if(match)return replace(...match.slice(1));}
    return text;
  }
  // Allowlist UI text rather than translating website data that happens to match a UI label.
  const uiText='.review-note-title,.settings-menu,.content-message,.shortcut-onboarding,.review-notes-title,.review-notes-empty,.review-note-button,.review-note-menu,.review-status,.review-editor [role=alert],.review-menu-title,.review-editor button,.review-comment-actions,.property-section>h3,.source-note,.copy-feedback,.frame-access,.all-properties,.tree-relation,.box-tooltip-description,.size-tooltip,[data-i18n]';
  const dataText='style,script,kbd,input,textarea,option,.inspect-label,.brand-label,.name,.tree-name,.review-option-text,.token,.actual,.value-chain,.box-tooltip-title';
  function install(shadow,initial,onChange=()=>{}){
    let language=normalize(initial);const sources=new WeakMap();
    function updateValue(node,key,value,write){
      let record=sources.get(node);if(!record){record={};sources.set(node,record);}
      if(!record[key]||value!==record[key].translated)record[key]={source:originalByRussian.get(value)||Object.values(record).find(entry=>entry.translated===value)?.source||value,translated:value};
      const entry=record[key],next=translate(entry.source,language);entry.translated=next;if(next!==value)write(next);
    }
    function visit(node){
      if(node.nodeType===3){
        const parent=node.parentElement;
        if(parent?.dataset.i18nKey){
          const value=translate(parent.dataset.i18nKey,language);
          if(node.data!==value)node.data=value;
          return;
        }
        if(parent&&!parent.closest(dataText)&&parent.closest(uiText))updateValue(node,'text',node.data,value=>node.data=value);
        return;
      }
      if(node.nodeType===1){
        if(node.matches('style,script'))return;
        for(const key of ['aria-label','aria-description','title','placeholder']){
          if(key==='title'&&node.matches('.token,.name,.tree-name,.review-option,.box-center,.box-var'))continue;
          if(node.hasAttribute(key))updateValue(node,key,node.getAttribute(key),value=>node.setAttribute(key,value));
        }
      }
      for(const child of node.childNodes)visit(child);
    }
    const observer=new MutationObserver(records=>{
      observer.disconnect();
      for(const record of records){
        if(record.target.closest?.('svg.measurements'))continue;
        if(record.type==='childList')for(const node of record.addedNodes)visit(node);
        else visit(record.target);
      }
      observe();
    });
    function observe(){observer.observe(shadow,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','aria-description','title','placeholder']});}
    function apply(){observer.disconnect();shadow.host.lang=language;visit(shadow);observe();onChange(language);}
    apply();
    return {get language(){return language;},setLanguage(next){language=normalize(next);apply();},destroy(){observer.disconnect();}};
  }
  globalThis.designInspectI18n={normalize,translate,install};
})();
