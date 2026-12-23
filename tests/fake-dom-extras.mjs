// Adds the DOM methods the chat renderer uses to a test's fake node class.
export function extendFakeNode(Node) {
  const def = (name, fn) => {
    if (!(name in Node.prototype)) Object.defineProperty(Node.prototype, name, { configurable: true, writable: true, value: fn });
  };
  const get = (name, fn) => {
    if (!(name in Node.prototype)) Object.defineProperty(Node.prototype, name, { configurable: true, get: fn });
  };
  def('insertBefore', function(el, ref) {
    if (el.parentNode) el.parentNode.removeChild(el);
    const at = ref ? this.children.indexOf(ref) : -1;
    if (at < 0) return this.appendChild(el);
    this.children.splice(at, 0, el);
    el.parentNode = this;
    return el;
  });
  def('append', function(...els) { els.forEach((el) => this.appendChild(el)); });
  def('replaceChildren', function(...els) { this.innerHTML = ''; this.append(...els); });
  // Fake nodes hold either children or raw html, so inserted html becomes a child.
  def('insertAdjacentHTML', function(_where, html) {
    if (!html) return;
    const el = new Node('span');
    el.innerHTML = html;
    this.appendChild(el);
  });
  def('cloneNode', function() {
    const el = new Node(this.tagName);
    el.className = this.className;
    return el;
  });
  get('childNodes', function() { return this.children; });
  // Raw html is not parsed, except a flat run of empty tags like the
  // "<summary></summary><div></div>" the renderer uses as a skeleton.
  const kids = (node) => {
    const html = node._html || node.html || '';
    if (!node.children.length && /^(<(\w+)[^>]*><\/\2>)+$/.test(html)) {
      const tags = [...html.matchAll(/<(\w+)[^>]*><\//g)].map((m) => m[1]);
      node.innerHTML = '';
      tags.forEach((t) => node.appendChild(new Node(t)));
    }
    return node.children;
  };
  get('firstChild', function() { return kids(this)[0] || null; });
  get('lastChild', function() { return kids(this).at(-1) || null; });
  // Text reads back escaped, as in a browser, so markup checks mean something.
  const html = Object.getOwnPropertyDescriptor(Node.prototype, 'innerHTML');
  Object.defineProperty(Node.prototype, 'innerHTML', {
    ...html,
    get() {
      if (this.children.length) return this.children.map((c) => c.innerHTML).join('');
      if (!this._text) return html.get.call(this);
      return this._text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
  });
}
