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
  =/  src-slug=(unit @ta)  (app-slug-of-path:sfs p.ok1)
  =/  dst-slug=(unit @ta)  (app-slug-of-path:sfs p.ok2)
  ;<  dir-v=(unit view:nexus)  bind:m  (peek-soft:io [%& %| p.ok1] ~)
  ?:  ?=([~ %ball *] dir-v)
    ?:  &(=(p.ok1 (scag (lent p.ok1) p.ok2)) (gth (lent p.ok2) (lent p.ok1)))
      (pure:m [%error 'Cannot move a folder into itself'])
    ::  reject exec-extension folder names even when called directly via /grubbery/tools
    ?:  (is-disallowed-exec-ext:sfs (rear p.ok2))
      (pure:m [%error 'Access denied: executable or Hoon/sig names are not permitted inside /apps/ai-apps.'])
    =/  st=[files=@ud bytes=@ud max-rel-depth=@ud]  (ball-stats:sio ball.u.dir-v)
    =/  dst-depth=@ud  (add (sub (lent p.ok2) 2) max-rel-depth.st)
    ?:  (gth dst-depth max-depth:sfs)
      (pure:m [%error 'Access denied: moved folder contents exceed maximum sandbox depth.'])
    ::  enforce quota when moving across app slugs (or creating a new app slug)
    ?~  dst-slug  (pure:m [%error 'Access denied: invalid destination app slug.'])
    ;<  qok=(each ~ @t)  bind:m
      ?:  =(src-slug dst-slug)  (pure:(fiber:fiber:nexus ,(each ~ @t)) [%& ~])
      (check-app-quota:sio u.dst-slug files.st bytes.st 0)
    ?:  ?=(%| -.qok)  (pure:m [%error p.qok])
    ;<  dst-dir-v=(unit view:nexus)  bind:m  (peek-soft:io [%& %| p.ok2] ~)
    ?:  ?=([~ %ball *] dst-dir-v)
      (pure:m [%error (crip "Destination folder already exists: {(spud p.ok2)}")])
    =/  dst-parent=path  (snip p.ok2)
    ;<  ens=(each ~ @t)  bind:m  (ensure-sandbox-dir:sio dst-parent)
    ?:  ?=(%| -.ens)  (pure:m [%error p.ens])
    ;<  mk-err=(unit tang)  bind:m
      (make-soft:io [%& %| p.ok2] &+(ball-to-bole:tarball ball.u.dir-v))
    ?^  mk-err  (pure:m [%error (crip "Failed to copy folder to {(spud p.ok2)}")])
    ;<  cull-err=(unit tang)  bind:m  (cull-soft:io [%& %| p.ok1])
    ?^  cull-err
      (pure:m [%error (crip "Copied folder to {(spud p.ok2)} but failed to remove source {(spud p.ok1)}")])
    (pure:m [%text (crip "Moved folder {(spud p.ok1)} -> {(spud p.ok2)}")])
  ::  Otherwise treat as a file rail (parent + filename)
  =/  src-dir=path   (snip p.ok1)
  =/  src-name=@ta   (rear p.ok1)
  =/  dst-dir=path   (snip p.ok2)
  =/  dst-name=@ta   (rear p.ok2)
  =/  dst-ok=(each [pax=path name=@ta] @t)
    (validate-file-rail:sfs (spat dst-dir) dst-name &)
  ?:  ?=(%| -.dst-ok)  (pure:m [%error p.dst-ok])
  =/  ct=(unit @t)  (allowed-write-mime:sfs name.p.dst-ok)
  ?~  ct  (pure:m [%error 'Access denied: unsupported destination file extension.'])
  ;<  fv=(unit view:nexus)  bind:m  (peek-soft:io [%& %& src-dir src-name] ~)
  ?.  ?=([~ %file *] fv)
    (pure:m [%error (crip "Source not found: {(spud p.ok1)}")])
  ?:  (is-boom:tarball sang.u.fv)
    (pure:m [%error 'Cannot move a broken/boom file'])
  =/  dst-road=road:tarball  [%& %& pax.p.dst-ok name.p.dst-ok]
  ;<  dst-exists=?  bind:m  (peek-exists:io dst-road)
  ?:  dst-exists
    (pure:m [%error (crip "Destination file already exists: {(spud p.ok2)}")])
  ;<  cur-mime=mime  bind:m  (sage-to-mime:io (need-sage:tarball sang.u.fv))
  =/  sz=(each ~ @t)  (validate-content-size:sfs q.q.cur-mime)
  ?:  ?=(%| -.sz)  (pure:m [%error p.sz])
  ?~  dst-slug  (pure:m [%error 'Access denied: invalid destination app slug.'])
  ;<  qok=(each ~ @t)  bind:m
    ?:  =(src-slug dst-slug)  (pure:(fiber:fiber:nexus ,(each ~ @t)) [%& ~])
    (check-app-quota:sio u.dst-slug 1 p.q.cur-mime 0)
  ?:  ?=(%| -.qok)  (pure:m [%error p.qok])
  ;<  ens=(each ~ @t)  bind:m  (ensure-sandbox-dir:sio pax.p.dst-ok)
  ?:  ?=(%| -.ens)  (pure:m [%error p.ens])
  =/  new-mime=mime  [(ct-to-mite:sfs u.ct) q.cur-mime]
  ;<  mk-err=(unit tang)  bind:m  (make-soft:io dst-road |+[[[/ %mime] new-mime] ~])
  ?^  mk-err  (pure:m [%error (crip "Failed to write destination file {(spud p.ok2)}")])
  ;<  cull-err=(unit tang)  bind:m  (cull-soft:io [%& %& src-dir src-name])
  ?^  cull-err
    (pure:m [%error (crip "Copied file to {(spud p.ok2)} but failed to remove source {(spud p.ok1)}")])
  (pure:m [%text (crip "Moved file {(spud p.ok1)} -> {(spud p.ok2)}")])
--
