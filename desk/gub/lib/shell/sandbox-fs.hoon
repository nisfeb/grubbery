::  lib/tool-bundle/sandbox-fs: Option A interim security boundary for
::  sandboxed AI filesystem MCP access and AI-generated applications.
::
::  All AI filesystem operations are strictly scoped to /apps/ai-apps.
::  Any path outside /apps/ai-apps, any path traversal or encoding trick,
::  any governance/executable file (weir.json, link.json, *.hoon, *.sig),
::  and any wallet, key, seed-phrase, or secret path (/apps/wallet*,
::  /apps/gevulot*, /sys/jael*, etc.) is explicitly rejected.
::
::  Import-free so it compiles hermetically inside /tools/code/lib, inside
::  desk/gub/nex/shell.hoon, and in offline vere eval unit suites.
::
|%
::  Canonical sandbox root path and resource bounds
::
++  sandbox-root      `path`/apps/ai-apps
++  sandbox-root-txt  '/apps/ai-apps'
++  max-file-bytes    262.144
++  max-depth         6
++  max-seg-len       80
++  max-slug-len      48
++  max-bundle-bytes  1.048.576
++  max-bundle-files  64
++  max-apps          32
::  Allowlisted sandboxed filesystem MCP tool names
::
++  sandbox-tool-names
  ^-  (list @t)
  :~  'sandbox_browse'
      'sandbox_read'
      'sandbox_write'
      'sandbox_edit'
      'sandbox_create_folder'
      'sandbox_delete_file'
      'sandbox_delete_folder'
      'sandbox_move'
      'sandbox_copy'
      'sandbox_list_apps'
  ==
::  +is-sandbox-tool: strict allowlist check for sandboxed MCP endpoints
::  and the shell AI tool-calling loop.
::
++  is-sandbox-tool
  |=  name=@t
  ^-  ?
  %+  lien  sandbox-tool-names
  |=(n=@t =(n name))
::  +is-mutating-tool: whether a sandbox tool changes files in /apps/ai-apps
::
++  is-mutating-tool
  |=  name=@t
  ^-  ?
  ?|  =('sandbox_write' name)
      =('sandbox_edit' name)
      =('sandbox_create_folder' name)
      =('sandbox_delete_file' name)
      =('sandbox_delete_folder' name)
      =('sandbox_move' name)
      =('sandbox_copy' name)
  ==
::  +ascii-lower: lowercase ASCII letters in a tape
::
++  ascii-lower
  |=  t=tape
  ^-  tape
  %+  turn  t
  |=  c=@tD
  ?:  &((gte c 'A') (lte c 'Z'))  (add c 32)
  c
::  +has-sub: case-insensitive substring check on an already-lowercased tape
::
++  has-sub
  |=  [hay=tape ned=tape]
  ^-  ?
  ?=(^ (find ned hay))
::  +sensitive-tokens: explicit defense-in-depth denylist covering Bitcoin
::  wallets, Gevulot, keys, seed phrases, credentials, and Grubbery
::  governance/permission files.
::
++  sensitive-tokens
  ^-  (list tape)
  :~  "wallet"
      "gevulot"
      "nebula"
      "groundwire"
      "seed"
      "mnemonic"
      "privkey"
      "private-key"
      "private_key"
      "xprv"
      "zprv"
      "tprv"
      "yprv"
      "keystore"
      "secret"
      "credential"
      "jael"
      "passphrase"
      "weir.json"
      "link.json"
      "grant.json"
      "groups.json"
      "auth.json"
      ".env"
  ==
::  +has-sensitive-token: true if raw input (case-insensitively) matches
::  any wallet, key, seed-phrase, secret, or governance token.
::
++  has-sensitive-token
  |=  raw=@t
  ^-  ?
  =/  low=tape  (ascii-lower (trip raw))
  %+  lien  sensitive-tokens
  |=(tok=tape (has-sub low tok))
