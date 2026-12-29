import {
  applyTheme, buildWiki, exportHTML, normalize, normalizeTheme, pageLimit, pageName,
  refreshSampleCopy, safeImageUrl, sample, themeColors,
} from './wiki.js?v=4';

const key = 'mint-profile:wiki-draft:v1';
const get = (id) => document.getElementById(id);
const preview = get('preview');
const stage = preview.parentElement;
const pageList = get('pages');
const message = get('message');
const dialog = get('publish-dialog');
const send = get('send');
const publishError = get('publish-error');
const fields = { name: 'page-name', title: 'article-title', body: 'body', facts: 'facts' };
let config = sample();
let active;
let noticeTimer;

const cssAsset = fetch(new URL('./wiki.css?v=4', import.meta.url)).then((response) => {
  if (!response.ok) throw new Error('스타일 파일을 불러오지 못했어요.');
  return response.text();
}).catch(() => '');
const siteAssets = Promise.all([cssAsset, import('https://sdk.naru.pub/sdk/1.2.0/handoff.js').catch(() => null)]);

function notice(text, url) {
  clearTimeout(noticeTimer);
  message.textContent = text;
  message.hidden = false;
  if (url) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = '공개 링크 열기 ↗';
    message.append(' ', link);
  } else {
    noticeTimer = setTimeout(() => { message.hidden = true; }, 6500);
  }
}

function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(config));
  } catch {
    notice('이 브라우저에 자동 저장하지 못했어요. 작업 저장으로 파일을 남겨 주세요.');
  }
}

