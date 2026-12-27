export const tabColors = ['#e8e9b8', '#dce8cc', '#f0d7ce', '#e3d9ec', '#d6e5ed', '#f1dfbe'];
export const pageLimit = 50;

export function sample() {
  return normalize({
    version: 1,
    title: '나의 성향글',
    pages: [
      { id: 'main', name: 'Main', title: '나의 성향글', body: '안녕하세요. 제 성향과 좋아하는 것들을 정리해 두었어요.\n\n## 먼저 읽어 주세요\n- 기본 성향과 교류 방식은 [[Info]]에 적어 두었어요.\n- 불편한 소재와 피하고 싶은 교류 방식은 [[NG]]에서 확인해 주세요.' },
      { id: 'info', name: 'Info', title: '기본 성향', body: '## 교류\n마음과 멘션으로 천천히 교류하는 편이에요.\n\n## 이야기\n좋아하는 장르와 캐릭터 이야기를 자주 해요.' },
      { id: 'ng', name: 'NG', title: '피하고 싶은 것', body: '- 캐릭터와 오너를 동일시하는 말\n- 사전 합의 없이 민감한 소재를 보내는 일' },
      { id: 'dreams', name: 'Dreams', title: '드림', body: '드림주, 상대 캐릭터, 관계를 자유롭게 소개해 주세요.' },
      { id: 'list', name: 'List', title: '작품 목록', body: '## 보고 있는 작품\n- 작품 이름\n\n## 볼 예정인 작품\n- 작품 이름' },
    ],
  });
}

