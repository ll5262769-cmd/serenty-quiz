(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const ALLOWED_TAGS = new Set([
    'STRONG', 'B', 'EM', 'I', 'U', 'SUB', 'SUP', 'BR', 'P', 'DIV',
    'UL', 'OL', 'LI', 'SPAN', 'CODE', 'MARK', 'SMALL',
    'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD'
  ]);
  const ALLOWED_CLASSES = new Set([
    'math', 'math-block', 'frac', 'frac-num', 'frac-den', 'sqrt', 'rad', 'radicand', 'phasor', 'vec',
    'cloze-pill', 'cloze-open', 'hl', 'opt-ref', 'badge', 'errata-mini', 'num', 'sub', 'sub-note',
    'blank-slot', 'ans-sec-title', 'ans-pt', 'ans-math', 'ans-tip', 'ans-emph'
  ]);
  const DROP_CONTENT_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE']);

  function sanitizeElement(node, doc) {
    const children = Array.from(node.childNodes);
    for (let i = 0; i < children.length; i++) {
      const ch = children[i];
      if (ch.nodeType === 8) {
        node.removeChild(ch);
        continue;
      }
      if (ch.nodeType !== 1) continue;
      const tag = ch.tagName.toUpperCase();
      if (DROP_CONTENT_TAGS.has(tag)) {
        node.removeChild(ch);
        continue;
      }
      if (!ALLOWED_TAGS.has(tag)) {
        // Unwrap disallowed element but keep safe text children
        sanitizeElement(ch, doc);
        while (ch.firstChild) node.insertBefore(ch.firstChild, ch);
        node.removeChild(ch);
        continue;
      }
      const attrs = Array.from(ch.attributes);
      for (let j = 0; j < attrs.length; j++) {
        const name = attrs[j].name.toLowerCase();
        const val = attrs[j].value || '';
        if (name.startsWith('on')) {
          ch.removeAttribute(attrs[j].name);
        } else if (name === 'class') {
          const safe = val.split(/\s+/).filter(c => ALLOWED_CLASSES.has(c));
          if (safe.length) ch.setAttribute('class', safe.join(' '));
          else ch.removeAttribute('class');
        } else if ((name === 'colspan' || name === 'rowspan') && /^\d{1,2}$/.test(val)) {
          ch.setAttribute(name, val);
        } else {
          ch.removeAttribute(attrs[j].name);
        }
      }
      sanitizeElement(ch, doc);
    }
  }

  function sanitizeHtml(input) {
    if (input === null || input === undefined) return '';
    const str = String(input);
    if (str.indexOf('<') === -1 && str.indexOf('&') === -1) return str;
    if (typeof document === 'undefined' || !document.createElement) {
      return escapeHtml(str);
    }
    const tpl = document.createElement('template');
    tpl.innerHTML = str;
    sanitizeElement(tpl.content, document);
    return tpl.innerHTML;
  }

  function escapeHtml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stripHtml(s) {
    return String(s || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function svgToDataUri(svgStr) {
    if (!svgStr || typeof svgStr !== 'string') return '';
    let clean = svgStr.trim();
    // Strip any script / foreignObject / inline event handlers / javascript: href
    clean = clean.replace(/<script[\s\S]*?<\/script>/gi, '');
    clean = clean.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
    clean = clean.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    clean = clean.replace(/(?:xlink:)?href\s*=\s*["']\s*javascript:[^"']*["']/gi, '');
    // Escape bare '&' characters so SVG XML stays strictly valid
    clean = clean.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
    if (!/xmlns\s*=/.test(clean)) {
      clean = clean.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(clean);
  }

  function safeAssetSrc(asset) {
    if (!asset || typeof asset !== 'object') return '';
    if (asset.type === 'svg' && asset.data) {
      return svgToDataUri(asset.data);
    }
    if (asset.data && /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);/i.test(asset.data)) {
      if (/^data:image\/svg\+xml/i.test(asset.data)) return '';
      return asset.data;
    }
    return '';
  }

  function hasUnsafeMarkup(str) {
    if (!str) return false;
    return /<\s*(script|iframe|object|embed|style)\b|\son[a-z]+\s*=|javascript:/i.test(String(str));
  }

  UQ.sanitizer = {
    sanitizeHtml,
    escapeHtml,
    stripHtml,
    svgToDataUri,
    safeAssetSrc,
    hasUnsafeMarkup
  };
})(window);
