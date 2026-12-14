/**
 * Guards interactive corner dice & board controls against promotional Netlify
 * badges/drawers injected outside #root on Netlify deployments.
 */
function isNetlifyInjectedElement(el: Element): boolean {
  if (el.id === 'root' || el.closest('#root')) return false;

  const tag = el.tagName.toLowerCase();
  const id = (el.id || '').toLowerCase();
  const cls =
    typeof el.className === 'string' ? el.className.toLowerCase() : '';
  const src = (el.getAttribute('src') || '').toLowerCase();
  const href = (el.getAttribute('href') || '').toLowerCase();
  const aria = (el.getAttribute('aria-label') || '').toLowerCase();

  if (
    tag.includes('netlify') ||
    id.includes('netlify') ||
    cls.includes('netlify') ||
    el.hasAttribute('data-netlify-badge') ||
    el.hasAttribute('data-netlify-drawer')
  ) {
    return true;
  }

  if (
    (tag === 'iframe' && src.includes('netlify')) ||
    (tag === 'a' && href.includes('netlify.com')) ||
    aria.includes('powered by netlify') ||
    aria.includes('netlify drawer')
  ) {
    return true;
  }

  if (el.parentElement === document.body) {
    const text = (el.textContent || '').trim().toLowerCase();
    if (
      text === 'powered by netlify' ||
      text === 'deployed with netlify' ||
      text === 'deployed on netlify'
    ) {
      return true;
    }
    const netlifyAnchor = el.querySelector(
      'a[href*="netlify.com"], [id*="netlify" i], [class*="netlify" i]'
    );
    if (netlifyAnchor && el.children.length <= 3 && text.length <= 80) {
      return true;
    }
  }

  return false;
}

function neutralizeElement(el: HTMLElement): void {
  el.style.setProperty('display', 'none', 'important');
  el.style.setProperty('visibility', 'hidden', 'important');
  el.style.setProperty('pointer-events', 'none', 'important');
  el.style.setProperty('z-index', '-1', 'important');
  el.style.setProperty('width', '0px', 'important');
  el.style.setProperty('height', '0px', 'important');
  el.style.setProperty('overflow', 'hidden', 'important');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('inert', '');
}

function scanOutsideRoot(): void {
  if (typeof document === 'undefined') return;
  const candidates: Element[] = [];

  if (document.body) {
    for (const child of Array.from(document.body.children)) {
      if (child.id !== 'root') candidates.push(child);
    }
  }
  for (const child of Array.from(document.documentElement.children)) {
    const tag = child.tagName.toLowerCase();
    if (tag !== 'head' && tag !== 'body') {
      candidates.push(child);
    }
  }

  const tagged = document.querySelectorAll(
    'netlify-badge, [data-netlify-badge], [data-netlify-drawer], #netlify-badge, #netlify-drawer, .netlify-badge, iframe[src*="netlify"]'
  );
  tagged.forEach((el) => candidates.push(el));

  for (const node of candidates) {
    if (node instanceof HTMLElement && isNetlifyInjectedElement(node)) {
      neutralizeElement(node);
    }
  }
}

function checkAddedSubtree(node: Node): void {
  if (!(node instanceof HTMLElement) || node.id === 'root') return;
  if (isNetlifyInjectedElement(node)) {
    neutralizeElement(node);
    return;
  }
  const nested = node.querySelectorAll(
    'netlify-badge, [data-netlify-badge], [data-netlify-drawer], #netlify-badge, #netlify-drawer, .netlify-badge, iframe[src*="netlify"]'
  );
  for (let i = 0; i < nested.length; i++) {
    const el = nested[i];
    if (el instanceof HTMLElement && isNetlifyInjectedElement(el)) {
      neutralizeElement(el);
    }
  }
}

export function initNetlifyBadgeGuard(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  scanOutsideRoot();

  const observer = new MutationObserver((mutations) => {
    for (let i = 0; i < mutations.length; i++) {
      const added = mutations[i].addedNodes;
      for (let j = 0; j < added.length; j++) {
        checkAddedSubtree(added[j]);
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: false,
  });

  if (document.body) {
    observer.observe(document.body, {
      childList: true,
      subtree: false,
    });
  }
}