::  +has-bad-raw-chars: reject control chars, whitespace, backslashes,
::  percent-encoding, colons, query/fragment delimiters, tildes, quotes.
::
++  has-bad-raw-chars
  |=  raw=@t
  ^-  ?
  %+  lien  (trip raw)
  |=  c=@tD
  ?|  (lte c 32)
      (gte c 127)
      =(92 c)    ::  backslash
      =('%' c)
      =(':' c)
      =('?' c)
      =('#' c)
      =(';' c)
      =('~' c)
      =('*' c)
      =('"' c)
      =(39 c)    ::  single quote
      =('<' c)
      =('>' c)
      =('|' c)
  ==
::  +split-slash: split a non-empty '/'-prefixed tape into raw segments,
::  preserving empty segments so '//' is detected and rejected.
::
++  split-slash
  |=  t=tape
  ^-  (list tape)
  ?~  t  ~
  =/  rem=tape  t
  =|  cur=tape
  =|  acc=(list tape)
  |-  ^-  (list tape)
  ?~  rem  (flop [(flop cur) acc])
  ?:  =('/' i.rem)
    $(rem t.rem, acc [(flop cur) acc], cur ~)
  $(rem t.rem, cur [i.rem cur])
::  +is-safe-seg-char: allow only lowercase ASCII letters, digits, '.',
::  '-', and '_' so every segment is a valid, canonical @ta knot.
::
++  is-safe-seg-char
  |=  c=@tD
  ^-  ?
  ?|  &((gte c 'a') (lte c 'z'))
      &((gte c '0') (lte c '9'))
      =('.' c)
      =('-' c)
      =('_' c)
  ==
::  +valid-segment: validate one directory or filename segment inside the
::  sandbox (non-empty, bounded length, safe chars, no leading/trailing
::  dot, no consecutive dots '..').
::
++  valid-segment
  |=  seg=tape
  ^-  ?
  ?~  seg  |
  =/  full=tape  seg
  =/  len=@ud  (lent full)
  ?:  (gth len max-seg-len)  |
  ?:  =('.' i.seg)  |
  ?:  =('.' (rear full))  |
  ?:  ?=(^ (find ".." full))  |
  (levy full is-safe-seg-char)
::  +validate-slug: validate an AI app slug (lowercase alphanumeric +
::  hyphens, starting and ending with alphanumeric, non-sensitive).
::
++  validate-slug
  |=  raw=@t
  ^-  (each @ta @t)
  ?:  =('' raw)
    [%| 'Access denied: app slug is required.']
  ?:  (has-sensitive-token raw)
    [%| 'Access denied: wallet, key, seed-phrase, and secret paths are strictly prohibited.']
  =/  t=tape  (trip raw)
  ?~  t  [%| 'Access denied: app slug is required.']
  =/  full=tape  t
  =/  len=@ud  (lent full)
  ?:  (gth len max-slug-len)
    [%| 'Access denied: app slug exceeds maximum length (48 characters).']
  =/  is-alnum
    |=  c=@tD
    ^-  ?
    |(&((gte c 'a') (lte c 'z')) &((gte c '0') (lte c '9')))
  ?.  &((is-alnum i.t) (is-alnum (rear full)))
    [%| 'Access denied: app slug must start and end with lowercase letters or digits.']
  ?.  %+  levy  full
      |=(c=@tD |((is-alnum c) =('-' c)))
    [%| 'Access denied: app slug may only contain lowercase letters, digits, and hyphens.']
  ?:  ?=(^ (find "--" full))
    [%| 'Access denied: app slug cannot contain consecutive hyphens.']
  ?:  |(=('api' raw) =('raw' raw))
    [%| 'Access denied: app slug is reserved.']
  [%& `@ta`raw]
