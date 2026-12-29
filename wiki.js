export const pageLimit = 50;
export const themeColors = {
  background: { label: '바깥 배경', value: '#f3f5f9' },
  header: { label: '상단 제목 바', value: '#273d5a' },
  paper: { label: '본문 배경', value: '#ffffff' },
  panel: { label: '문서 목록·목차 배경', value: '#f7f9fc' },
  text: { label: '글자', value: '#232b3a' },
  accent: { label: '링크·강조', value: '#234c95' },
  border: { label: '테두리', value: '#d6dde8' },
};

export function normalizeTheme(theme) {
  return Object.fromEntries(Object.entries(themeColors).map(([key, { value }]) => {
    const color = theme?.[key];
    return [key, typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : value];
  }));
}

function headerTextFor(color) {
  const rgb = color.slice(1).match(/../g).map((part) => parseInt(part, 16) / 255);
  const [red, green, blue] = rgb.map((channel) =>
    channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
  );
  const luminance = .2126 * red + .7152 * green + .0722 * blue;
  return luminance > .179 ? '#000000' : '#ffffff';
}

export function sample() {
  return normalize({
    version: 1,
    title: '성향 소개 위키',
    pages: [
      { id: 'main', name: 'Main', body: '간단한 계정 소개를 적어주세요.' },
      { id: 'info', name: 'Info', title: '소개', facts: '호칭 | 이름\n교류 | 마음, 멘션', body: '## 계정 소개\n여기에 계정을 소개하는 말을 적어주세요.\n\n## 성향\n여기에 성향을 적어주세요.' },
      { id: 'ng', name: 'NG', body: '이곳에 NG 사항을 적어주세요.' },
      { id: 'dreams', name: 'Dreams', title: '드림', body: 'OC나 드림, 최애를 적을 수 있어요.' },
      { id: 'list', name: 'List', title: '작품 목록', body: '장르나 배려 리스트를 적을 수 있어요.' },
    ],
  });
}

export function refreshSampleCopy(draft) {
  const previous = {
    main: {
      title: ['나의 성향글', '성향 소개'],
      body: [
        '안녕하세요. 제 성향과 좋아하는 것들을 정리해 두었어요.\n\n## 먼저 읽어 주세요\n- 기본 성향과 교류 방식은 [[Info]]에 적어 두었어요.\n- 불편한 소재와 피하고 싶은 교류 방식은 [[NG]]에서 확인해 주세요.',
        '안녕하세요. 교류 방식과 좋아하는 것들을 정리해 두었어요.\n\n## 기본 성향\n마음과 멘션으로 천천히 교류하는 편이에요. 자세한 소개는 [[Info]]에 있어요.\n\n## 교류 전 확인\n피하고 싶은 소재나 교류 방식은 [[NG]]에 적어 두었어요.\n\n## 관심사\n드림 이야기는 [[Dreams]], 보고 있는 작품은 [[List]]에 정리해요.',
      ],
    },
    info: {
      title: ['기본 성향'],
      body: ['## 교류\n마음과 멘션으로 천천히 교류하는 편이에요.\n\n## 이야기\n좋아하는 장르와 캐릭터 이야기를 자주 해요.'],
      facts: ['호칭 | 이름\n교류 | 마음, 멘션\n주로 접속하는 시간 | 저녁'],
    },
    ng: {
      title: ['피하고 싶은 것'],
      body: ['- 캐릭터와 오너를 동일시하는 말\n- 사전 합의 없이 민감한 소재를 보내는 일'],
    },
    dreams: { body: ['드림주, 상대 캐릭터, 관계를 자유롭게 소개해 주세요.'] },
    list: { body: ['## 보고 있는 작품\n- 작품 이름\n\n## 볼 예정인 작품\n- 작품 이름'] },
  };
  const samples = sample().pages;
  for (const page of draft.pages) {
    const current = samples.find(({ id }) => page.id === id);
    if (!current) continue;
    for (const [field, oldValues] of Object.entries(previous[page.id])) {
      if (oldValues.includes(page[field])) page[field] = current[field];
    }
  }
  return draft;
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
    return {
      id: page.id, name: limit(page.name, 35), title: limit(page.title, 100), body: limit(page.body, 30000),
      facts: limit(page.facts, 2500), image: normalizeImage(page),
    };
  });
  return { version: 1, title: limit(data.title, 70), theme: normalizeTheme(data.theme), pages };
}

