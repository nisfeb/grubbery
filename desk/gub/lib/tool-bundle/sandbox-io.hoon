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
--