function renderPreview(reveal = false, focusTab = false) {
  const previous = preview.querySelector('.wiki-pages-list');
  const top = previous?.scrollTop || 0;
  const left = previous?.scrollLeft || 0;
  preview.replaceChildren(buildWiki(config, active));
  stage.style.backgroundColor = config.theme.background;
  const tabs = preview.querySelector('.wiki-pages-list');
  tabs.scrollTop = top;
  tabs.scrollLeft = left;
  const current = tabs.querySelector('[aria-current]');
  if (reveal && (tabs.scrollHeight > tabs.clientHeight || tabs.scrollWidth > tabs.clientWidth)) {
    current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  if (focusTab) current.focus({ preventScroll: true });
}

function renderList() {
  const top = pageList.scrollTop;
  const rows = config.pages.map((page, index) => {
    const row = document.createElement('div');
    row.className = 'page-row';
    row.dataset.id = page.id;

    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'pick';
    if (page.id === active) pick.setAttribute('aria-current', 'true');
    const label = document.createElement('span');
    label.textContent = pageName(page);
    pick.append(label);
    pick.onclick = () => select(page.id, true);
    row.append(pick);

    for (const [delta, arrow, direction] of [[-1, '↑', '위'], [1, '↓', '아래']]) {
      const move = document.createElement('button');
      move.type = 'button';
      move.className = 'move';
      move.dataset.delta = delta;
      move.textContent = arrow;
      move.setAttribute('aria-label', pageName(page) + ' ' + direction + '로 이동');
      move.disabled = !config.pages[index + delta];
      move.onclick = () => {
        const other = index + delta;
        [config.pages[index], config.pages[other]] = [config.pages[other], config.pages[index]];
        persist();
        renderList();
        renderPreview(true);
        const nextRow = pageList.querySelector('[data-id="' + page.id + '"]');
        const nextButton = nextRow.querySelector('[data-delta="' + delta + '"]:not(:disabled)');
        (nextButton || nextRow.querySelector('.pick')).focus();
      };
      row.append(move);
    }
    return row;
  });
  pageList.replaceChildren(...rows);
  get('selected-document').textContent = pageName(selectedPage());
  pageList.scrollTop = top;
  get('remove').disabled = config.pages.length === 1;
  get('add').disabled = config.pages.length >= pageLimit;
}

function selectedPage() {
  return config.pages.find((page) => page.id === active);
}

function renderImageFields() {
  const { layout, src, alt } = selectedPage().image;
  const uploaded = src.startsWith('data:');
  get('image-layout').value = layout;
  get('image-options').hidden = !layout;
  get('image-url').value = uploaded ? '' : src;
  get('image-alt').value = alt;
  get('image-state').hidden = !uploaded;
  get('image-state').textContent = uploaded ? '업로드한 사진을 사용 중이에요.' : '';
  get('clear-image').disabled = !src;
}

function select(id, focusList = false, focusTab = false) {
  const page = config.pages.find((item) => item.id === id);
  if (!page) return;
  active = id;
  if (focusList || focusTab) get('document-editor').open = true;
  for (const [property, id] of Object.entries(fields)) get(id).value = page[property];
  get('facts-panel').open = page.id === 'info' || Boolean(page.facts);
  renderImageFields();
  renderList();
  renderPreview(true, focusTab);
  if (focusList && get('document-list').open) pageList.querySelector('[aria-current]').focus();
}

const themeInputs = Object.entries(themeColors).map(([key, { label: name }]) => {
  const row = document.createElement('label');
  row.className = 'theme-color';
  const label = document.createElement('span');
  label.textContent = name;
  const input = document.createElement('input');
  input.type = 'color';
  input.addEventListener('input', () => {
    config.theme[key] = input.value;
    renderPreviewColors();
  });
  input.addEventListener('change', persist);
  row.append(label, input);
  get('theme-fields').append(row);
  return [key, input];
});

function renderThemeFields() {
  for (const [key, input] of themeInputs) input.value = config.theme[key];
}

function renderPreviewColors() {
  stage.style.backgroundColor = config.theme.background;
  applyTheme(preview.querySelector('.wiki'), config.theme);
}

get('theme-reset').onclick = () => {
  config.theme = normalizeTheme();
  renderThemeFields();
  persist();
  renderPreviewColors();
};

get('site-title').oninput = (event) => {
  config.title = event.currentTarget.value;
  persist();
  renderPreview();
};

for (const [property, id] of Object.entries(fields)) {
  get(id).oninput = (event) => {
    selectedPage()[property] = event.currentTarget.value;
    persist();
    if (property === 'name') renderList();
    renderPreview();
  };
}

get('add').onclick = () => {
  const page = {
    id: 'page-' + crypto.randomUUID(), name: '새 문서', title: '', body: '', facts: '',
    image: { layout: '', src: '', alt: '' },
  };
  config.pages.push(page);
  persist();
  select(page.id, true);
  get('page-name').focus();
  get('page-name').select();
};

get('remove').onclick = () => {
  const index = config.pages.findIndex((page) => page.id === active);
  if (config.pages.length <= 1 || !confirm(pageName(config.pages[index]) + ' 문서를 삭제할까요?')) return;
  config.pages.splice(index, 1);
  persist();
  select(config.pages[Math.min(index, config.pages.length - 1)].id, true);
};

function saveImage(page, changes) {
  Object.assign(page.image, changes);
  persist();
  if (page.id === active) {
    renderImageFields();
    renderPreview();
  }
}

get('image-layout').onchange = (event) => saveImage(selectedPage(), { layout: event.currentTarget.value });
get('image-url').onchange = (event) => {
  const input = event.currentTarget;
  const value = input.value.trim();
  const src = safeImageUrl(value);
  if (value && !src) {
    renderImageFields();
    notice('http:// 또는 https://로 시작하는 이미지 주소를 입력해 주세요.');
    return;
  }
  saveImage(selectedPage(), { src });
};
get('image-alt').oninput = (event) => {
  selectedPage().image.alt = event.currentTarget.value;
  persist();
  renderPreview();
};
get('clear-image').onclick = () => {
  saveImage(selectedPage(), { src: '', alt: '' });
  get('upload-image').focus();
};
get('upload-image').onclick = () => get('image-file').click();

async function resizeImage(file, longestSide) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20_000_000) {
    throw new Error('20MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/webp', .85);
    if (image.length > 1_500_000) throw new Error('사진 용량이 커요. 더 작은 파일을 선택해 주세요.');
    return image;
  } finally {
    bitmap.close();
  }
}

get('image-file').onchange = async (event) => {
  const input = event.currentTarget;
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  const page = selectedPage();
  const { layout, src: previous } = page.image;
  get('upload-image').disabled = true;
  try {
    const src = await resizeImage(file, layout === 'profile' ? 640 : 1600);
    if (config.pages.includes(page) && page.image.src === previous && page.image.layout === layout) {
      saveImage(page, { src, alt: '' });
    }
  } catch (error) {
    notice(error instanceof DOMException ? '사진을 읽지 못했어요. 다른 파일을 선택해 주세요.' : error.message);
  } finally {
    get('upload-image').disabled = false;
  }
};

