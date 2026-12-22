/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
/<  sio    /lib/sandbox-io.hoon
::  sandbox-edit: edit an existing text file strictly inside /apps/ai-apps
::  via exact string replacement while preserving its safe MIME type.
::
!:
^-  tool:tools
|%
++  name  'sandbox_edit'
++  description  'Edit an existing file strictly inside /apps/ai-apps/<app-slug>/ via exact string replacement.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['path' [%string 'Directory path inside /apps/ai-apps/<app-slug>']]
      ['name' [%string 'Filename to edit']]
      ['old_string' [%string 'Exact text to find and replace']]
      ['new_string' [%string 'Replacement text']]
      ['replace_all' [%boolean 'Replace all occurrences (default: false)']]
  ==
++  required  ~['path' 'name' 'old_string' 'new_string']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  dir-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /path so:dejs:format)
  =/  nam-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /name so:dejs:format)
  =/  old-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /'old_string' so:dejs:format)
  =/  new-raw=(unit @t)  (~(deg jo:json-utils [%o args.st]) /'new_string' so:dejs:format)
  ?~  dir-raw  (pure:m [%error 'Missing required argument: path'])
  ?~  nam-raw  (pure:m [%error 'Missing required argument: name'])
  ?~  old-raw  (pure:m [%error 'Missing required argument: old_string'])
  ?~  new-raw  (pure:m [%error 'Missing required argument: new_string'])
  =/  ok=(each [pax=path name=@ta] @t)  (validate-file-rail:sfs u.dir-raw u.nam-raw &)
  ?:  ?=(%| -.ok)  (pure:m [%error p.ok])
  =/  ct=(unit @t)  (allowed-write-mime:sfs name.p.ok)
  ?~  ct  (pure:m [%error 'Access denied: unsupported file extension.'])
  =/  replace-all=?
    =/  ra=(unit json)  (~(get jo:json-utils [%o args.st]) /'replace_all')
    ?=([~ %b %.y] ra)
  =/  road=road:tarball  [%& %& pax.p.ok name.p.ok]
  ;<  got=(unit view:nexus)  bind:m  (peek-soft:io road ~)
  ?.  ?=([~ %file *] got)
    (pure:m [%error (crip "File not found: {(spud pax.p.ok)}/{(trip name.p.ok)}")])
  ?:  (is-boom:tarball sang.u.got)
    (pure:m [%error 'Cannot edit a broken/boom file'])
  ;<  cur-mime=mime  bind:m  (sage-to-mime:io (need-sage:tarball sang.u.got))
  ?:  (gth p.q.cur-mime max-file-bytes:sfs)
    (pure:m [%error 'Existing file exceeds maximum sandbox editable size (256 KB).'])
  =/  res=(each tape @tas)
    (tape-replace:tools (trip q.q.cur-mime) (trip u.old-raw) (trip u.new-raw) replace-all)
  ?.  ?=(%& -.res)
    ?+  p.res  (pure:m [%error 'Edit failed'])
      %not-found     (pure:m [%error 'old_string not found in file'])
      %not-unique    (pure:m [%error 'old_string matches multiple locations. Provide more context or set replace_all: true.'])
      %empty-search  (pure:m [%error 'old_string cannot be empty'])
    ==
  =/  updated=@t  (crip p.res)
  =/  sz=(each ~ @t)  (validate-content-size:sfs updated)
  ?:  ?=(%| -.sz)  (pure:m [%error p.sz])
  =/  slug=(unit @ta)  (app-slug-of-path:sfs pax.p.ok)
  ?~  slug  (pure:m [%error 'Access denied: file must reside inside /apps/ai-apps/<slug>/.'])
  ;<  qok=(each ~ @t)  bind:m
    (check-app-quota:sio u.slug 0 (met 3 updated) p.q.cur-mime)
  ?:  ?=(%| -.qok)  (pure:m [%error p.qok])
  =/  new-mime=mime  [(ct-to-mite:sfs u.ct) (as-octs:mimes:html updated)]
  ;<  err=(unit tang)  bind:m  (over-as-soft:io road [[/ %mime] new-mime] [/ %mime])
  ?^  err  (pure:m [%error (crip "Failed to save edit to {(spud pax.p.ok)}/{(trip name.p.ok)}")])
  (pure:m [%text (crip "Edited {(spud pax.p.ok)}/{(trip name.p.ok)}")])
--
