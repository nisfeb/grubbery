/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
::  sandbox-delete-file: delete a file strictly inside /apps/ai-apps
::
!:
^-  tool:tools
|%
++  name  'sandbox_delete_file'
++  description  'Delete a file strictly inside /apps/ai-apps/<app-slug>/.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['path' [%string 'Directory inside /apps/ai-apps/<app-slug>']]
      ['name' [%string 'Filename to delete']]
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
  ?:  ?=(%| -.ok)  (pure:m [%error p.ok])
  =/  road=road:tarball  [%& %& pax.p.ok name.p.ok]
  ;<  exists=?  bind:m  (peek-exists:io road)
  ?.  exists
    (pure:m [%error (crip "File not found: {(spud pax.p.ok)}/{(trip name.p.ok)}")])
  ;<  err=(unit tang)  bind:m  (cull-soft:io road)
  ?^  err  (pure:m [%error (crip "Failed to delete {(spud pax.p.ok)}/{(trip name.p.ok)}")])
  (pure:m [%text (crip "Deleted {(spud pax.p.ok)}/{(trip name.p.ok)}")])
--
