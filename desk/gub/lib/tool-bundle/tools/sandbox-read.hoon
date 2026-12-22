/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
::  sandbox-read: read a text file strictly inside /apps/ai-apps
::
!:
^-  tool:tools
|%
++  name  'sandbox_read'
++  description  'Read a file strictly inside /apps/ai-apps/<app-slug>/. Rejects all paths outside /apps/ai-apps and any wallet, key, seed-phrase, or secret path.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['path' [%string 'Directory path inside /apps/ai-apps (e.g. "/apps/ai-apps/pomodoro")']]
      ['name' [%string 'Filename to read (e.g. "index.html")']]
  ==
++  required  ~['path' 'name']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  dir-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /path so:dejs:format)
  =/  nam-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /name so:dejs:format)
  ?~  dir-raw  (pure:m [%error 'Missing required argument: path'])
  ?~  nam-raw  (pure:m [%error 'Missing required argument: name'])
  =/  ok=(each [pax=path name=@ta] @t)  (validate-file-rail:sfs u.dir-raw u.nam-raw |)
  ?:  ?=(%| -.ok)
    (pure:m [%error p.ok])
  ;<  got=(unit view:nexus)  bind:m
    (peek-soft:io [%& %& pax.p.ok name.p.ok] ~)
  ?.  ?=([~ %file *] got)
    (pure:m [%error (crip "File not found: {(spud pax.p.ok)}/{(trip name.p.ok)}")])
  ;<  res=tool-result:tools  bind:m  (render-grub-content:tools u.got)
  ?:  ?=(%text -.res)
    (pure:m [%text (scrub-secrets:sfs text.res)])
  (pure:m res)
--
