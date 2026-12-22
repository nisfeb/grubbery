/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
/<  sio    /lib/sandbox-io.hoon
::  sandbox-move: move or rename a folder or file strictly within /apps/ai-apps.
::
!:
^-  tool:tools
|%
++  name  'sandbox_move'
++  description  'Move or rename a folder or file strictly within /apps/ai-apps.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['from' [%string 'Source path strictly beneath /apps/ai-apps']]
      ['to' [%string 'Destination path strictly beneath /apps/ai-apps']]
  ==
++  required  ~['from' 'to']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  fr-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /from so:dejs:format)
  =/  to-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /to so:dejs:format)
  ?~  fr-raw  (pure:m [%error 'Missing required argument: from'])
  ?~  to-raw  (pure:m [%error 'Missing required argument: to'])
  =/  ok1=(each path @t)  (validate-sub-path:sfs u.fr-raw)
  ?:  ?=(%| -.ok1)  (pure:m [%error p.ok1])
  =/  ok2=(each path @t)  (validate-sub-path:sfs u.to-raw)
  ?:  ?=(%| -.ok2)  (pure:m [%error p.ok2])
  ?:  =(p.ok1 p.ok2)
    (pure:m [%error 'Source and destination paths are identical'])
  ::  Check whether source is a folder or a file
  ;<  dir-v=(unit view:nexus)  bind:m  (peek-soft:io [%& %| p.ok1] ~)
  ?:  ?=([~ %ball *] dir-v)
    ?:  &(=(p.ok1 (scag (lent p.ok1) p.ok2)) (gth (lent p.ok2) (lent p.ok1)))
      (pure:m [%error 'Cannot move a folder into itself'])
    ::  top-level app rename must have a valid slug
    ?:  ?=([%apps %'ai-apps' @ ~] p.ok2)
      =/  sl=(each @ta @t)  (validate-slug:sfs i.t.t.p.ok2)
      ?:  ?=(%| -.sl)  (pure:m [%error p.sl])
      ;<  ~  bind:m  (move-fold:io [%& %| p.ok1] [%& %| p.ok2])
      (pure:m [%text (crip "Moved folder {(spud p.ok1)} -> {(spud p.ok2)}")])
    =/  dst-parent=path  (snip p.ok2)
    ;<  ens=(each ~ @t)  bind:m  (ensure-sandbox-dir:sio dst-parent)
    ?:  ?=(%| -.ens)  (pure:m [%error p.ens])
    ;<  ~  bind:m  (move-fold:io [%& %| p.ok1] [%& %| p.ok2])
    (pure:m [%text (crip "Moved folder {(spud p.ok1)} -> {(spud p.ok2)}")])
  ::  Otherwise treat as a file rail (parent + filename)
  =/  src-dir=path   (snip p.ok1)
  =/  src-name=@ta   (rear p.ok1)
  =/  dst-dir=path   (snip p.ok2)
  =/  dst-name=@ta   (rear p.ok2)
  =/  dst-ok=(each [pax=path name=@ta] @t)
    (validate-file-rail:sfs (spat dst-dir) dst-name &)
  ?:  ?=(%| -.dst-ok)  (pure:m [%error p.dst-ok])
  ;<  fv=(unit view:nexus)  bind:m  (peek-soft:io [%& %& src-dir src-name] ~)
  ?.  ?=([~ %file *] fv)
    (pure:m [%error (crip "Source not found: {(spud p.ok1)}")])
  ;<  ens=(each ~ @t)  bind:m  (ensure-sandbox-dir:sio pax.p.dst-ok)
  ?:  ?=(%| -.ens)  (pure:m [%error p.ens])
  ;<  ~  bind:m  (move-grub:io [%& %& src-dir src-name] [%& %& pax.p.dst-ok name.p.dst-ok])
  (pure:m [%text (crip "Moved file {(spud p.ok1)} -> {(spud p.ok2)}")])
--