::  +parse-sandbox-segments: core Option A boundary validator.
::  Enforces:
::    1. Explicit wallet/key/seed-phrase/secret denylist
::    2. Strict rejection of traversal, encoding, backslashes, '//'
::    3. Exact canonical prefix /apps/ai-apps (no /apps/ai-apps-evil)
::    4. Validated segments & depth cap beneath /apps/ai-apps
::
++  parse-sandbox-segments
  |=  [raw=@t allow-root=?]
  ^-  (each path @t)
  ?:  =('' raw)
    [%| 'Access denied: path is required and must be inside /apps/ai-apps.']
  ?:  (has-bad-raw-chars raw)
    [%| 'Access denied: path contains disallowed characters or encoding.']
  =/  t=tape  (trip raw)
  ?~  t  [%| 'Access denied: path is required.']
  =/  full=tape  t
  ?:  ?=(^ (find ".." full))
    [%| 'Access denied: path traversal (..) is prohibited.']
  ?:  ?=(^ (find "//" full))
    [%| 'Access denied: malformed path (//).']
  ?:  (has-sensitive-token raw)
    [%| 'Access denied: wallet, key, seed-phrase, and secret paths are strictly prohibited.']
  ?.  =('/' i.t)
    [%| 'Access denied: path must be absolute and start with /apps/ai-apps.']
  ::  strip a single optional trailing '/' (except bare '/')
  =/  trimmed=tape
    ?:  &((gth (lent full) 1) =('/' (rear full)))
      (snip full)
    full
  ?~  trimmed
    [%| 'Access denied: path must remain strictly inside /apps/ai-apps.']
  =/  rest=tape  t.trimmed
  ?:  =(~ rest)
    [%| 'Access denied: path must remain strictly inside /apps/ai-apps.']
  =/  segs=(list tape)  (split-slash rest)
  ?.  ?=([* * *] segs)
    [%| 'Access denied: path must remain strictly inside /apps/ai-apps.']
  ?.  &(=("apps" i.segs) =("ai-apps" i.t.segs))
    [%| 'Access denied: path must remain strictly inside /apps/ai-apps.']
  =/  sub=(list tape)  t.t.segs
  ?:  &(?=(~ sub) !allow-root)
    [%| 'Access denied: operation cannot target the /apps/ai-apps root itself.']
  ?:  (gth (lent sub) max-depth)
    [%| 'Access denied: path exceeds maximum sandbox directory depth.']
  ::  first segment under /apps/ai-apps MUST always be a valid app slug
  ::  (closes nested create_folder / move bypasses in one central place)
  ?:  ?=(^ sub)
    =/  slug-ok=(each @ta @t)  (validate-slug (crip i.sub))
    ?:  ?=(%| -.slug-ok)  slug-ok
    =/  sub-list=(list tape)  sub
    ?.  (levy sub-list valid-segment)
      [%| 'Access denied: path contains an invalid segment name (use lowercase letters, digits, ., _, -).']
    [%& (weld sandbox-root (turn sub-list |=(s=tape `@ta`(crip s))))]
  [%& sandbox-root]
::  +validate-dir-path: validate a directory path inside /apps/ai-apps
::  (root /apps/ai-apps itself IS allowed for browse/create-folder parent).
::
++  validate-dir-path
  |=  raw=@t
  ^-  (each path @t)
  (parse-sandbox-segments raw &)
::  +validate-sub-path: validate a path strictly BENEATH /apps/ai-apps
::  (rejects /apps/ai-apps itself; used for delete_folder, move, etc.).
::
++  validate-sub-path
  |=  raw=@t
  ^-  (each path @t)
  (parse-sandbox-segments raw |)
::  +file-ext: extract lowercase extension after the final '.', or ''
::
++  file-ext
  |=  filename=@t
  ^-  @t
  =/  t=tape  (ascii-lower (trip filename))
  =/  idx=(unit @ud)  (find "." (flop t))
  ?~  idx  ''
  (crip (slag (sub (lent t) u.idx) t))
