/<  tools  /lib/tools.hoon
/<  lm     /lib/lattice-mcp.hoon
!:
^-  tool:tools
|%
++  name  'lattice_pages_list'
++  description
  ^~  %-  crip
  ;:  weld
    "List wiki documents/pages stored in Lattice (/page). "
    "Supports optional prefix path filter, substring search on page path, and limit."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['prefix' [%string 'Optional folder prefix (e.g. "notes" or "/projects")']]
      ['query' [%string 'Optional case-insensitive substring filter on page path']]
      ['limit' [%number 'Maximum pages to return (default 50, max 200)']]
  ==
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  pref-raw=@t  (opt:lm args.st /prefix)
  =/  pref=(unit path)
    ?:(=('' pref-raw) ~ (parse-key:lm pref-raw))
  ?:  &(!=('' pref-raw) ?=(~ pref))
    (pure:m [%error (cat 3 'Invalid prefix path: ' pref-raw)])
  =/  query=@t  (opt:lm args.st /query)
  =/  lim=@ud
    =/  n=@ud  (num:lm args.st /limit 50)
    ?:(=(0 n) 50 (min 200 n))
  =/  root=path
    ?~  pref  (weld base:lm /page)
    (weld base:lm (weld /page u.pref))
  ;<  seen=(unit view:nexus)  bind:m  (peek-soft:io [%& %| root] ~)
  ?.  ?=([~ %ball *] seen)
    (pure:m [%error 'Lattice pages could not be read (Lattice not installed, path missing, or permission refused)'])
  =/  all=(list [pax=path bytes=@ud])
    (walk-pages:lm (fall pref ~) ball.u.seen)
  =/  filtered=(list [pax=path bytes=@ud])
    %+  sort
      %+  skim  all
      |=  [p=path *]
      ?:  =('' query)  %.y
      (has-sub:lm query (spat p))
    |=([a=[pax=path *] b=[pax=path *]] (aor (spat pax.a) (spat pax.b)))
  =/  shown=(list json)
    %+  turn  (scag lim filtered)
    |=  [p=path b=@ud]
    (pairs:enjs:format ~[['path' s+(spat p)] ['bytes' (numb:enjs:format b)]])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['total' (numb:enjs:format (lent all))]
        ['matched' (numb:enjs:format (lent filtered))]
        ['pages' a+shown]
    ==
  (pure:m [%text (en:json:html out)])
--
