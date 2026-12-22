/<  tools  /lib/tools.hoon
/<  lm     /lib/lattice-mcp.hoon
!:
^-  tool:tools
|%
++  name  'lattice_page_create'
++  description
  ^~  %-  crip
  ;:  weld
    "Create a new Lattice wiki document/page at the given path. "
    "Refuses if a document already exists at that path (use lattice_page_edit to modify existing pages). "
    "Defaults to markdown (type=\"md\")."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['path' [%string 'New document path in Lattice (e.g. "notes/meeting-summary")']]
      ['content' [%string 'Document body text (markdown by default)']]
      ['type' [%string 'Optional document type: "md" (default), "text", "html", "gmi", or "hoon"']]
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
  =/  rel=(unit path)  (parse-key:lm u.raw-path)
  ?~  rel  (pure:m [%error (cat 3 'Invalid page path: ' u.raw-path)])
  ;<  exists=(unit [rev=@ud src=@t])  bind:m  (read-page-head:lm u.rel)
  ?^  exists
    (pure:m [%error (cat 3 'Document already exists (use lattice_page_edit): ' (spat u.rel))])
  =/  typ=@t  (opt:lm args.st /type)
  =/  kind=@tas
    ?:  =('' typ)  %md
    ?+  typ  %$
      %'md'    %md
      %'text'  %text
      %'html'  %html
      %'gmi'   %gmi
      %'hoon'  %hoon
    ==
  ?:  =(%$ kind)
    (pure:m [%error (cat 3 'Unsupported document type (use md, text, html, gmi, or hoon): ' typ)])
  =/  src=@t
    ?:  =(%hoon kind)  u.content
    (wrap-page:lm kind u.content)
  ;<  err=(unit tang)  bind:m  (poke-eval:lm [%make-new u.rel src 'ai-assistant'])
  ?^  err
    (pure:m [%error (cat 3 'Lattice refused page creation: ' (render-tang:build u.err))])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['ok' b+%.y]
        ['created' b+%.y]
        ['path' s+(spat u.rel)]
        ['type' s+`@t`kind]
        ['url' s+(cat 3 '/apps/lattice/rune' (spat u.rel))]
    ==
  (pure:m [%text (en:json:html out)])
--
