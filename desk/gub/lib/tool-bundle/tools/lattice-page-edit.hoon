/<  tools  /lib/tools.hoon
/<  lm     /lib/lattice-mcp.hoon
!:
^-  tool:tools
|%
++  name  'lattice_page_edit'
++  description
  ^~  %-  crip
  ;:  weld
    "Edit an existing Lattice wiki document/page. Supports full replacement (mode=\"replace\", default) "
    "or appending text (mode=\"append\"), preserving the page's content type (md, text, etc.). "
    "Pass expected_rev from lattice_page_read to avoid overwriting concurrent edits."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['path' [%string 'Existing document path in Lattice (e.g. "notes/roadmap")']]
      ['content' [%string 'New body text (for replace) or text to append (for append)']]
      ['mode' [%string '"replace" (default) or "append"']]
      ['expected_rev' [%number 'Optional revision number from lattice_page_read for optimistic concurrency check']]
  ==
++  required  ~['path' 'content']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  raw-path=(unit @t)  (arg:lm args.st /path)
  =/  content=(unit @t)   (arg:lm args.st /content)
  ?.  &(?=(^ raw-path) ?=(^ content))
    (pure:m [%error 'Missing required arguments: path and content'])
  ?:  =('' u.content)
    (pure:m [%error 'Document content cannot be empty'])
  ?:  (gth (met 3 u.content) 262.144)
    (pure:m [%error 'Document content exceeds 256 KB limit'])
  =/  rel=(unit path)  (parse-key:lm u.raw-path)
  ?~  rel  (pure:m [%error (cat 3 'Invalid page path: ' u.raw-path)])
  ;<  hd=(unit [rev=@ud src=@t])  bind:m  (read-page-head:lm u.rel)
  ?~  hd
    (pure:m [%error (cat 3 'Document does not exist (use lattice_page_create): ' (spat u.rel))])
  =/  exp=(unit @ud)
    =/  v=(unit json)  (~(get by args.st) 'expected_rev')
    ?~  v  ~
    ?.(?=([%n *] u.v) ~ (rush p.u.v dem))
  ?:  &(?=(^ exp) !=(u.exp rev.u.hd))
    (pure:m [%error (crip "Conflict: {(trip (spat u.rel))} is at rev {<rev.u.hd>}, not {<u.exp>}; read it again before editing")])
  =/  mode=@t  (opt:lm args.st /mode)
  ?.  |(=('' mode) =('replace' mode) =('append' mode))
    (pure:m [%error 'mode must be "replace" or "append"'])
  =/  un=(unit [builder=@tas body=@t])  (unwrap-page:lm src.u.hd)
  ?~  un
    (pure:m [%error 'Cannot plain-text edit executable Hoon page'])
  ::  Allowlist only safe plain-text document builders (never html, binary, or custom builders)
  ?.  ?=(?(%md %text %gmi) builder.u.un)
    (pure:m [%error (cat 3 'Cannot plain-text edit document type: ' `@t`builder.u.un)])
  =/  new-body=@t
    ?.  =('append' mode)  u.content
    (rap 3 body.u.un `@t`10 u.content ~)
  ?:  (gth (met 3 new-body) 262.144)
    (pure:m [%error 'Resulting document exceeds 256 KB limit'])
  =/  new-src=@t  (wrap-page:lm builder.u.un new-body)
  ;<  err=(unit tang)  bind:m
    (poke-eval:lm [%make-by u.rel new-src 'ai-assistant' `rev.u.hd])
  ?^  err
    (pure:m [%error (cat 3 'Lattice refused page edit: ' (render-tang:build u.err))])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['ok' b+%.y]
        ['updated' b+%.y]
        ['path' s+(spat u.rel)]
        ['prev_rev' (numb:enjs:format rev.u.hd)]
        ['type' s+`@t`builder.u.un]
        ['url' s+(cat 3 '/apps/lattice/rune' (spat u.rel))]
    ==
  (pure:m [%text (en:json:html out)])
--
