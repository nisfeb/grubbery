(function(root) {
  'use strict';

  var SANDBOX_ROOT = '/apps/ai-apps';
  var SANDBOX_IFRAME_ATTRS = 'allow-scripts allow-forms';
  var SANDBOX_CSP =
    "default-src 'none'; " +
    "script-src 'unsafe-inline' blob: data:; " +
    "style-src 'unsafe-inline' blob: data:; " +
    "img-src data: blob:; " +
    "font-src data:; " +
    "media-src data: blob:; " +
    "worker-src blob: data:; " +
    "connect-src 'none'; " +
    "frame-src 'none'; " +
    "object-src 'none'; " +
    "form-action 'none'; " +
    "base-uri 'none';";

  var SENSITIVE_TOKENS = [
    'wallet', 'gevulot', 'nebula', 'groundwire', 'seed', 'mnemonic',
    'privkey', 'private-key', 'private_key', 'xprv', 'zprv', 'tprv', 'yprv',
    'keystore', 'secret', 'credential', 'jael', 'passphrase',
    'weir.json', 'link.json', 'grant.json', 'groups.json', 'auth.json', '.env'
  ];

  function hasSensitiveToken(raw) {
    var low = String(raw || '').toLowerCase();
    for (var i = 0; i < SENSITIVE_TOKENS.length; i++) {
      if (low.indexOf(SENSITIVE_TOKENS[i]) >= 0) return true;
    }
    return false;
  }

  function isValidAppSlug(raw) {
    var s = String(raw || '');
    if (!s || s.length > 48) return false;
    if (s === 'api' || s === 'raw') return false;
    if (hasSensitiveToken(s)) return false;
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(s)) return false;
    if (s.indexOf('--') >= 0) return false;
    return true;
  }

  function validateSandboxPath(raw, allowRoot) {
    var s = String(raw || '');
    if (!s) return { ok: false, error: 'Access denied: path is required.' };
    if (/[\x00-\x20\x7f-\xff\\%:?#~*"'<>|]/.test(s)) {
      return { ok: false, error: 'Access denied: path contains disallowed characters or encoding.' };
    }
    if (s.indexOf('..') >= 0 || s.indexOf('//') >= 0) {
      return { ok: false, error: 'Access denied: path traversal is prohibited.' };
    }
    if (hasSensitiveToken(s)) {
      return { ok: false, error: 'Access denied: wallet, key, seed-phrase, and secret paths are strictly prohibited.' };
    }
    var trimmed = s.length > 1 && s.charAt(s.length - 1) === '/' ? s.slice(0, -1) : s;
    if (trimmed === SANDBOX_ROOT) {
      return allowRoot
        ? { ok: true, path: SANDBOX_ROOT, slug: '' }
        : { ok: false, error: 'Access denied: operation cannot target /apps/ai-apps root.' };
    }
    if (trimmed.indexOf(SANDBOX_ROOT + '/') !== 0) {
      return { ok: false, error: 'Access denied: path must remain strictly inside /apps/ai-apps.' };
    }
    var sub = trimmed.slice(SANDBOX_ROOT.length + 1).split('/');
    if (sub.length > 6) {
      return { ok: false, error: 'Access denied: path exceeds maximum sandbox depth.' };
    }
    if (!isValidAppSlug(sub[0])) {
      return { ok: false, error: 'Access denied: invalid app slug.' };
    }
    for (var i = 0; i < sub.length; i++) {
      var seg = sub[i];
      if (!seg || seg.length > 80 || seg.charAt(0) === '.' || seg.charAt(seg.length - 1) === '.' || !/^[a-z0-9._-]+$/.test(seg)) {
        return { ok: false, error: 'Access denied: invalid path segment.' };
      }
    }
    return { ok: true, path: trimmed, slug: sub[0] || '' };
  }

  function normalizeBundleRelPath(baseFile, ref) {
    var raw = String(ref || '').trim();
    if (!raw) return null;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return null;
    raw = raw.split('#')[0].split('?')[0];
    if (!raw || raw.indexOf('\\') >= 0 || raw.indexOf('%') >= 0) return null;
    var baseParts = [];
    if (raw.charAt(0) === '/') {
      raw = raw.slice(1);
    } else if (baseFile && baseFile.indexOf('/') >= 0) {
      baseParts = baseFile.split('/').slice(0, -1);
    }
    var segs = baseParts.concat(raw.split('/'));
    var out = [];
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (!seg || seg === '.') continue;
      if (seg === '..') {
        if (!out.length) return null;
        out.pop();
        continue;
      }
      if (!/^[a-z0-9._-]+$/i.test(seg) || seg.charAt(0) === '.') return null;
      out.push(seg.toLowerCase());
    }
    return out.length ? out.join('/') : null;
  }

  function escapeInlineScript(js) {
    return String(js || '')
      .replace(/<\/(script)/gi, '<\\/$1')
      .replace(/<!--/g, '<\\!--');
  }

  function escapeInlineStyle(css) {
    return String(css || '').replace(/<\/(style)/gi, '<\\/$1');
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function utf8ToBase64(str) {
    if (typeof Buffer === 'function') {
      return Buffer.from(String(str || ''), 'utf8').toString('base64');
    }
    try {
      var bytes = new TextEncoder().encode(String(str || ''));
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    } catch (e) {
      return '';
    }
  }

  function parseAttr(tagStr, attrName) {
    var re = new RegExp('(?:^|\\s)' + attrName + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i');
    var m = re.exec(tagStr);
    return m ? (m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : (m[3] || ''))) : '';
  }

  function hasBoolAttr(tagStr, attrName) {
    var re = new RegExp('(?:^|\\s)' + attrName + '(?:\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s>]+))?(?=\\s|$|>)', 'i');
    return re.test(tagStr);
  }

  function buildBridgeScript(slug, filesMap, bridgeNonce) {
    var safeMeta = JSON.stringify({
      slug: String(slug || ''),
      nonce: String(bridgeNonce || ''),
      files: filesMap
    }).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

    return (
      '<script>(function(){' +
      'var D=' + safeMeta + ';' +
      'var F=Object.freeze(D.files||{});' +
      'function post(kind,payload){try{if(window.parent&&window.parent!==window){window.parent.postMessage({grubberyAiApp:true,nonce:D.nonce,slug:D.slug,kind:kind,payload:payload},"*");}}catch(e){}}' +
      'try{var _noRtc=function(){throw new Error("WebRTC disabled in sandbox");};Object.defineProperty(window,"RTCPeerConnection",{value:_noRtc,writable:false,configurable:false});if("webkitRTCPeerConnection" in window)Object.defineProperty(window,"webkitRTCPeerConnection",{value:_noRtc,writable:false,configurable:false});}catch(e){}' +
      'try{' +
      'var _U=Function.prototype.bind.bind(Function.prototype.call);' +
      'var _Str=String;' +
      'var _toLow=_U(String.prototype.toLowerCase);' +
      'var _idx=_U(String.prototype.indexOf);' +
      'var _lidx=_U(String.prototype.lastIndexOf);' +
      'var _slc=_U(String.prototype.slice);' +
      'var _mkObj=Object.create;' +
      'var _def=Object.defineProperty;' +
      'var _gopd=Object.getOwnPropertyDescriptor;' +
      'var _badTag=function(s){var lo=_toLow(s);var ci=_lidx(lo,":");var n=ci>=0?_slc(lo,ci+1):lo;return n==="iframe"||n==="frame"||n==="object"||n==="embed";};' +
      'var _ce=_U(Document.prototype.createElement);' +
      '_def(Document.prototype,"createElement",{value:function(t,o){var ts=_Str(t);if(_badTag(ts))throw new Error("Nested frames disabled in sandbox");return _ce(this,ts,o);},writable:false,configurable:false});' +
      'var _cens=_U(Document.prototype.createElementNS);' +
      '_def(Document.prototype,"createElementNS",{value:function(ns,t,o){var ts=_Str(t);if(_badTag(ts))throw new Error("Nested frames disabled in sandbox");return _cens(this,ns,ts,o);},writable:false,configurable:false});' +
      'var _rmChild=_U(Node.prototype.removeChild);' +
      'var _elQsa=_U(Element.prototype.querySelectorAll);' +
      'var _dfQsa=typeof DocumentFragment!=="undefined"?_U(DocumentFragment.prototype.querySelectorAll):null;' +
      'var _g=function(p,k){var d=p?_gopd(p,k):null;return d&&typeof d.get==="function"?_U(d.get):null;};' +
      'var _s=function(p,k){var d=p?_gopd(p,k):null;return d&&typeof d.set==="function"?_U(d.set):null;};' +
      'var _gParent=_g(Node.prototype,"parentNode");' +
      'var _gType=_g(Node.prototype,"nodeType");' +
      'var _gFirst=_g(Node.prototype,"firstChild");' +
      'var _gNext=_g(Node.prototype,"nextSibling");' +
      'var _gDoc=_g(Node.prototype,"ownerDocument");' +
      'var _gLocal=_g(Element.prototype,"localName");' +
      'var _gTag=_g(Element.prototype,"tagName");' +
      'var _gNs=_g(Element.prototype,"namespaceURI");' +
      'var _gHost=typeof ShadowRoot!=="undefined"?_g(ShadowRoot.prototype,"host"):null;' +
      'var _gTplCont=typeof HTMLTemplateElement!=="undefined"?_g(HTMLTemplateElement.prototype,"content"):null;' +
      'var _gInner=_g(Element.prototype,"innerHTML");' +
      'var _sInner=_s(Element.prototype,"innerHTML");' +
      'var _sOuter=_s(Element.prototype,"outerHTML");' +
      'var _gOuter=_g(Element.prototype,"outerHTML");' +
      'var _sSrInner=typeof ShadowRoot!=="undefined"?_s(ShadowRoot.prototype,"innerHTML"):null;' +
      'var _gSrInner=typeof ShadowRoot!=="undefined"?_g(ShadowRoot.prototype,"innerHTML"):null;' +
      'var _gAdded=typeof MutationRecord!=="undefined"?_g(MutationRecord.prototype,"addedNodes"):null;' +
      'var _gIcw=typeof HTMLIFrameElement!=="undefined"?_g(HTMLIFrameElement.prototype,"contentWindow"):null;' +
      'var _gFcw=typeof HTMLFrameElement!=="undefined"?_g(HTMLFrameElement.prototype,"contentWindow"):null;' +
      'var _gDocEl=_g(Document.prototype,"documentElement");' +
      'var _rawAppend=_U(Node.prototype.appendChild);' +
      'var _rawInsertBefore=_U(Node.prototype.insertBefore);' +
      'var _rawCreateFrag=_U(Document.prototype.createDocumentFragment);' +
      'var _killEl=function(el){' +
      'try{var cw=_gIcw?_gIcw(el):null;if(cw)cw.RTCPeerConnection=_noRtc;}catch(e){}' +
      'try{var fcw=_gFcw?_gFcw(el):null;if(fcw)fcw.RTCPeerConnection=_noRtc;}catch(e){}' +
      'try{var p=_gParent?_gParent(el):null;if(p)_rmChild(p,el);}catch(e){}' +
      '};' +
      'var _BAD_SEL="*|iframe,*|frame,*|object,*|embed";' +
      'var _scrub=function(node){' +
      'if(!node)return;' +
      'var nt=0;try{nt=_gType?_gType(node):0;}catch(e){return;}' +
      'if(nt===1){' +
      'var nm="";try{nm=_gLocal?_gLocal(node):(_gTag?_toLow(_gTag(node)):"");}catch(e){}' +
      'if(nm==="iframe"||nm==="frame"||nm==="object"||nm==="embed"){_killEl(node);return;}' +
      'if(nm==="template"&&_gTplCont){try{_scrub(_gTplCont(node));}catch(e){}}' +
      'try{var list=_elQsa(node,_BAD_SEL);for(var i=0,el;(el=list[i])!=null;i++)_killEl(el);}catch(e){}' +
      'try{var ts=_elQsa(node,"*|template");for(var ti=0,te;(te=ts[ti])!=null;ti++){if(_gTplCont)_scrub(_gTplCont(te));}}catch(e){}' +
      '}else if(nt===11&&_dfQsa){' +
      'try{var fl=_dfQsa(node,_BAD_SEL);for(var j=0,fel;(fel=fl[j])!=null;j++)_killEl(fel);}catch(e){}' +
      'try{var fts=_dfQsa(node,"*|template");for(var fti=0,fte;(fte=fts[fti])!=null;fti++){if(_gTplCont)_scrub(_gTplCont(fte));}}catch(e){}' +
      '}else if(nt===9&&_gDocEl){' +
      'try{_scrub(_gDocEl(node));}catch(e){}' +
      '}' +
      '};' +
      'var _guardNode=function(node){' +
      'if(!node||typeof node!=="object")return node;' +
      'var nt=0;try{nt=_gType?_gType(node):0;}catch(e){return node;}' +
      'if(nt===1){' +
      'var nm="";try{nm=_gLocal?_gLocal(node):(_gTag?_toLow(_gTag(node)):"");}catch(e){}' +
      'if(nm==="iframe"||nm==="frame"||nm==="object"||nm==="embed")throw new Error("Nested frames disabled in sandbox");' +
      '}' +
      '_scrub(node);return node;' +
      '};' +
      'var _mayHaveFrame=function(s){var lo=_toLow(s);return _idx(lo,"frame")>=0||_idx(lo,"object")>=0||_idx(lo,"embed")>=0;};' +
      'var _parseIntoFrag=function(ctxEl,s){' +
      'var doc=(ctxEl&&_gDoc?_gDoc(ctxEl):null)||document;' +
      'var ns=ctxEl&&_gNs?_gNs(ctxEl):"http://www.w3.org/1999/xhtml";' +
      'var ln=ctxEl&&_gLocal?_gLocal(ctxEl):"div";' +
      'var box=_cens(doc,ns,ln);' +
      '_sInner(box,s);' +
      'var holder=(ln==="template"&&_gTplCont)?_gTplCont(box):box;' +
      'var frag=_rawCreateFrag(doc);' +
      'var ch;while((ch=_gFirst(holder))!=null)_rawAppend(frag,ch);' +
      '_scrub(frag);' +
      'return frag;' +
      '};' +
      'if(_sInner&&_gInner){_def(Element.prototype,"innerHTML",{get:function(){return _gInner(this);},set:function(v){' +
      'var s=_Str(v);if(!_mayHaveFrame(s)){_sInner(this,s);return;}' +
      'var frag=_parseIntoFrag(this,s);' +
      'var tgt=(_gLocal&&_gLocal(this)==="template"&&_gTplCont)?_gTplCont(this):this;' +
      'var c;while((c=_gFirst(tgt))!=null)_rmChild(tgt,c);' +
      '_rawAppend(tgt,frag);' +
      '},configurable:false});}' +
      'if(_sOuter&&_gOuter){_def(Element.prototype,"outerHTML",{get:function(){return _gOuter(this);},set:function(v){' +
      'var s=_Str(v);if(!_mayHaveFrame(s)){_sOuter(this,s);return;}' +
      'var p=_gParent(this);if(!p)return;' +
      'var pt=_gType(p);if(pt===9){_sOuter(this,"");return;}' +
      'var ctx=pt===1?p:null;' +
      'var frag=_parseIntoFrag(ctx,s);' +
      '_rawInsertBefore(p,frag,this);_rmChild(p,this);' +
      '},configurable:false});}' +
      'if(_sSrInner&&_gSrInner){_def(ShadowRoot.prototype,"innerHTML",{get:function(){return _gSrInner(this);},set:function(v){' +
      'var s=_Str(v);if(!_mayHaveFrame(s)){_sSrInner(this,s);return;}' +
      'var frag=_parseIntoFrag(_gHost?_gHost(this):null,s);' +
      'var c;while((c=_gFirst(this))!=null)_rmChild(this,c);' +
      '_rawAppend(this,frag);' +
      '},configurable:false});}' +
      'var _adjCtx=function(el){if(!el)return null;return(_gLocal&&_gLocal(el)==="html"&&_gNs&&_gNs(el)==="http://www.w3.org/1999/xhtml")?null:el;};' +
      'var _iah=typeof Element.prototype.insertAdjacentHTML==="function"?_U(Element.prototype.insertAdjacentHTML):null;' +
      'if(_iah){_def(Element.prototype,"insertAdjacentHTML",{value:function(pos,h){' +
      'var s=_Str(h);if(!_mayHaveFrame(s))return _iah(this,pos,s);' +
      'var p=_toLow(_Str(pos));' +
      'if(p==="beforebegin"||p==="afterend"){' +
      'var par=_gParent(this);if(!par)return _iah(this,pos,"");' +
      'var pt=_gType(par);if(pt===9)return _iah(this,pos,"");' +
      'var ctx=_adjCtx(pt===1?par:null);' +
      '_rawInsertBefore(par,_parseIntoFrag(ctx,s),p==="beforebegin"?this:_gNext(this));return;' +
      '}' +
      'if(p==="afterbegin"){_rawInsertBefore(this,_parseIntoFrag(_adjCtx(this),s),_gFirst(this));return;}' +
      'if(p==="beforeend"){_rawAppend(this,_parseIntoFrag(_adjCtx(this),s));return;}' +
      'return _iah(this,pos,"");' +
      '},writable:false,configurable:false});}' +
      'var _wrapSetter=function(proto,name){var g=_g(proto,name);var s=_s(proto,name);if(!g||!s)return;_def(proto,name,{get:function(){return g(this);},set:function(v){if(v)_guardNode(v);s(this,v);},configurable:false});};' +
      'if(typeof HTMLTableElement!=="undefined"){_wrapSetter(HTMLTableElement.prototype,"caption");_wrapSetter(HTMLTableElement.prototype,"tHead");_wrapSetter(HTMLTableElement.prototype,"tFoot");}' +
      '_wrapSetter(Document.prototype,"body");' +
      'var _iae=typeof Element.prototype.insertAdjacentElement==="function"?_U(Element.prototype.insertAdjacentElement):null;' +
      'if(_iae){_def(Element.prototype,"insertAdjacentElement",{value:function(pos,el){return _iae(this,pos,_guardNode(el));},writable:false,configurable:false});}' +
      'var _wrap1=function(proto,name){if(!proto||typeof proto[name]!=="function")return;var fn=_U(proto[name]);_def(proto,name,{value:function(a,b){_guardNode(a);return arguments.length>1?fn(this,a,b):fn(this,a);},writable:false,configurable:false});};' +
      '_wrap1(Node.prototype,"appendChild");_wrap1(Node.prototype,"insertBefore");_wrap1(Node.prototype,"replaceChild");' +
      'var _ap=_U(Function.prototype.apply);' +
      'var _wrapVar=function(proto,name){if(!proto||typeof proto[name]!=="function")return;var rawFn=proto[name];_def(proto,name,{value:function(){for(var i=0;i<arguments.length;i++)_guardNode(arguments[i]);return _ap(rawFn,this,arguments);},writable:false,configurable:false});};' +
      'var _nProtos=[Element.prototype,Document.prototype,typeof DocumentFragment!=="undefined"?DocumentFragment.prototype:null];' +
      'for(var pi=0;pi<_nProtos.length;pi++){if(_nProtos[pi]){_wrapVar(_nProtos[pi],"append");_wrapVar(_nProtos[pi],"prepend");_wrapVar(_nProtos[pi],"replaceChildren");_wrap1(_nProtos[pi],"moveBefore");}}' +
      'var _cProtos=[Element.prototype,typeof CharacterData!=="undefined"?CharacterData.prototype:null,typeof DocumentType!=="undefined"?DocumentType.prototype:null];' +
      'for(var ci=0;ci<_cProtos.length;ci++){if(_cProtos[ci]){_wrapVar(_cProtos[ci],"before");_wrapVar(_cProtos[ci],"after");_wrapVar(_cProtos[ci],"replaceWith");}}' +
      'if(typeof Range!=="undefined"){' +
      '_wrap1(Range.prototype,"insertNode");_wrap1(Range.prototype,"surroundContents");' +
      'if(typeof Range.prototype.createContextualFragment==="function"){var _ccf=_U(Range.prototype.createContextualFragment);_def(Range.prototype,"createContextualFragment",{value:function(h){var fr=_ccf(this,_Str(h));_scrub(fr);return fr;},writable:false,configurable:false});}' +
      '}' +
      'if(typeof DOMParser!=="undefined"&&typeof DOMParser.prototype.parseFromString==="function"){' +
      'var _pfs=_U(DOMParser.prototype.parseFromString);' +
      '_def(DOMParser.prototype,"parseFromString",{value:function(s,t){var doc=_pfs(this,s,t);_scrub(doc);return doc;},writable:false,configurable:false});' +
      '}' +
      'var _obsOpts=_mkObj(null);_obsOpts.childList=true;_obsOpts.subtree=true;' +
      'var _obs=null;var _obsObserve=typeof MutationObserver==="function"?_U(MutationObserver.prototype.observe):null;' +
      'if(typeof MutationObserver==="function"&&_obsObserve&&_gAdded){' +
      '_obs=new MutationObserver(function(muts){for(var i=0,m;(m=muts[i])!=null;i++){var a=_gAdded(m);for(var j=0,n;(n=a[j])!=null;j++){try{_scrub(n);}catch(e){}}}});' +
      '_obsObserve(_obs,document,_obsOpts);' +
      '}' +
      'var _as=typeof Element.prototype.attachShadow==="function"?_U(Element.prototype.attachShadow):null;' +
      'if(_as){' +
      '_def(Element.prototype,"attachShadow",{value:function(init){' +
      'if(!_obs||!_obsObserve)throw new Error("Shadow DOM disabled in sandbox");' +
      'var safeInit=_mkObj(null);' +
      'safeInit.mode=(init&&init.mode==="closed")?"closed":"open";' +
      'safeInit.delegatesFocus=!!(init&&init.delegatesFocus);' +
      'safeInit.slotAssignment=(init&&init.slotAssignment==="manual")?"manual":"named";' +
      'safeInit.clonable=false;' +
      'var sr=_as(this,safeInit);' +
      '_obsObserve(_obs,sr,_obsOpts);' +
      '_scrub(sr);return sr;' +
      '},writable:false,configurable:false});' +
      '}' +
      'if(typeof HTMLSelectElement!=="undefined")_wrap1(HTMLSelectElement.prototype,"add");' +
      'if(typeof HTMLOptionsCollection!=="undefined")_wrap1(HTMLOptionsCollection.prototype,"add");' +
      'var _noUnsafe=function(){throw new Error("Unsafe HTML parsing disabled in sandbox");};' +
      'if(typeof XSLTProcessor!=="undefined"){' +
      'if("transformToFragment" in XSLTProcessor.prototype)_def(XSLTProcessor.prototype,"transformToFragment",{value:_noUnsafe,writable:false,configurable:false});' +
      'if("transformToDocument" in XSLTProcessor.prototype)_def(XSLTProcessor.prototype,"transformToDocument",{value:_noUnsafe,writable:false,configurable:false});' +
      '_def(window,"XSLTProcessor",{value:_noUnsafe,writable:false,configurable:false});' +
      '}' +
      'if("setHTMLUnsafe" in Element.prototype)_def(Element.prototype,"setHTMLUnsafe",{value:_noUnsafe,writable:false,configurable:false});' +
      'if(typeof ShadowRoot!=="undefined"&&"setHTMLUnsafe" in ShadowRoot.prototype)_def(ShadowRoot.prototype,"setHTMLUnsafe",{value:_noUnsafe,writable:false,configurable:false});' +
      'if("parseHTMLUnsafe" in Document)_def(Document,"parseHTMLUnsafe",{value:_noUnsafe,writable:false,configurable:false});' +
      'if("write" in Document.prototype)_def(Document.prototype,"write",{value:_noUnsafe,writable:false,configurable:false});' +
      'if("writeln" in Document.prototype)_def(Document.prototype,"writeln",{value:_noUnsafe,writable:false,configurable:false});' +
      'if("execCommand" in Document.prototype)_def(Document.prototype,"execCommand",{value:_noUnsafe,writable:false,configurable:false});' +
      '}catch(e){}' +
      'try{Object.defineProperty(window,"grubberyApp",{value:Object.freeze({' +
      'slug:D.slug,' +
      'listFiles:function(){return Object.keys(F);},' +
      'readFile:function(p){var k=String(p||"").replace(/^\\.\\//,"").replace(/^\\//,"").toLowerCase();return Object.prototype.hasOwnProperty.call(F,k)?F[k]:null;}' +
      '}),writable:false,configurable:false});}catch(e){}' +
      'document.addEventListener("click",function(ev){var el=ev.target&&ev.target.closest?ev.target.closest("a[href]"):null;if(el){var h=el.getAttribute("href")||"";if(h&&h.charAt(0)!=="#"){ev.preventDefault();}}},true);' +
      'window.addEventListener("error",function(ev){' +
      'var msg=(ev&&ev.message)?String(ev.message):"Runtime error";' +
      'var loc=(ev&&ev.lineno)?(" (line "+ev.lineno+")"):"";' +
      'post("error",{message:msg+loc});' +
      '});' +
      'window.addEventListener("unhandledrejection",function(ev){' +
      'var r=ev&&ev.reason;var msg=(r&&r.message)?String(r.message):String(r||"Unhandled promise rejection");' +
      'post("error",{message:msg});' +
      '});' +
      '})();<\/script>'
    );
  }

  function buildSandboxedSrcdoc(bundle, opts) {
    bundle = bundle || {};
    opts = opts || {};
    var slug = String(bundle.slug || '');
    var title = String(bundle.title || slug || 'Sandboxed App');
    var files = Array.isArray(bundle.files) ? bundle.files : [];
    var byPath = Object.create(null);
    var readableFiles = Object.create(null);
    var htmlEntry = null;
    var entryPref = String(bundle.entry || 'index.html').replace(/^\/+/, '').toLowerCase();

    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (!f || !f.path) continue;
      var rel = String(f.path).replace(/^\/+/, '').toLowerCase();
      if (rel.indexOf('..') >= 0 || rel.indexOf('\\') >= 0) continue;
      byPath[rel] = f;
      readableFiles[rel] = typeof f.content === 'string' ? f.content : '';
      if (rel === entryPref) htmlEntry = f;
    }
    if (!htmlEntry) {
      if (byPath['index.html']) {
        htmlEntry = byPath['index.html'];
      } else {
        var keys = Object.keys(byPath);
        for (var j = 0; j < keys.length; j++) {
          if (/\.html?$/i.test(keys[j])) {
            htmlEntry = byPath[keys[j]];
            break;
          }
        }
      }
    }

    var cspMeta = '<meta http-equiv="Content-Security-Policy" content="' + escapeHtml(SANDBOX_CSP) + '">';
    var bridge = buildBridgeScript(slug, readableFiles, opts.bridgeNonce || '');
    // Prepending doctype + CSP meta + bridge as the VERY FIRST bytes guarantees
    // the HTML5 parser activates CSP before any author comment, <script>, or
    // markup can ever run (defeating comment-<head> and pre-<head> bypasses).
    var prologue = '<!doctype html>' + cspMeta + '\n' + bridge + '\n';

    if (!htmlEntry) {
      var listItems = Object.keys(byPath).map(function(k) {
        return '<li><code>' + escapeHtml(k) + '</code></li>';
      }).join('');
      return (
        prologue +
        '<html><head><meta charset="utf-8">' +
        '<title>' + escapeHtml(title) + '</title>' +
        '<style>body{font-family:system-ui,-apple-system,sans-serif;padding:24px;color:#e5e7eb;background:#111827;margin:0}h1{font-size:18px;margin:0 0 8px}p{color:#9ca3af;font-size:14px}ul{padding-left:20px;color:#d1d5db;font-size:13px}</style>' +
        '</head><body><h1>' + escapeHtml(title) + '</h1>' +
        '<p>No HTML entry file (<code>index.html</code>) found yet in <code>/apps/ai-apps/' + escapeHtml(slug) + '</code>.</p>' +
        (listItems ? '<ul>' + listItems + '</ul>' : '') +
        '</body></html>'
      );
    }

    var entryRel = String(htmlEntry.path || 'index.html').replace(/^\/+/, '').toLowerCase();
    var html = String(htmlEntry.content || '');

    // Strip any leading <!doctype ...>, author CSP meta, and <base> tags
    html = html.replace(/^\s*<!doctype\b[^>]*>\s*/i, '');
    html = html.replace(/<meta\b[^>]*http-equiv\s*=\s*(?:"content-security-policy"|'content-security-policy'|content-security-policy)[^>]*>/gi, '');
    html = html.replace(/<base\b[^>]*>/gi, '');

    // Handle <link> tags: inline local stylesheets, strip dns-prefetch/preconnect/external links
    html = html.replace(/<link\b[^>]*>/gi, function(tag) {
      var relAttr = parseAttr(tag, 'rel').toLowerCase();
      if (relAttr.indexOf('stylesheet') < 0) {
        return '<!-- stripped non-stylesheet link -->';
      }
      var href = parseAttr(tag, 'href');
      var target = normalizeBundleRelPath(entryRel, href);
      if (!target || !byPath[target]) {
        return '<!-- blocked external/missing stylesheet: ' + escapeHtml(href) + ' -->';
      }
      return '<style data-sandbox-src="' + escapeHtml(target) + '">\n' + escapeInlineStyle(byPath[target].content) + '\n</style>';
    });

    // Inline relative <script src="..."> tags as base64 data: URLs so defer,
    // async, and type="module" semantics are preserved and closing-tag escaping
    // edge cases inside JS source cannot occur.
    html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, function(full, attrs) {
      var src = parseAttr(attrs, 'src');
      if (!src) return full;
      var target = normalizeBundleRelPath(entryRel, src);
      if (!target || !byPath[target]) {
        return '<!-- blocked external/missing script: ' + escapeHtml(src) + ' -->';
      }
      var b64 = utf8ToBase64(byPath[target].content);
      var typeAttr = parseAttr(attrs, 'type');
      var kept = '';
      if (typeAttr && typeAttr.toLowerCase() === 'module') kept += ' type="module"';
      if (hasBoolAttr(attrs, 'defer')) kept += ' defer';
      if (hasBoolAttr(attrs, 'async')) kept += ' async';
      return '<script' + kept + ' data-sandbox-src="' + escapeHtml(target) + '" src="data:text/javascript;base64,' + b64 + '"><\/script>';
    });

    // Inline relative SVG image <img src="..."> tags from bundle files
    html = html.replace(/<img\b[^>]*>/gi, function(tag) {
      var src = parseAttr(tag, 'src');
      var target = normalizeBundleRelPath(entryRel, src);
      if (!target || !byPath[target]) return tag;
      var ct = String(byPath[target].content_type || '').toLowerCase();
      if (ct.indexOf('svg') >= 0 || /\.svg$/i.test(target)) {
        var b64 = utf8ToBase64(byPath[target].content);
        if (b64) {
          return tag.replace(/(^|\s)src\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '$1src="data:image/svg+xml;base64,' + b64 + '"');
        }
      }
      return tag;
    });

    // Escape nested frame/plugin opening tags (<iframe, <frame, <object, <embed)
    // and neutralize declarative shadowrootmode attributes regardless of quotes
    // or XML prefixes, so app HTML cannot spawn unpatched child windows or shadow DOMs.
    html = html.replace(/<(\s*\/?\s*(?:[a-z0-9_-]+:)?(?:iframe|frame|object|embed)\b)/gi, '&lt;$1');
    html = html.replace(/\bshadowrootmode\s*=/gi, 'data-blocked-shadowrootmode=');

    if (/<html\b/i.test(html)) {
      return prologue + html;
    }
    return prologue + '<html><head><meta charset="utf-8"><title>' + escapeHtml(title) + '</title></head><body>\n' + html + '\n</body></html>';
  }

  function formatBytes(n) {
    var num = Number(n) || 0;
    if (num < 1024) return num + ' B';
    if (num < 1024 * 1024) return (num / 1024).toFixed(1) + ' KB';
    return (num / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function parseArgsObject(raw) {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    if (typeof raw === 'string' && raw.trim()) {
      try {
        var dec = JSON.parse(raw);
        if (dec && typeof dec === 'object' && !Array.isArray(dec)) return dec;
      } catch (e) {}
    }
    return {};
  }

  function formatToolActivity(ev) {
    ev = ev || {};
    var name = String(ev.name || '');
    var args = parseArgsObject(ev.arguments);
    var target = '';
    if (args.path && args.name) target = String(args.path).replace(/\/$/, '') + '/' + String(args.name);
    else if (args.path) target = String(args.path);
    else if (args.from && args.to) target = String(args.from) + ' -> ' + String(args.to);
    else if (args.src_path && args.src_name) target = String(args.src_path) + '/' + String(args.src_name);

    var verbMap = {
      sandbox_list_apps: 'Listed sandbox apps',
      sandbox_browse: 'Browsed',
      sandbox_read: 'Read',
      sandbox_write: 'Saved',
      sandbox_edit: 'Edited',
      sandbox_create_folder: 'Created folder',
      sandbox_delete_file: 'Deleted file',
      sandbox_delete_folder: 'Deleted folder',
      sandbox_move: 'Moved',
      sandbox_copy: 'Copied'
    };
    var verb = verbMap[name] || name || 'Tool';
    return target ? (verb + ' ' + target) : verb;
  }

  function parseAiAppRoute(pathname) {
    var p = String(pathname || '');
    if (p === '/apps/grubbery/ai-apps' || p === '/apps/grubbery/ai-apps/') {
      return { isAiApps: true, slug: '' };
    }
    var m = /^\/apps\/grubbery\/ai-apps\/([a-z0-9][a-z0-9-]*)\/?$/.exec(p);
    if (m && isValidAppSlug(m[1])) {
      return { isAiApps: true, slug: m[1] };
    }
    return { isAiApps: false, slug: '' };
  }

  var api = {
    SANDBOX_ROOT: SANDBOX_ROOT,
    SANDBOX_IFRAME_ATTRS: SANDBOX_IFRAME_ATTRS,
    SANDBOX_CSP: SANDBOX_CSP,
    hasSensitiveToken: hasSensitiveToken,
    isValidAppSlug: isValidAppSlug,
    validateSandboxPath: validateSandboxPath,
    normalizeBundleRelPath: normalizeBundleRelPath,
    escapeInlineScript: escapeInlineScript,
    escapeInlineStyle: escapeInlineStyle,
    buildSandboxedSrcdoc: buildSandboxedSrcdoc,
    formatBytes: formatBytes,
    formatToolActivity: formatToolActivity,
    parseAiAppRoute: parseAiAppRoute
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.grubberyAiApps = api;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