::  +allowed-write-mime: map allowed sandbox file extensions to safe MIME
::  types. Explicitly forbids .hoon, .sig, binaries, and unknown types.
::
++  allowed-write-mime
  |=  filename=@t
  ^-  (unit @t)
  =/  ext=@t  (file-ext filename)
  ?+  ext  ~
    %html  `'text/html'
    %htm   `'text/html'
    %css   `'text/css'
    %js    `'application/javascript'
    %mjs   `'application/javascript'
    %json  `'application/json'
    %svg   `'image/svg+xml'
    %md    `'text/markdown'
    %txt   `'text/plain'
    %csv   `'text/csv'
    %xml   `'application/xml'
    %yaml  `'text/plain'
    %yml   `'text/plain'
  ==
::  +is-disallowed-exec-ext: true for Hoon, sig, or executable extensions
::
++  is-disallowed-exec-ext
  |=  filename=@t
  ^-  ?
  =/  ext=@t  (file-ext filename)
  ?|  =('hoon' ext)
      =('sig' ext)
      =('sh' ext)
      =('py' ext)
      =('wasm' ext)
      =('exe' ext)
      =('pill' ext)
      =('jam' ext)
  ==
::  +validate-filename: validate a filename inside the sandbox
::
++  validate-filename
  |=  [raw=@t for-write=?]
  ^-  (each @ta @t)
  ?:  =('' raw)
    [%| 'Access denied: filename is required.']
  ?:  (has-bad-raw-chars raw)
    [%| 'Access denied: filename contains disallowed characters.']
  ?:  ?=(^ (find "/" (trip raw)))
    [%| 'Access denied: filename must not contain path separators.']
  ?:  (has-sensitive-token raw)
    [%| 'Access denied: wallet, key, seed-phrase, secret, and governance filenames are strictly prohibited.']
  ?.  (valid-segment (trip raw))
    [%| 'Access denied: invalid filename (use lowercase letters, digits, ., _, -).']
  ?:  (is-disallowed-exec-ext raw)
    [%| 'Access denied: executable or Hoon/sig files are not permitted inside /apps/ai-apps.']
  ?:  &(for-write ?=(~ (allowed-write-mime raw)))
    [%| 'Access denied: unsupported file extension (allowed: html, css, js, mjs, json, svg, md, txt, csv, xml, yaml).']
  [%& `@ta`raw]
::  +validate-file-rail: validate [dir-path, filename] inside /apps/ai-apps.
::  Files must live inside an app folder (/apps/ai-apps/<slug>/...), never
::  loose at /apps/ai-apps root for writes (reads also stay under root).
::
++  validate-file-rail
  |=  [dir-raw=@t name-raw=@t for-write=?]
  ^-  (each [pax=path name=@ta] @t)
  =/  dir=(each path @t)
    (parse-sandbox-segments dir-raw !for-write)
  ?:  ?=(%| -.dir)  dir
  =/  nam=(each @ta @t)  (validate-filename name-raw for-write)
  ?:  ?=(%| -.nam)  nam
  ::  ensure app slug (first segment beneath /apps/ai-apps) is valid when present
  =/  sub=path  (slag 2 p.dir)
  ?:  &(?=(^ sub) for-write)
    =/  slug-ok=(each @ta @t)  (validate-slug i.sub)
    ?:  ?=(%| -.slug-ok)  slug-ok
    [%& p.dir p.nam]
  [%& p.dir p.nam]
::  +validate-content-size: enforce 256 KB per-file cap
::
++  validate-content-size
  |=  content=@t
  ^-  (each ~ @t)
  ?:  (gth (met 3 content) max-file-bytes)
    [%| 'Access denied: file content exceeds maximum sandbox size (256 KB).']
  [%& ~]
::  +app-slug-of-path: extract <slug> from /apps/ai-apps/<slug>[/...]
::
++  app-slug-of-path
  |=  pax=path
  ^-  (unit @ta)
  ?.  ?=([%apps %'ai-apps' @ *] pax)  ~
  `i.t.t.pax
::  +ct-to-mite: convert 'text/html' or 'image/svg+xml' to mite path
::
++  ct-to-mite
  |=  ct=@t
  ^-  path
  =/  t=tape  (trip ct)
  =/  i=(unit @ud)  (find "/" t)
  ?~  i  ~[`@ta`ct]
  ~[`@ta`(crip (scag u.i t)) `@ta`(crip (slag +(u.i) t))]
