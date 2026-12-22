::  lib/tool-bundle/sandbox-io: shared fiber helpers for sandboxed AI
::  filesystem MCP tools strictly scoped to /apps/ai-apps.
::
/<  sfs  /lib/sandbox-fs.hoon
|%
::  +ensure-sandbox-dir: ensure /apps/ai-apps and every parent directory
::  along `target` (which MUST already be validated inside /apps/ai-apps)
::  exist as plain folders (never a nexus, no weir override).
::
++  ensure-sandbox-dir
  |=  target=path
  =/  m  (fiber:fiber:nexus ,(each ~ @t))
  ^-  form:m
  ?.  ?=([%apps %'ai-apps' *] target)
    (pure:m [%| 'Access denied: directory must remain strictly inside /apps/ai-apps.'])
  =/  steps=(list path)
    =/  rem=path  t.t.target
    =/  cur=path  sandbox-root:sfs
    =|  acc=(list path)
    |-  ^-  (list path)
    ?~  rem  (flop [cur acc])
    =/  nxt=path  (snoc cur i.rem)
    $(rem t.rem, cur nxt, acc [cur acc])
  |-  ^-  form:m
  ?~  steps  (pure:m [%& ~])
  =/  dir=path  i.steps
  ;<  v=(unit view:nexus)  bind:m  (peek-soft:io [%& %| dir] ~)
  ?:  ?=([~ %ball *] v)
    $(steps t.steps)
  =/  empty-bole=bole:tarball  [`[~ ~ %.n ~] ~]
  ;<  err=(unit tang)  bind:m  (make-soft:io [%& %| dir] &+empty-bole)
  ?^  err
    (pure:m [%| (crip "Failed to create folder {(spud dir)}")])
  $(steps t.steps)
::  +check-app-quota: enforce Option A resource quotas on /apps/ai-apps:
::  at most max-apps (32) apps under /apps/ai-apps, and at most
::  max-bundle-files (64) files and max-bundle-bytes (1 MB) per app.
::
++  check-app-quota
  |=  [slug=@ta add-file=? add-bytes=@ud]
  =/  m  (fiber:fiber:nexus ,(each ~ @t))
  ^-  form:m
  ;<  root-v=(unit view:nexus)  bind:m  (peek-soft:io [%& %| sandbox-root:sfs] ~)
  ?.  ?=([~ %ball *] root-v)
    (pure:m [%& ~])
  =/  app-exists=?  (~(has by dir.ball.u.root-v) slug)
  ?:  &(!app-exists (gte ~(wyt by dir.ball.u.root-v) max-apps:sfs))
    (pure:m [%| 'Sandbox quota exceeded: maximum number of AI apps (32) reached.'])
  ?.  app-exists
    ?:  (gth add-bytes max-bundle-bytes:sfs)
      (pure:m [%| 'Sandbox quota exceeded: app bundle exceeds 1 MB limit.'])
    (pure:m [%& ~])
  =/  sub=(unit ball:tarball)  (~(get by dir.ball.u.root-v) slug)
  ?~  sub  (pure:m [%& ~])
  =/  files=(list [rail:tarball sang:tarball])  ~(tap ba:tarball u.sub)
  =/  cur-count=@ud  (lent files)
  ?:  &(add-file (gte cur-count max-bundle-files:sfs))
    (pure:m [%| 'Sandbox quota exceeded: maximum files per app (64) reached.'])
  =/  cur-bytes=@ud
    %+  roll  files
    |=  [[* s=sang:tarball] acc=@ud]
    ^-  @ud
    ?:  (is-boom:tarball s)  acc
    =/  =sage:tarball  (need-sage:tarball s)
    ?.  =(%mime name.p.sage)  acc
    =/  mm=(unit mime)  (mole |.(!<(mime q.sage)))
    ?~  mm  acc
    (add acc p.q.u.mm)
  ?:  (gth (add cur-bytes add-bytes) max-bundle-bytes:sfs)
    (pure:m [%| 'Sandbox quota exceeded: app total size exceeds 1 MB limit.'])
  (pure:m [%& ~])
--
