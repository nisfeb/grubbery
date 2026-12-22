/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
/<  sio    /lib/sandbox-io.hoon
::  sandbox-write: create or overwrite a safe web/data file strictly inside
::  /apps/ai-apps/<app-slug>/. Auto-creates missing parent folders inside
::  /apps/ai-apps and enforces extension allowlist + 256 KB size cap.
::
!:
^-  tool:tools
|%
++  name  'sandbox_write'
++  description  'Create or overwrite a web/data file strictly inside /apps/ai-apps/<app-slug>/. Auto-creates missing parent folders inside /apps/ai-apps. Allowed extensions: html, css, js, mjs, json, svg, md, txt, csv, xml, yaml.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['path' [%string 'Directory path inside /apps/ai-apps/<app-slug> (e.g. "/apps/ai-apps/pomodoro")']]
      ['name' [%string 'Filename (e.g. "index.html", "style.css", "app.js", "manifest.json")']]
      ['content' [%string 'UTF-8 text content to write (max 256 KB)']]
  ==
++  required  ~['path' 'name' 'content']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  dir-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /path so:dejs:format)
  =/  nam-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /name so:dejs:format)
  =/  cnt-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /content so:dejs:format)
  ?~  dir-raw  (pure:m [%error 'Missing required argument: path'])
  ?~  nam-raw  (pure:m [%error 'Missing required argument: name'])
  ?~  cnt-raw  (pure:m [%error 'Missing required argument: content'])
  =/  sz=(each ~ @t)  (validate-content-size:sfs u.cnt-raw)
  ?:  ?=(%| -.sz)  (pure:m [%error p.sz])
  =/  ok=(each [pax=path name=@ta] @t)  (validate-file-rail:sfs u.dir-raw u.nam-raw &)
  ?:  ?=(%| -.ok)  (pure:m [%error p.ok])
  =/  ct=(unit @t)  (allowed-write-mime:sfs name.p.ok)
  ?~  ct
    (pure:m [%error 'Access denied: unsupported file extension.'])
  =/  slug=(unit @ta)  (app-slug-of-path:sfs pax.p.ok)
  ?~  slug  (pure:m [%error 'Access denied: file must reside inside /apps/ai-apps/<slug>/.'])
  =/  road=road:tarball  [%& %& pax.p.ok name.p.ok]
  ;<  cur=[exists=? bytes=@ud]  bind:m  (existing-file-bytes:sio road)
  ;<  qok=(each ~ @t)  bind:m
    (check-app-quota:sio u.slug ?:(exists.cur 0 1) (met 3 u.cnt-raw) bytes.cur)
  ?:  ?=(%| -.qok)  (pure:m [%error p.qok])
  ;<  ens=(each ~ @t)  bind:m  (ensure-sandbox-dir:sio pax.p.ok)
  ?:  ?=(%| -.ens)  (pure:m [%error p.ens])
  =/  src-mime=mime  [(ct-to-mite:sfs u.ct) (as-octs:mimes:html u.cnt-raw)]
  ?:  exists.cur
    ;<  err=(unit tang)  bind:m  (over-as-soft:io road [[/ %mime] src-mime] [/ %mime])
    ?^  err  (pure:m [%error (crip "Failed to update {(spud pax.p.ok)}/{(trip name.p.ok)}")])
    (pure:m [%text (crip "Wrote {(spud pax.p.ok)}/{(trip name.p.ok)} [{(trip u.ct)}]")])
  ;<  err=(unit tang)  bind:m  (make-soft:io road |+[[[/ %mime] src-mime] ~])
  ?^  err  (pure:m [%error (crip "Failed to create {(spud pax.p.ok)}/{(trip name.p.ok)}")])
  (pure:m [%text (crip "Created {(spud pax.p.ok)}/{(trip name.p.ok)} [{(trip u.ct)}]")])
--