::  +arg-str: read string field from a tool args map
::
++  arg-str
  |=  [args=(map @t json) k=@t]
  ^-  (unit @t)
  =/  v=(unit json)  (~(get by args) k)
  ?~  v  ~
  ?.  ?=([%s *] u.v)  ~
  `p.u.v
::  +validate-tool-args: central Option A gateway check for every sandbox
::  MCP tool call (used both by mcp.hoon on /grubbery/tools/sandbox AND by
::  shell.hoon's AI tool-calling dispatcher before executing any tool).
::
++  validate-tool-args
  |=  [tool=@t args=(map @t json)]
  ^-  (each (unit @ta) @t)
  ?.  (is-sandbox-tool tool)
    [%| (rap 3 'Access denied: tool "' tool '" is not permitted in the sandboxed AI filesystem.' ~)]
  ?:  =('sandbox_list_apps' tool)
    [%& ~]
  ?:  =('sandbox_browse' tool)
    =/  p=@t  (fall (arg-str args 'path') sandbox-root-txt)
    =/  res=(each path @t)  (validate-dir-path p)
    ?:  ?=(%| -.res)  res
    [%& (app-slug-of-path p.res)]
  ?:  =('sandbox_read' tool)
    =/  p=(unit @t)  (arg-str args 'path')
    =/  n=(unit @t)  (arg-str args 'name')
    ?~  p  [%| 'Missing required argument: path']
    ?~  n  [%| 'Missing required argument: name']
    =/  res=(each [pax=path name=@ta] @t)  (validate-file-rail u.p u.n |)
    ?:  ?=(%| -.res)  res
    [%& (app-slug-of-path pax.p.res)]
  ?:  =('sandbox_write' tool)
    =/  p=(unit @t)  (arg-str args 'path')
    =/  n=(unit @t)  (arg-str args 'name')
    =/  c=(unit @t)  (arg-str args 'content')
    ?~  p  [%| 'Missing required argument: path']
    ?~  n  [%| 'Missing required argument: name']
    ?~  c  [%| 'Missing required argument: content']
    =/  sz=(each ~ @t)  (validate-content-size u.c)
    ?:  ?=(%| -.sz)  sz
    =/  res=(each [pax=path name=@ta] @t)  (validate-file-rail u.p u.n &)
    ?:  ?=(%| -.res)  res
    [%& (app-slug-of-path pax.p.res)]
  ?:  =('sandbox_edit' tool)
    =/  p=(unit @t)  (arg-str args 'path')
    =/  n=(unit @t)  (arg-str args 'name')
    =/  o=(unit @t)  (arg-str args 'old_string')
    =/  nw=(unit @t)  (arg-str args 'new_string')
    ?~  p  [%| 'Missing required argument: path']
    ?~  n  [%| 'Missing required argument: name']
    ?~  o  [%| 'Missing required argument: old_string']
    ?~  nw  [%| 'Missing required argument: new_string']
    =/  sz=(each ~ @t)  (validate-content-size u.nw)
    ?:  ?=(%| -.sz)  sz
    =/  res=(each [pax=path name=@ta] @t)  (validate-file-rail u.p u.n &)
    ?:  ?=(%| -.res)  res
    [%& (app-slug-of-path pax.p.res)]
  ?:  =('sandbox_create_folder' tool)
    =/  p=(unit @t)  (arg-str args 'path')
    =/  n=(unit @t)  (arg-str args 'name')
    ?~  p  [%| 'Missing required argument: path']
    ?~  n  [%| 'Missing required argument: name']
    =/  dir=(each path @t)  (validate-dir-path u.p)
    ?:  ?=(%| -.dir)  dir
    ::  if parent is /apps/ai-apps root, folder name must be a valid app slug
    =/  is-root=?  =(sandbox-root p.dir)
    ?:  is-root
      =/  slug-ok=(each @ta @t)  (validate-slug u.n)
      ?:  ?=(%| -.slug-ok)  slug-ok
      [%& `p.slug-ok]
    =/  full=@t  (rap 3 (spat p.dir) '/' u.n ~)
    =/  sub=(each path @t)  (validate-sub-path full)
    ?:  ?=(%| -.sub)  sub
    [%& (app-slug-of-path p.sub)]
  ?:  =('sandbox_delete_file' tool)
    =/  p=(unit @t)  (arg-str args 'path')
    =/  n=(unit @t)  (arg-str args 'name')
    ?~  p  [%| 'Missing required argument: path']
    ?~  n  [%| 'Missing required argument: name']
    =/  res=(each [pax=path name=@ta] @t)  (validate-file-rail u.p u.n |)
    ?:  ?=(%| -.res)  res
    [%& (app-slug-of-path pax.p.res)]
  ?:  =('sandbox_delete_folder' tool)
    =/  p=(unit @t)  (arg-str args 'path')
    ?~  p  [%| 'Missing required argument: path']
    =/  res=(each path @t)  (validate-sub-path u.p)
    ?:  ?=(%| -.res)  res
    [%& (app-slug-of-path p.res)]
  ?:  =('sandbox_move' tool)
    =/  fr=(unit @t)  (arg-str args 'from')
    =/  to=(unit @t)  (arg-str args 'to')
    ?~  fr  [%| 'Missing required argument: from']
    ?~  to  [%| 'Missing required argument: to']
    =/  r1=(each path @t)  (validate-sub-path u.fr)
    ?:  ?=(%| -.r1)  r1
    =/  r2=(each path @t)  (validate-sub-path u.to)
    ?:  ?=(%| -.r2)  r2
    ?~  p.r2
      [%| 'Access denied: invalid destination path.']
  ::  enforce destination exec-extension and filename safety for file moves
  ?:  (gth (lent p.r2) 3)
    =/  dst-name=@ta  (rear p.r2)
    ?:  (is-disallowed-exec-ext dst-name)
      [%| 'Access denied: executable or Hoon/sig files are not permitted inside /apps/ai-apps.']
    [%& (app-slug-of-path p.r2)]
  [%& (app-slug-of-path p.r2)]
  ?:  =('sandbox_copy' tool)
    =/  sp=(unit @t)  (arg-str args 'src_path')
    =/  sn=(unit @t)  (arg-str args 'src_name')
    =/  dp=(unit @t)  (arg-str args 'dst_path')
    =/  dn=(unit @t)  (arg-str args 'dst_name')
    ?~  sp  [%| 'Missing required argument: src_path']
    ?~  sn  [%| 'Missing required argument: src_name']
    ?~  dp  [%| 'Missing required argument: dst_path']
    =/  r1=(each [pax=path name=@ta] @t)  (validate-file-rail u.sp u.sn |)
    ?:  ?=(%| -.r1)  r1
    =/  r2=(each [pax=path name=@ta] @t)
      (validate-file-rail u.dp (fall dn u.sn) &)
    ?:  ?=(%| -.r2)  r2
    [%& (app-slug-of-path pax.p.r2)]
  [%| 'Access denied: unsupported sandbox tool.']
