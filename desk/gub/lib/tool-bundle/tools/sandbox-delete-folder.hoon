/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
::  sandbox-delete-folder: delete a folder strictly beneath /apps/ai-apps
::  (refuses to delete /apps/ai-apps root itself).
::
!:
^-  tool:tools
|%
++  name  'sandbox_delete_folder'
++  description  'Delete a folder and its contents strictly beneath /apps/ai-apps (cannot delete /apps/ai-apps root).'
++  parameters
  ^-  (map @t parameter-def:tools)
  (malt ~[['path' [%string 'Folder path strictly beneath /apps/ai-apps (e.g. "/apps/ai-apps/old-app")']]])
++  required  ~['path']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  dir-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /path so:dejs:format)
  ?~  dir-raw  (pure:m [%error 'Missing required argument: path'])
  =/  ok=(each path @t)  (validate-sub-path:sfs u.dir-raw)
  ?:  ?=(%| -.ok)  (pure:m [%error p.ok])
  ;<  got=(unit view:nexus)  bind:m  (peek-soft:io [%& %| p.ok] ~)
  ?.  ?=([~ %ball *] got)
    (pure:m [%error (crip "Folder not found: {(spud p.ok)}")])
  ;<  err=(unit tang)  bind:m  (cull-soft:io [%& %| p.ok])
  ?^  err  (pure:m [%error (crip "Failed to delete folder {(spud p.ok)}")])
  (pure:m [%text (crip "Deleted folder {(spud p.ok)}")])
--