export function safeImageUrl(input) {
  if (typeof input !== 'string' || input.length > 2000 || !/^https?:\/\//i.test(input)) return '';
  try {
    const url = new URL(input);
    return url.username || url.password || url.href.length > 2000 ? '' : url.href;
  } catch {
    return '';
  }
}

function normalizeImage(page) {
  const image = page.image;
  const defaultLayout = { main: 'cover', info: 'profile' }[page.id] || '';
  const layout = ['', 'cover', 'profile'].includes(image?.layout) ? image.layout : defaultLayout;
  const source = image?.src;
  const uploaded = typeof source === 'string' && source.length <= 1_500_000 &&
    /^data:image\/(?:webp|jpeg|png);base64,[a-z0-9+/]+=*$/i.test(source);
  return {
    layout,
    src: uploaded ? source : safeImageUrl(source),
    alt: typeof image?.alt === 'string' ? image.alt.slice(0, 150) : '',
  };
}

export function normalize(data) {
  if (data?.version !== 1 || !Array.isArray(data.pages) || !data.pages.length || data.pages.length > pageLimit) {
    throw new Error('위키 메이커에서 저장한 작업 파일을 선택해 주세요.');
  }
  const ids = new Set();
  const limit = (value, length) => typeof value === 'string' ? value.slice(0, length) : '';
  const pages = data.pages.map((page) => {
    if (typeof page?.id !== 'string' || !/^[a-z0-9-]{1,50}$/.test(page.id) || ids.has(page.id)) {
      throw new Error('작업 파일의 카테고리 주소를 확인해 주세요.');
    }
    ids.add(page.id);
    return { id: page.id, name: limit(page.name, 35), title: limit(page.title, 100), body: limit(page.body, 30000), image: normalizeImage(page) };
  });
  return { version: 1, title: limit(data.title, 70), pages };
}

export function pageName(page) {
  return page.name.trim() || '새 카테고리';
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function appendInline(node, source, pages) {
  const tokens = /\[\[([^\]\n]+)\]\]|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`/gi;
  let offset = 0;
  for (const match of source.matchAll(tokens)) {
    node.append(source.slice(offset, match.index));
    const [token, wiki, label, url, bold, code] = match;
    if (wiki) {
      const name = wiki.trim().toLowerCase();
      const destination = pages.find((page) => page.id === name || pageName(page).toLowerCase() === name);
      if (destination) {
        const link = element('a', '', wiki);
        link.href = '#' + destination.id;
        node.append(link);
      } else {
        node.append(token);
      }
    } else if (url) {
      const link = element('a', '', label);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      node.append(link);
    } else {
      node.append(bold ? element('strong', '', bold) : element('code', '', code));
    }
    offset = match.index + token.length;
  }
  node.append(source.slice(offset));
}

function articleBody(source, pages) {
  const content = element('div', 'wiki-content');
  let group;
  for (const line of source.replace(/\r\n?/g, '\n').split('\n')) {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const bullet = /^\s*(?:([-*])|(\d+)\.)\s+(.+)$/.exec(line);
    if (!line.trim()) {
      group = null;
    } else if (heading) {
      group = null;
      const title = element(heading[1].length === 3 ? 'h3' : 'h2');
      appendInline(title, heading[2], pages);
      content.append(title);
    } else if (bullet) {
      const tag = bullet[2] ? 'OL' : 'UL';
      if (group?.tagName !== tag) {
        group = element(tag.toLowerCase());
        if (bullet[2]) group.start = Number(bullet[2]);
        content.append(group);
      }
      const item = element('li');
      appendInline(item, bullet[3], pages);
      group.append(item);
    } else {
      if (group?.tagName !== 'P') {
        group = element('p');
        content.append(group);
      } else {
        group.append(element('br'));
      }
      appendInline(group, line, pages);
    }
  }
  return content;
}

export function buildWiki(config, active, includeAll = false) {
  const shell = element('div', 'wiki-shell');
  const wiki = element('div', 'wiki');
  const header = element('header', 'wiki-heading');
  const mark = element('span', 'wiki-mark');
  mark.setAttribute('aria-hidden', 'true');
  header.append(mark, element('span', '', config.title.trim() || '나의 성향글'));
  const layout = element('div', 'wiki-layout');
  const tabs = element('nav', 'wiki-tabs');
  tabs.setAttribute('aria-label', '성향글 카테고리');
  const paper = element(includeAll ? 'main' : 'div', 'wiki-paper');

  config.pages.forEach((page, index) => {
    const label = pageName(page);
    const tab = element('a', 'wiki-tab', label);
    tab.href = '#' + page.id;
    tab.style.setProperty('--tab', tabColors[index % tabColors.length]);
    if (page.id === active) tab.setAttribute('aria-current', 'page');
    tabs.append(tab);

    if (page.id === active || includeAll) {
      const article = element('article', 'wiki-article');
      article.dataset.page = page.id;
      article.hidden = page.id !== active;
      article.append(element('h1', '', page.title.trim() || label));
      if (page.image.layout && page.image.src) {
        const photo = element('img', 'wiki-image wiki-' + page.image.layout);
        photo.src = page.image.src;
        photo.alt = page.image.alt;
        photo.decoding = 'async';
        photo.loading = includeAll ? 'lazy' : 'eager';
        photo.referrerPolicy = 'no-referrer';
        article.append(photo);
      }
      article.append(articleBody(page.body, config.pages));
      paper.append(article);
    }
  });

  layout.append(tabs, paper);
  wiki.append(header, layout);
  shell.append(wiki);
  return shell;
}

function navigatePublished() {
  const articles = [...document.querySelectorAll('[data-page]')];
  const tabs = [...document.querySelectorAll('.wiki-tab')];
  const title = document.title;

  function update() {
    const active = articles.find((article) => '#' + article.dataset.page === location.hash) || articles[0];
    for (const article of articles) article.hidden = article !== active;
    for (const tab of tabs) {
      if (tab.hash === '#' + active.dataset.page) {
        tab.setAttribute('aria-current', 'page');
        if (tab.parentElement.scrollWidth > tab.parentElement.clientWidth || tab.parentElement.scrollHeight > tab.parentElement.clientHeight) {
          tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      } else {
        tab.removeAttribute('aria-current');
      }
    }
    document.title = active === articles[0] ? title : active.querySelector('h1').textContent + ' · ' + title;
  }

  window.addEventListener('hashchange', update);
  update();
}

export function exportHTML(config, css) {
  const page = document.implementation.createHTMLDocument(config.title.trim() || '나의 성향글');
  page.documentElement.lang = 'ko';
  const charset = page.createElement('meta');
  charset.setAttribute('charset', 'utf-8');
  page.head.prepend(charset);
  const viewport = page.createElement('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width, initial-scale=1';
  const style = page.createElement('style');
  style.textContent = css + '\nbody { margin: 0; padding: clamp(14px, 7vw, 90px) clamp(12px, 6vw, 90px); background: radial-gradient(#828d7048 .7px, transparent .7px) 2px 2px / 15px 15px, #e9ede1; }';
  page.head.append(viewport, style);
  page.body.append(buildWiki(config, config.pages[0].id, true));
  const script = page.createElement('script');
  script.textContent = '(' + navigatePublished.toString() + ')();';
  page.body.append(script);
  return '<!doctype html>\n' + page.documentElement.outerHTML;
}
