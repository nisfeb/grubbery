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
::  +ball-stats: compute file count, total bytes, and max relative directory
::  depth of a folder ball (for folder-move quota and depth enforcement).
::
++  ball-stats
  |=  b=ball:tarball
  ^-  [files=@ud bytes=@ud max-rel-depth=@ud]
  =/  entries=(list [rail:tarball sang:tarball])  ~(tap ba:tarball b)
  %+  roll  entries
  |=  [[r=rail:tarball s=sang:tarball] [fc=@ud bc=@ud md=@ud]]
  ^-  [@ud @ud @ud]
  =/  d=@ud  (lent path.r)
  =/  nd=@ud  (max md d)
  ?:  (is-boom:tarball s)  [+(fc) bc nd]
  =/  =sage:tarball  (need-sage:tarball s)
  ?.  =(%mime name.p.sage)  [+(fc) bc nd]
  =/  mm=(unit mime)  (mole |.(!<(mime q.sage)))
  ?~  mm  [+(fc) bc nd]
  [+(fc) (add bc p.q.u.mm) nd]
::  +existing-file-bytes: byte size of an existing file (0 if absent/non-mime)
::
++  existing-file-bytes
  |=  =road:tarball
  =/  m  (fiber:fiber:nexus ,[exists=? bytes=@ud])
  ^-  form:m
  ;<  v=(unit view:nexus)  bind:m  (peek-soft:io road ~)
  ?.  ?=([~ %file *] v)  (pure:m [| 0])
  ?:  (is-boom:tarball sang.u.v)  (pure:m [& 0])
  =/  =sage:tarball  (need-sage:tarball sang.u.v)
  ?.  =(%mime name.p.sage)  (pure:m [& 0])
  =/  mm=(unit mime)  (mole |.(!<(mime q.sage)))
  ?~  mm  (pure:m [& 0])
  (pure:m [& p.q.u.mm])
::  +check-app-quota: enforce Option A resource quotas on /apps/ai-apps:
::  at most max-apps (32) apps under /apps/ai-apps, and at most
::  max-bundle-files (64) files and max-bundle-bytes (1 MB) per app.
::  Subtracts replace-bytes on overwrites so rewrites are never double-counted.
::
++  check-app-quota
  |=  [slug=@ta add-files=@ud add-bytes=@ud replace-bytes=@ud]
  =/  m  (fiber:fiber:nexus ,(each ~ @t))
  ^-  form:m
  ;<  root-v=(unit view:nexus)  bind:m  (peek-soft:io [%& %| sandbox-root:sfs] ~)
  ?.  ?=([~ %ball *] root-v)
    ?:  (gth add-files max-bundle-files:sfs)
      (pure:m [%| 'Sandbox quota exceeded: maximum files per app (64) reached.'])
    ?:  (gth add-bytes max-bundle-bytes:sfs)
      (pure:m [%| 'Sandbox quota exceeded: app bundle exceeds 1 MB limit.'])
    (pure:m [%& ~])
  =/  app-exists=?  (~(has by dir.ball.u.root-v) slug)
  ?:  &(!app-exists (gte ~(wyt by dir.ball.u.root-v) max-apps:sfs))
    (pure:m [%| 'Sandbox quota exceeded: maximum number of AI apps (32) reached.'])
  ?.  app-exists
    ?:  (gth add-files max-bundle-files:sfs)
      (pure:m [%| 'Sandbox quota exceeded: maximum files per app (64) reached.'])
    ?:  (gth add-bytes max-bundle-bytes:sfs)
      (pure:m [%| 'Sandbox quota exceeded: app bundle exceeds 1 MB limit.'])
    (pure:m [%& ~])
  =/  app-ball=(unit ball:tarball)  (~(get by dir.ball.u.root-v) slug)
  ?~  app-ball  (pure:m [%& ~])
  =/  st=[files=@ud bytes=@ud max-rel-depth=@ud]  (ball-stats u.app-ball)
  ?:  (gth (add files.st add-files) max-bundle-files:sfs)
    (pure:m [%| 'Sandbox quota exceeded: maximum files per app (64) reached.'])
  =/  base-bytes=@ud
    ?:((gte bytes.st replace-bytes) (sub bytes.st replace-bytes) 0)
  ?:  (gth (add base-bytes add-bytes) max-bundle-bytes:sfs)
    (pure:m [%| 'Sandbox quota exceeded: app total size exceeds 1 MB limit.'])
  (pure:m [%& ~])
--
