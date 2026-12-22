/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
/<  sio    /lib/sandbox-io.hoon
::  sandbox-create-folder: create a plain folder strictly inside /apps/ai-apps.
::  Never mounts a nexus or sets a weir.
::
!:
^-  tool:tools
|%
++  name  'sandbox_create_folder'
++  description  'Create a plain folder strictly inside /apps/ai-apps (e.g. a new app folder or assets subfolder). Never mounts a nexus.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['path' [%string 'Parent directory path inside /apps/ai-apps (e.g. "/apps/ai-apps")']]
      ['name' [%string 'Folder name (lowercase slug/segment)']]
  ==
++  required  ~['path' 'name']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  par-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /path so:dejs:format)
  =/  nam-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /name so:dejs:format)
  ?~  par-raw  (pure:m [%error 'Missing required argument: path'])
  ?~  nam-raw  (pure:m [%error 'Missing required argument: name'])
  =/  par=(each path @t)  (validate-dir-path:sfs u.par-raw)
  ?:  ?=(%| -.par)  (pure:m [%error p.par])
  ::  top-level folders inside /apps/ai-apps must be valid app slugs
  =/  full-raw=@t  (rap 3 (spat p.par) '/' u.nam-raw ~)
  =/  sub=(each path @t)  (validate-sub-path:sfs full-raw)
  ?:  ?=(%| -.sub)  (pure:m [%error p.sub])
  ?:  =(sandbox-root:sfs p.par)
    =/  sl=(each @ta @t)  (validate-slug:sfs u.nam-raw)
    ?:  ?=(%| -.sl)  (pure:m [%error p.sl])
    ;<  qok=(each ~ @t)  bind:m  (check-app-quota:sio p.sl 0 0 0)
    ?:  ?=(%| -.qok)  (pure:m [%error p.qok])
    ;<  ens=(each ~ @t)  bind:m  (ensure-sandbox-dir:sio p.sub)
    ?:  ?=(%| -.ens)  (pure:m [%error p.ens])
    (pure:m [%text (crip "Created folder {(spud p.sub)}")])
  =/  slug=(unit @ta)  (app-slug-of-path:sfs p.sub)
  ?~  slug  (pure:m [%error 'Access denied: invalid app slug.'])
  ;<  qok=(each ~ @t)  bind:m  (check-app-quota:sio u.slug 0 0 0)
  ?:  ?=(%| -.qok)  (pure:m [%error p.qok])
  ;<  ens=(each ~ @t)  bind:m  (ensure-sandbox-dir:sio p.sub)
  ?:  ?=(%| -.ens)  (pure:m [%error p.ens])
  (pure:m [%text (crip "Created folder {(spud p.sub)}")])
--