export function pageName(page) {
  return page.name.trim() || '새 문서';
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

function articleBody(page, pages) {
  const content = element('div', 'wiki-content');
  const headings = [];
  let group;
  for (const line of page.body.replace(/\r\n?/g, '\n').split('\n')) {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const bullet = /^\s*(?:([-*])|(\d+)\.)\s+(.+)$/.exec(line);
    if (!line.trim()) {
      group = null;
    } else if (heading) {
      group = null;
      const title = element(heading[1].length === 3 ? 'h3' : 'h2');
      title.id = page.id + '/section-' + (headings.length + 1);
      title.tabIndex = -1;
      appendInline(title, heading[2], pages);
      headings.push(title);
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
  return { content, headings };
}

function tableOfContents(headings) {
  const toc = element('nav', 'wiki-toc');
  toc.setAttribute('aria-label', '문서 목차');
  toc.append(element('div', 'wiki-toc-title', '목차'));
  const list = element('ol');
  let primary;
  let children;
  for (const heading of headings) {
    const item = element('li');
    const link = element('a', '', heading.textContent);
    link.href = '#' + heading.id;
    item.append(link);
    if (heading.tagName === 'H3' && primary) {
      if (!children) {
        children = element('ol');
        primary.append(children);
      }
      children.append(item);
    } else {
      list.append(item);
      primary = heading.tagName === 'H2' ? item : null;
      children = null;
    }
  }
  toc.append(list);
  return toc;
}

function wikiPhoto(image, lazy) {
  if (!image.layout || !image.src) return null;
  const photo = element('img', 'wiki-image wiki-' + image.layout);
  photo.src = image.src;
  photo.alt = image.alt;
  photo.decoding = 'async';
  photo.loading = lazy ? 'lazy' : 'eager';
  photo.referrerPolicy = 'no-referrer';
  return photo;
}

function wikiInfobox(page, photo, pages) {
  const list = element('dl', 'wiki-facts');
  for (const line of page.facts.split(/\r?\n/)) {
    const index = line.indexOf('|');
    if (index < 1) continue;
    const label = line.slice(0, index).trim();
    const value = line.slice(index + 1).trim();
    if (!label || !value) continue;
    const row = element('div');
    const detail = element('dd');
    appendInline(detail, value, pages);
    row.append(element('dt', '', label), detail);
    list.append(row);
  }
  if (!photo && !list.children.length) return null;
  const info = element('aside', 'wiki-infobox');
  info.setAttribute('aria-label', '기본 정보');
  info.append(element('h2', '', '기본 정보'));
  if (photo) info.append(photo);
  if (list.children.length) info.append(list);
  return info;
}

export function buildWiki(config, active, includeAll = false) {
  const shell = element('div', 'wiki-shell');
  const wiki = element('div', 'wiki');
  applyTheme(wiki, config.theme);
  const header = element('header', 'wiki-heading');
  const mark = element('span', 'wiki-mark');
  mark.setAttribute('aria-hidden', 'true');
  header.append(mark, element('span', '', config.title.trim() || '나의 성향글'));
  const layout = element('div', 'wiki-layout');
  const tabs = element('nav', 'wiki-pages');
  tabs.setAttribute('aria-label', '문서 목록');
  const links = element('div', 'wiki-pages-list');
  tabs.append(element('div', 'wiki-pages-title', '문서'), links);
  const paper = element(includeAll ? 'main' : 'div', 'wiki-paper');

  config.pages.forEach((page) => {
    const label = pageName(page);
    const tab = element('a', 'wiki-page-link', label);
    tab.href = '#' + page.id;
    if (page.id === active) tab.setAttribute('aria-current', 'page');
    links.append(tab);

    if (page.id === active || includeAll) {
      const article = element('article', 'wiki-article');
      article.dataset.page = page.id;
      article.hidden = page.id !== active;
      article.append(element('h1', '', page.title.trim() || label));
      const photo = wikiPhoto(page.image, includeAll);
      if (photo && page.image.layout === 'cover') article.append(photo);
      const { content, headings } = articleBody(page, config.pages);
      const info = wikiInfobox(page, page.image.layout === 'profile' ? photo : null, config.pages);
      const body = element('div', 'wiki-article-body');
      if (info) body.append(info);
      if (headings.length) headings[0].before(tableOfContents(headings));
      body.append(content);
      article.append(body);
      paper.append(article);
    }
  });

  layout.append(tabs, paper);
  wiki.append(header, layout);
  shell.append(wiki);
  return shell;
}

export function applyTheme(wiki, theme) {
  for (const [key, color] of Object.entries(theme)) wiki.style.setProperty('--wiki-' + key, color);
  wiki.style.setProperty('--wiki-header-text', headerTextFor(theme.header));
}

function navigatePublished() {
  const articles = [...document.querySelectorAll('[data-page]')];
  const tabs = [...document.querySelectorAll('.wiki-page-link')];
  const title = document.title;

  let previous;
  function update() {
    const fragment = location.hash.slice(1);
    const [pageId] = fragment.split('/');
    const active = articles.find((article) => article.dataset.page === pageId) || articles[0];
    for (const article of articles) article.hidden = article !== active;
    for (const tab of tabs) {
      if (tab.hash === '#' + active.dataset.page) {
        tab.setAttribute('aria-current', 'page');
        if (active !== previous && tab.parentElement.scrollWidth > tab.parentElement.clientWidth) {
          tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      } else {
        tab.removeAttribute('aria-current');
      }
    }
    document.title = active === articles[0] ? title : active.querySelector('h1').textContent + ' · ' + title;
    const section = document.getElementById(fragment);
    if (section) {
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    } else if (previous && previous !== active) {
      window.scrollTo(0, 0);
    }
    previous = active;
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
  style.textContent = css + '\nbody { margin: 0; padding: clamp(0px, 4vw - 12px, 48px); }';
  page.head.append(viewport, style);
  page.body.style.backgroundColor = config.theme.background;
  page.body.append(buildWiki(config, config.pages[0].id, true));
  const script = page.createElement('script');
  script.textContent = '(' + navigatePublished.toString() + ')();';
  page.body.append(script);
  return '<!doctype html>\n' + page.documentElement.outerHTML;
}
