/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
/<  sio    /lib/sandbox-io.hoon
::  sandbox-copy: copy a file strictly within /apps/ai-apps.
::
!:
^-  tool:tools
|%
++  name  'sandbox_copy'
++  description  'Copy a file strictly within /apps/ai-apps.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['src_path' [%string 'Source directory inside /apps/ai-apps']]
      ['src_name' [%string 'Source filename']]
      ['dst_path' [%string 'Destination directory inside /apps/ai-apps/<app-slug>']]
      ['dst_name' [%string 'Destination filename (optional; defaults to src_name)']]
  ==
++  required  ~['src_path' 'src_name' 'dst_path']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  sp=(unit @t)  (~(deg jo:json-utils [%o args.st]) /'src_path' so:dejs:format)
  =/  sn=(unit @t)  (~(deg jo:json-utils [%o args.st]) /'src_name' so:dejs:format)
  =/  dp=(unit @t)  (~(deg jo:json-utils [%o args.st]) /'dst_path' so:dejs:format)
  =/  dn=(unit @t)  (~(deg jo:json-utils [%o args.st]) /'dst_name' so:dejs:format)
  ?~  sp  (pure:m [%error 'Missing required argument: src_path'])
  ?~  sn  (pure:m [%error 'Missing required argument: src_name'])
  ?~  dp  (pure:m [%error 'Missing required argument: dst_path'])
  =/  dst-file=@t  (fall dn u.sn)
  =/  ok1=(each [pax=path name=@ta] @t)  (validate-file-rail:sfs u.sp u.sn |)
  ?:  ?=(%| -.ok1)  (pure:m [%error p.ok1])
  =/  ok2=(each [pax=path name=@ta] @t)  (validate-file-rail:sfs u.dp dst-file &)
  ?:  ?=(%| -.ok2)  (pure:m [%error p.ok2])
  =/  ct=(unit @t)  (allowed-write-mime:sfs name.p.ok2)
  ?~  ct  (pure:m [%error 'Access denied: unsupported destination file extension.'])
  ;<  fv=(unit view:nexus)  bind:m  (peek-soft:io [%& %& pax.p.ok1 name.p.ok1] ~)
  ?.  ?=([~ %file *] fv)
    (pure:m [%error (crip "Source not found: {(spud pax.p.ok1)}/{(trip name.p.ok1)}")])
  ?:  (is-boom:tarball sang.u.fv)
    (pure:m [%error 'Cannot copy a broken/boom file'])
  ;<  cur-mime=mime  bind:m  (sage-to-mime:io (need-sage:tarball sang.u.fv))
  =/  sz=(each ~ @t)  (validate-content-size:sfs q.q.cur-mime)
  ?:  ?=(%| -.sz)  (pure:m [%error p.sz])
  =/  dst-slug=(unit @ta)  (app-slug-of-path:sfs pax.p.ok2)
  ?~  dst-slug  (pure:m [%error 'Access denied: destination must reside inside /apps/ai-apps/<slug>/.'])
  =/  dst-road=road:tarball  [%& %& pax.p.ok2 name.p.ok2]
  ;<  cur=[exists=? bytes=@ud]  bind:m  (existing-file-bytes:sio dst-road)
  ;<  qok=(each ~ @t)  bind:m
    (check-app-quota:sio u.dst-slug ?:(exists.cur 0 1) p.q.cur-mime bytes.cur)
  ?:  ?=(%| -.qok)  (pure:m [%error p.qok])
  ;<  ens=(each ~ @t)  bind:m  (ensure-sandbox-dir:sio pax.p.ok2)
  ?:  ?=(%| -.ens)  (pure:m [%error p.ens])
  =/  new-mime=mime  [(ct-to-mite:sfs u.ct) q.cur-mime]
  ?:  exists.cur
    ;<  err=(unit tang)  bind:m  (over-as-soft:io dst-road [[/ %mime] new-mime] [/ %mime])
    ?^  err  (pure:m [%error 'Failed to overwrite destination file'])
    (pure:m [%text (crip "Copied {(spud pax.p.ok1)}/{(trip name.p.ok1)} -> {(spud pax.p.ok2)}/{(trip name.p.ok2)}")])
  ;<  err=(unit tang)  bind:m  (make-soft:io dst-road |+[[[/ %mime] new-mime] ~])
  ?^  err  (pure:m [%error 'Failed to create destination file'])
  (pure:m [%text (crip "Copied {(spud pax.p.ok1)}/{(trip name.p.ok1)} -> {(spud pax.p.ok2)}/{(trip name.p.ok2)}")])
--
