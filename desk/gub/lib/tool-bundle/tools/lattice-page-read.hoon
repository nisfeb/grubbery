/<  tools  /lib/tools.hoon
/<  lm     /lib/lattice-mcp.hoon
!:
^-  tool:tools
|%
++  name  'lattice_page_read'
++  description
  ^~  %-  crip
  ;:  weld
    "Read a Lattice wiki document/page by path (e.g. \"notes/roadmap\"). "
    "Returns its decoded body, content type (md, text, hoon, etc.), and revision number."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['path' [%string 'Document path in Lattice (e.g. "notes/roadmap" or "/journal/today")']]
  ==
++  required  ~['path']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  raw=(unit @t)  (arg:lm args.st /path)
  ?~  raw  (pure:m [%error 'Missing required argument: path'])
  =/  rel=(unit path)  (parse-key:lm u.raw)
  ?~  rel  (pure:m [%error (cat 3 'Invalid page path: ' u.raw)])
  ;<  hd=(unit [rev=@ud src=@t])  bind:m  (read-page-head:lm u.rel)
  ?~  hd
    (pure:m [%error (cat 3 'Lattice document not found or unreadable: ' (spat u.rel))])
  =/  un=(unit [builder=@tas body=@t])  (unwrap-page:lm src.u.hd)
  =/  kind=@t  ?~(un 'hoon' `@t`builder.u.un)
  =/  body=@t  ?~(un src.u.hd body.u.un)
  =/  out=json
    %-  pairs:enjs:format
    :~  ['path' s+(spat u.rel)]
        ['rev' (numb:enjs:format rev.u.hd)]
        ['type' s+kind]
        ['content' s+body]
        ['bytes' (numb:enjs:format (met 3 body))]
    ==
  (pure:m [%text (en:json:html out)])
--