preview.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  event.preventDefault();
  const fragment = link.hash.slice(1);
  const section = document.getElementById(fragment);
  if (section && preview.contains(section)) {
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  } else {
    select(fragment, false, true);
  }
});

get('format-help').onclick = () => {
  const format = get('format');
  format.hidden = !format.hidden;
  get('format-help').setAttribute('aria-expanded', String(!format.hidden));
};

for (const [first, second, container, className] of [
  ['desktop', 'phone', document.querySelector('.stage'), 'narrow'],
  ['show-edit', 'show-preview', document.querySelector('.workspace'), 'is-preview'],
]) {
  for (const id of [first, second]) {
    get(id).onclick = () => {
      container.classList.toggle(className, id === second);
      get(first).setAttribute('aria-pressed', String(id === first));
      get(second).setAttribute('aria-pressed', String(id === second));
      if (id === second) renderPreview(true);
    };
  }
}

function download(filename, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

get('backup').onclick = () => download('wiki-draft.json', JSON.stringify(config, null, 2), 'application/json');
get('open').onclick = () => get('import').click();
get('import').onchange = async (event) => {
  const input = event.currentTarget;
  try {
    const [file] = input.files;
    if (!file) return;
    if (file.size > 12_000_000) throw new Error('12MB 이하의 작업 파일을 선택해 주세요.');
    const next = refreshSampleCopy(normalize(JSON.parse(await file.text())));
    if (!confirm('현재 작업을 불러온 파일의 내용으로 바꿀까요?')) return;
    config = next;
    get('site-title').value = config.title;
    renderThemeFields();
    persist();
    select(config.pages[0].id);
    notice('작업을 불러왔어요.');
  } catch (error) {
    notice(error instanceof SyntaxError ? '작업 파일의 형식을 확인해 주세요.' : error.message);
  } finally {
    input.value = '';
  }
};

function exportPage(css) {
  if (!css) throw new Error('스타일 파일을 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요.');
  return exportHTML(config, css);
}

get('download').onclick = async () => {
  const css = await cssAsset;
  try {
    download('index.html', exportPage(css), 'text/html;charset=utf-8');
  } catch (error) {
    notice(error.message);
  }
};

get('publish').onclick = () => {
  publishError.hidden = true;
  dialog.showModal();
};
get('close-publish').onclick = () => dialog.close();

get('publish-form').onsubmit = async (event) => {
  event.preventDefault();
  if (send.disabled) return;
  publishError.hidden = true;
  try {
    const folder = get('target').value.trim().replace(/^\/+|\/+$/g, '');
    if (folder && !folder.split('/').every((part) => /^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u.test(part))) {
      throw new Error('올릴 폴더를 profile 또는 pages/profile처럼 입력해 주세요.');
    }
    if (!ready) throw new Error('나루 연결을 불러오는 중이에요. 잠시 후 다시 눌러 주세요.');
    const [css, sdk] = ready;
    if (!sdk?.propose) throw new Error('나루 연결을 불러오지 못했어요. 새로고침하거나 HTML 받기를 이용해 주세요.');
    const html = exportPage(css);
    if (new Blob([html]).size > 10_000_000) {
      throw new Error('나루에 보낼 HTML이 10MB를 넘어요. 사진 크기를 줄이거나 이미지 주소를 사용해 주세요.');
    }
    send.disabled = true;
    const result = await sdk.propose({
      maker: 'sticky-wiki',
      title: config.title.trim() || '나의 성향글',
      ...(folder ? { target: folder + '/' } : {}),
      files: [{ path: 'index.html', data: html }],
    });
    dialog.close();
    if (result.applied) notice('나루에 적용했어요.', result.url);
    else notice('나루 적용을 취소했어요.');
  } catch (error) {
    if (!dialog.open) dialog.showModal();
    publishError.textContent = error.message || '나루로 보내지 못했어요. 팝업 허용 상태를 확인해 주세요.';
    publishError.hidden = false;
  } finally {
    send.disabled = false;
  }
};

let ready;
siteAssets.then((assets) => { ready = assets; });

try {
  const saved = localStorage.getItem(key);
  if (saved) config = refreshSampleCopy(normalize(JSON.parse(saved)));
} catch {
  notice('저장한 작업을 불러오지 못했어요. 작업 파일이 있다면 다시 열어 주세요.');
}
get('site-title').value = config.title;
renderThemeFields();
select(config.pages[0].id);