::  +validate-manifest-entry: validate an optional manifest.json entry
::  filename (must be a safe local HTML file without traversal).
::
++  validate-manifest-entry
  |=  raw=@t
  ^-  (unit @ta)
  ?:  =('' raw)  ~
  =/  ok=(each @ta @t)  (validate-filename raw &)
  ?:  ?=(%| -.ok)  ~
  =/  ext=@t  (file-ext p.ok)
  ?.  |(=('html' ext) =('htm' ext))  ~
  `p.ok
::  +clean-meta: strip control chars and cap UTF-8 length on untrusted
::  manifest metadata (title/description).
::
++  clean-meta
  |=  [raw=@t max=@ud]
  ^-  @t
  =/  pre=tape
    %+  murn  (trip raw)
    |=  c=@tD
    ^-  (unit @tD)
    ?:  |(=(10 c) =(13 c) =(9 c))  ``@tD`32
    ?:  |((lth c 32) =(127 c))  ~
    `c
  =/  maybe=(unit (list @c))  (mole |.((tuba pre)))
  ?~  maybe  (end [3 max] (crip pre))
  ?:  (lte (lent u.maybe) max)  (crip pre)
  (crip (tufa (scag max u.maybe)))
::  +scrub-token-prefix: redact occurrences of a secret prefix ONLY when
::  preceded by a non-identifier boundary and followed by at least
::  `min-tail` token characters, so ordinary words like "task-item",
::  "desk-bar", or "mask-box" are never corrupted.
::
++  scrub-token-prefix
  |=  [src=tape pre=tape min-tail=@ud allow-b64=?]
  ^-  tape
  ?~  pre  src
  =/  plen=@ud  (lent pre)
  =/  is-word
    |=  c=@tD
    ^-  ?
    ?|  &((gte c 'a') (lte c 'z'))
        &((gte c 'A') (lte c 'Z'))
        &((gte c '0') (lte c '9'))
        =('_' c)  =('-' c)
    ==
  =/  is-tok
    |=  c=@tD
    ^-  ?
    ?|  &((gte c 'a') (lte c 'z'))
        &((gte c 'A') (lte c 'Z'))
        &((gte c '0') (lte c '9'))
        =('-' c)  =('_' c)  =('.' c)
        &(allow-b64 |(=(43 c) =('/' c) =('=' c)))
    ==
  =|  rev-out=tape
  =/  cur=tape  src
  |-  ^-  tape
  =/  idx=(unit @ud)  (find pre cur)
  ?~  idx  (weld (flop rev-out) cur)
  =/  before=tape  (scag u.idx cur)
  =/  prev-ok=?
    ?~  before
      ?~  rev-out  &
      !(is-word i.rev-out)
    !(is-word (rear `tape`before))
  =/  after=tape  (slag (add u.idx plen) cur)
  =/  tok-len=@ud
    =/  a=tape  after
    =|  n=@ud
    |-  ^-  @ud
    ?~  a  n
    ?.  (is-tok i.a)  n
    $(a t.a, n +(n))
  ?.  &(prev-ok (gte tok-len min-tail))
    =/  adv=@ud  (add u.idx plen)
    $(cur (slag adv cur), rev-out (weld (flop (scag adv cur)) rev-out))
  =/  rest=tape  (slag tok-len after)
  $(cur rest, rev-out (weld (flop "[REDACTED]") (weld (flop before) rev-out)))
::  +scrub-secrets: defense-in-depth scrubbing of extended private keys,
::  API keys, and bearer tokens without corrupting ordinary words such as
::  "task-item" or "desk-bar".
::
++  scrub-secrets
  |=  raw=@t
  ^-  @t
  =/  t=tape  (trip raw)
  =.  t  (scrub-token-prefix t "xprv" 40 |)
  =.  t  (scrub-token-prefix t "zprv" 40 |)
  =.  t  (scrub-token-prefix t "tprv" 40 |)
  =.  t  (scrub-token-prefix t "yprv" 40 |)
  =.  t  (scrub-token-prefix t "sk-or-" 12 |)
  =.  t  (scrub-token-prefix t "sk-ant-" 12 |)
  =.  t  (scrub-token-prefix t "sk-proj-" 12 |)
  =.  t  (scrub-token-prefix t "sk-" 32 |)
  =.  t  (scrub-token-prefix t "Bearer " 12 &)
  (crip t)
::  +fn-tool: helper to build one OpenAI function tool definition JSON
::
++  fn-tool
  |=  [nm=@t desc=@t props=(list [@t @t @t]) req=(list @t)]
  ^-  json
  =/  pmap=(map @t json)
    %-  ~(gas by *(map @t json))
    %+  turn  props
    |=  [k=@t typ=@t pdesc=@t]
    :-  k
    %-  pairs:enjs:format
    :~  ['type' s+typ]
        ['description' s+pdesc]
    ==
  %-  pairs:enjs:format
  :~  ['type' s+'function']
      :-  'function'
      %-  pairs:enjs:format
      :~  ['name' s+nm]
          ['description' s+desc]
          :-  'parameters'
          %-  pairs:enjs:format
          :~  ['type' s+'object']
              ['properties' [%o pmap]]
              ['required' a+(turn req |=(r=@t s+r))]
          ==
      ==
  ==
::  +sandbox-openai-tools: OpenAI-compatible function tool schemas for the
::  10 sandboxed filesystem MCP tools, strictly scoped to /apps/ai-apps.
::
++  sandbox-openai-tools
  ^-  json
  :-  %a
  :~  %:  fn-tool
        'sandbox_list_apps'
        'List all AI-generated apps saved inside the sandboxed /apps/ai-apps directory, including each app slug, title, description, and entry file.'
        ~
        ~
      ==
      %:  fn-tool
        'sandbox_browse'
        'List subdirectories and files inside a directory within /apps/ai-apps (strictly sandboxed; paths outside /apps/ai-apps are denied).'
        ~[['path' 'string' 'Directory path inside /apps/ai-apps (optional; default: "/apps/ai-apps").']]
        ~
      ==
      %:  fn-tool
        'sandbox_read'
        'Read a text file inside /apps/ai-apps/<app-slug>/.'
        :~  ['path' 'string' 'Directory path inside /apps/ai-apps (e.g. "/apps/ai-apps/pomodoro").']
            ['name' 'string' 'Filename to read (e.g. "index.html", "app.js", "manifest.json").']
        ==
        ~['path' 'name']
      ==
      %:  fn-tool
        'sandbox_write'
        'Create or overwrite a web/data file inside /apps/ai-apps/<app-slug>/. Automatically creates missing parent folders inside /apps/ai-apps. Allowed extensions: html, css, js, mjs, json, svg, md, txt, csv, xml, yaml.'
        :~  ['path' 'string' 'Directory path inside /apps/ai-apps/<app-slug> (e.g. "/apps/ai-apps/pomodoro").']
            ['name' 'string' 'Filename (lowercase, e.g. "index.html", "style.css", "app.js", "manifest.json").']
            ['content' 'string' 'Full text content to write (max 256 KB).']
        ==
        ~['path' 'name' 'content']
      ==
      %:  fn-tool
        'sandbox_edit'
        'Edit an existing file inside /apps/ai-apps/<app-slug>/ via exact string replacement. Fails if old_string is not found or matches multiple locations unless replace_all is true.'
        :~  ['path' 'string' 'Directory path inside /apps/ai-apps/<app-slug>.']
            ['name' 'string' 'Filename to edit.']
            ['old_string' 'string' 'Exact text to find and replace.']
            ['new_string' 'string' 'Replacement text.']
            ['replace_all' 'boolean' 'Replace all occurrences (default: false).']
        ==
        ~['path' 'name' 'old_string' 'new_string']
      ==
      %:  fn-tool
        'sandbox_create_folder'
        'Create a plain folder strictly inside /apps/ai-apps (e.g. a new app folder under /apps/ai-apps or an assets subfolder inside an app).'
        :~  ['path' 'string' 'Parent directory inside /apps/ai-apps (e.g. "/apps/ai-apps").']
            ['name' 'string' 'Folder name (lowercase slug/segment).']
        ==
        ~['path' 'name']
      ==
      %:  fn-tool
        'sandbox_delete_file'
        'Delete a file inside /apps/ai-apps/<app-slug>/.'
        :~  ['path' 'string' 'Directory path inside /apps/ai-apps/<app-slug>.']
            ['name' 'string' 'Filename to delete.']
        ==
        ~['path' 'name']
      ==
      %:  fn-tool
        'sandbox_delete_folder'
        'Delete a folder and its contents strictly beneath /apps/ai-apps (cannot delete /apps/ai-apps root).'
        ~[['path' 'string' 'Folder path strictly beneath /apps/ai-apps (e.g. "/apps/ai-apps/old-app").']]
        ~['path']
      ==
      %:  fn-tool
        'sandbox_move'
        'Move or rename a folder or file strictly within /apps/ai-apps.'
        :~  ['from' 'string' 'Source path strictly beneath /apps/ai-apps.']
            ['to' 'string' 'Destination path strictly beneath /apps/ai-apps.']
        ==
        ~['from' 'to']
      ==
      %:  fn-tool
        'sandbox_copy'
        'Copy a file strictly within /apps/ai-apps.'
        :~  ['src_path' 'string' 'Source directory inside /apps/ai-apps.']
            ['src_name' 'string' 'Source filename.']
            ['dst_path' 'string' 'Destination directory inside /apps/ai-apps/<app-slug>.']
            ['dst_name' 'string' 'Destination filename (optional; defaults to src_name).']
        ==
        ~['src_path' 'src_name' 'dst_path']
      ==
  ==
--
