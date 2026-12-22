::  lib/shell/mcp: the MCP JSON-RPC endpoint, a service of the shell.
::
::  The shell mounts a tools nexus at /tools (the tool registry and
::  execution engine, nex/tools.hoon) and serves the MCP protocol over
::  it at /grubbery/tools: tools/list, tools/call, and the page that
::  shows any tools nexus by path. Discovery and execution are the
::  child's; this is the HTTP shell.
::
::  Two MCP endpoints share the one handler. POST /grubbery/tools lists
::  three tools, list_tools and call_tool among them, and the client
::  finds the rest through those. POST /grubbery/tools/all lists every
::  tool of every tools nexus the shell can see, for a client that does
::  its own progressive discovery. Both run any tool by name.
::
::  Our own tools go by their own names, echo. Another tools nexus's go
::  by a short name for the nexus and theirs, nostr/post (+nexus-names).
::  Tool names never hold a /, so the last / splits the two.
::
::  TODO: tell clients when the tool set changes. Keep each tools
::  nexus's /code/lib/tools and send notifications/tools/list_changed
::  on news. That needs a channel to the client, which we lack: a GET
::  for the event stream gets 405, and %mcp-proxy, the client we serve
::  in production, reaches us through Iris, which hands over a response
::  only once it is whole. Once Iris streams, serve the GET stream here
::  and have %mcp-proxy refresh on the notice instead of once a day.
::
::    <shell>/tools/                the tools nexus: /code (registry), /runs/{id}
::    <shell>/ui/tools/*            the page, at /grubbery/tools
::    <shell>/ui/requests/{id}      one request, served by +serve-request
::
::  Our own tools are reached by roads relative to the request grub,
::  wherever the shell lives. Another nexus's are reached by its
::  absolute path, under whatever weirs stand between us.
::
/<  mcp-rpc    /lib/mcp-rpc.hoon
/<  tools      /lib/tools.hoon
/<  mcp-await  /lib/shell/mcp-await.hoon
/<  sfs        /lib/shell/sandbox-fs.hoon
|%
::  +tools-bole: the /tools mount. The live tools/code subtree is read
::  from the shell's ball and the bundle merged onto it, bundle winning
::  name conflicts, so a reseed updates bundle tools without deleting
::  ones added at runtime. /runs is left as it is.
::
++  tools-bole
  |=  [=ball:tarball bundle=(axal (map @ta mime))]
  ^-  bole:tarball
  =/  existing=bole:tarball
    =/  sub=(unit ball:tarball)  (~(dap ba:tarball ball) /tools/code)
    ?~  sub  *bole:tarball
    =/  code-bole=bole:tarball  (ball-to-bole:tarball u.sub)
    [`[`[/ %tools] ~ %.n ~] (malt ~[[%code code-bole]])]
  (merge-boles:tools existing (seed-tools:tools bundle))
::  +tile: the launcher tile for the tools page
::
++  tile
  ^-  json
  %-  pairs:enjs:format
  :~  title+s+'Tools'
      info+s+'tool registry & runs'
      color+s+'#272b36'
      image+s+'/grubbery/tools/icon.svg'
      href+s+'/grubbery/tools'
      kind+s+'utility'
      own+b+&
  ==
::  +send-json: 200 a json body on an eyre connection
::
++  send-json
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  %-  send-simple:http-res:io
  :-  eyre-id
  :-  [200 ~[['content-type' 'application/json']]]
  `(as-octs:mimes:html (en:json:html jon))
::  +tool-json: one tool as its tools/list entry
::
++  tool-json
  |=  [nm=@t t=tool:tools]
  ^-  json
  =/  props=(list [@t json])
    %+  turn  ~(tap by parameters:t)
    |=  [k=@t pd=parameter-def:tools]
    :-  k
    %-  pairs:enjs:format
    :~  ['type' s+`@t`type.pd]
        ['description' s+description.pd]
    ==
  %-  pairs:enjs:format
  :~  ['name' s+nm]
      ['description' s+description:t]
      :-  'inputSchema'
      %-  pairs:enjs:format
      :~  ['type' s+'object']
          ['properties' [%o (~(gas by *(map @t json)) props)]]
          ['required' a+(turn required:t |=(r=@t s+r))]
      ==
  ==
::  +gather-tools-tree: the tools of ONE tools nexus, named by its
::  absolute path, as a location tree. The page is a viewer for any
::  tools nexus: /grubbery/tools/<path> shows the one at <path>; no
::  registry, no scanning, the URL is the address. Our own /tools is
::  read by delegation (only the child reads its own /code); any
::  other by peeking <path>/code/lib/tools directly.
::
++  gather-tools-tree
  |=  [=rail:tarball at=path own=?]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  found=(map @t tool:tools)  bind:m
    ?:  own  (get-dynamic-tools rail)
    (scan-namespace (welp at /code/lib/tools))
  =/  tree=json  (tools-nest found)
  ?>  ?=(%o -.tree)
  (pure:m [%o (~(put by p.tree) 'path' s+(spat at))])
::  +tools-nest: a derived-name-keyed tool map as a location tree —
::  {dirs: [{name, dirs, tools}], tools: [...]}. Names round-trip
::  through the bijection, so the tree is recomputed from the keys.
::
++  tools-nest
  |=  found=(map @t tool:tools)
  ^-  json
  =/  entries=(list [sub=path tj=json])
    %+  turn
      %+  sort  ~(tap by found)
      |=([[a=@t *] [b=@t *]] (aor a b))
    |=  [nm=@t t=tool:tools]
    [sub:(name-to-place:tools nm) (tool-json nm t)]
  |^  (nest entries)
  ++  nest
    |=  ens=(list [sub=path tj=json])
    ^-  json
    =/  here=(list json)
      (murn ens |=([sub=path tj=json] ?~(sub `tj ~)))
    =/  kids=(list @ta)
      =|  seen=(set @ta)
      =/  e  ens
      |-  ^-  (list @ta)
      ?~  e  (sort ~(tap in seen) aor)
      ?~  sub.i.e  $(e t.e)
      $(e t.e, seen (~(put in seen) i.sub.i.e))
    =/  dirs=(list json)
      %+  turn  kids
      |=  kid=@ta
      =/  inner=json
        %-  nest
        %+  murn  ens
        |=  [sub=path tj=json]
        ?~  sub  ~
        ?.  =(kid i.sub)  ~
        `[t.sub tj]
      ?>  ?=(%o -.inner)
      [%o (~(put by p.inner) 'name' s+kid)]
    (pairs:enjs:format ~[['dirs' a+dirs] ['tools' a+here]])
  --
++  quay-get
  |=  [=quay:eyre key=@t]
  ^-  (unit @t)
  ?~  quay  ~
  ?:  =(key p.i.quay)  `q.i.quay
  $(quay t.quay)
::  +find-tool-src: raw source of a tool by its advertised name.
::  Underscores to hyphens, then <path>/code/lib/tools/<sub>/<name>.hoon.
::
++  find-tool-src
  |=  [at=path tool-name=@t]
  =/  m  (fiber:fiber:nexus ,(unit [path @t]))
  ^-  form:m
  =/  [sub=path arm=@ta]  (name-to-place:tools tool-name)
  =/  fname=@ta  (crip "{(trip arm)}.hoon")
  =/  in-dir=path  (weld (welp at /code/lib/tools) sub)
  ;<  fv=view:nexus  bind:m
    (peek:io [%& %& in-dir fname] `[/ %mime])
  ?.  ?&(?=([%file *] fv) !(is-boom:tarball sang.fv))
    (pure:m ~)
  =/  got  (mule |.(!<(mime (need-vase:tarball sang.fv))))
  ?:  ?=(%| -.got)  (pure:m ~)
  (pure:m `[(snoc in-dir fname) `@t`q.q.p.got])
::  +gather-runs: every run grub in a tools nexus — runs in flight.
::  Skips booms and undecodable states rather than failing the page.
::
++  gather-runs
  |=  at=path
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  runs=(list json)  bind:m  (gather-runs-in (welp at /runs))
  (pure:m a+runs)
::
++  gather-runs-in
  |=  dir=path
  =/  m  (fiber:fiber:nexus ,(list json))
  ^-  form:m
  ;<  =view:nexus  bind:m  (peek:io [%& %| dir] ~)
  ?.  ?=([%ball *] view)  (pure:m ~)
  ?~  fil.ball.view  (pure:m ~)
  =/  ids=(list @ta)
    (sort ~(tap in ~(key by contents.u.fil.ball.view)) aor)
  =|  acc=(list json)
  |-
  ?~  ids  (pure:m (flop acc))
  =/  tid=@ta  i.ids
  ?:  =('weir.json' tid)  $(ids t.ids)
  ;<  fv=view:nexus  bind:m
    (peek:io [%& %& dir tid] ~)
  ?.  ?=([%file *] fv)  $(ids t.ids)
  ?:  (is-boom:tarball sang.fv)  $(ids t.ids)
  =/  got  (mule |.(!<(tool-state:tools (need-vase:tarball sang.fv))))
  ?:  ?=(%| -.got)  $(ids t.ids)
  =/  st  p.got
  =/  run=json
    %-  pairs:enjs:format
    :~  ['id' s+tid]
        ['tool' s+tool.st]
        ['step' s+step.st]
        ['args' o+args.st]
        ['result' (fall update.st ~)]
    ==
  $(ids t.ids, acc [run acc])
::  Strip .hoon suffix from grub name
::
++  strip-hoon
  |=  name=@ta
  ^-  @ta
  =/  t=tape  (trip name)
  =/  len=@ud  (lent t)
  ?.  (gth len 5)  name
  ?.  =(".hoon" (slag (sub len 5) t))  name
  (crip (scag (sub len 5) t))
::  +get-dynamic-tools: the live tool list, obtained by DELEGATING to
::  the tools child. Only the child can read its own /code (a
::  relative, self-locating read from its own rail); the shell cannot
::  reach in. So it pokes the child %list, the child scans its /code
::  and pokes the schema array straight back; it is reshaped into the
::  tool map downstream expects.
::
++  get-dynamic-tools
  |=  =rail:tarball
  =/  m  (fiber:fiber:nexus ,(map @t tool:tools))
  ^-  form:m
  ;<  entries=(list json)  bind:m  (request-tool-list rail)
  %-  pure:m
  %-  ~(gas by *(map @t tool:tools))
  %+  murn  entries
  |=  j=json
  ^-  (unit [@t tool:tools])
  =/  t=(unit tool:tools)  (entry-to-tool j)
  ?~(t ~ `[name:u.t u.t])
::  +request-tool-list: poke the child %list; it computes the list and
::  pokes the schema array straight back. Pure request/response — the
::  request grub that asks handles the answer.
::
++  request-tool-list
  |=  =rail:tarball
  =/  m  (fiber:fiber:nexus ,(list json))
  ^-  form:m
  =/  call-road=road:tarball  (nex-road:io rail [%& /tools %'main.sig'])
  ;<  ~  bind:m
    (poke:io call-road [[/ %json] (pairs:enjs:format ~[['cmd' s+'list']])])
  ;<  =sage:tarball  bind:m  take-poke:io
  =/  j=json  !<(json q.sage)
  (pure:m ?:(?=([%a *] j) p.j ~))
::  +entry-to-tool: one neutral schema entry -> tool:tools (handler is
::  a stub — these values only feed discovery, never execution).
::
++  entry-to-tool
  |=  j=json
  ^-  (unit tool:tools)
  ?.  ?=([%o *] j)  ~
  =/  nm=@t    (get-str 'name' j)
  =/  desc=@t  (get-str 'description' j)
  =/  ps=(map @t parameter-def:tools)
    (parse-params (~(get by p.j) 'parameters'))
  =/  rq=(list @t)  (parse-reqd (~(get by p.j) 'required'))
  ?:  =('' nm)  ~
  :-  ~
  ^-  tool:tools
  |%
  ++  name         nm
  ++  description  desc
  ++  parameters   ps
  ++  required     rq
  ++  handler      *tool-handler:tools
  --
++  get-str
  |=  [k=@t j=json]
  ^-  @t
  ?.  ?=([%o *] j)  ''
  =/  v=(unit json)  (~(get by p.j) k)
  ?~  v  ''
  ?.(?=([%s *] u.v) '' p.u.v)
++  parse-reqd
  |=  u=(unit json)
  ^-  (list @t)
  ?~  u  ~
  ?.  ?=([%a *] u.u)  ~
  %+  murn  p.u.u
  |=(e=json ?.(?=([%s *] e) ~ `p.e))
++  str-to-ptype
  |=  t=@t
  ^-  parameter-type:tools
  ?+  t  %string
    %number   %number
    %boolean  %boolean
    %array    %array
    %object   %object
  ==
++  parse-params
  |=  u=(unit json)
  ^-  (map @t parameter-def:tools)
  ?~  u  ~
  ?.  ?=([%o *] u.u)  ~
  %-  ~(run by p.u.u)
  |=  pj=json
  ^-  parameter-def:tools
  [(str-to-ptype (get-str 'type' pj)) (get-str 'description' pj)]
::  +code-tree-soft: single %code dart for an entire directory subtree;
::  returns ~ on veto or non-directory answer (never crashes or hangs).
::
++  code-tree-soft
  |=  =road:tarball
  =/  m  (fiber:fiber:nexus ,(unit (axal (map @ta built:nexus))))
  ^-  form:m
  ;<  =wire  bind:m  (nonce:io /code-tree)
  ;<  ~  bind:m  (send-dart:io %node wire road %code ~)
  |=  =input:fiber:nexus
  :+  ~  q.state.input
  ?+  in.input  [%skip ~]
      ~  [%wait ~]
      [~ %veto *]
    ?.  ?=([%node *] dart.u.in.input)  [%skip ~]
    ?.  =(wire wire.dart.u.in.input)  [%skip ~]
    [%done ~]
      [~ %code * *]
    ?.  =(wire wire.u.in.input)  [%skip ~]
    ?.  ?=(%& -.res.u.in.input)  [%done ~]
    [%done `p.res.u.in.input]
  ==
::  +scan-namespace: every compiled tool under a /code/lib/tools dir
::  named by absolute path (another nexus's tools, read in one %code
::  dart). A dir a weir hides from us holds no tools.
::
++  scan-namespace
  |=  root=path
  =/  m  (fiber:fiber:nexus ,(map @t tool:tools))
  ^-  form:m
  ;<  tree=(unit (axal (map @ta built:nexus)))  bind:m
    (code-tree-soft [%& %| root])
  ?~  tree  (pure:m ~)
  %-  pure:m
  %+  roll  ~(tap of u.tree)
  |=  [[sub=path node=(map @ta built:nexus)] acc=(map @t tool:tools)]
  %+  roll  ~(tap by node)
  |=  [[file=@ta res=built:nexus] inner=_acc]
  ?.  ?=(%vase -.res)  inner
  =/  got=(each tool:tools tang)
    (mule |.(!<(tool:tools vase.res)))
  ?.  ?=(%& -.got)  inner
  (~(put by inner) (derive-name:tools sub file) p.got)
::  +peek-shallow-soft: shallow peek of one directory (no recursion, veto -> ~)
::
++  peek-shallow-soft
  |=  =road:tarball
  =/  m  (fiber:fiber:nexus ,(unit view:nexus))
  ^-  form:m
  ;<  w=wire  bind:m  (nonce:io /peek-sh)
  ;<  ~  bind:m  (send-dart:io %node w road %peek ~ ~ %.n)
  |=  =input:fiber:nexus
  :+  ~  q.state.input
  ?+  in.input  [%skip ~]
      ~  [%wait ~]
      [~ %veto *]
    ?.  ?=([%node *] dart.u.in.input)  [%skip ~]
    ?.  =(w wire.dart.u.in.input)  [%skip ~]
    [%done ~]
      [~ %peek * *]
    ?.(=(w wire.u.in.input) [%skip ~] [%done `view.u.in.input])
  ==
::  +skip-scan-dir: large data/code directories that never hold child tools nexuses
::
++  skip-scan-dir
  |=  seg=@ta
  ^-  ?
  ?|  =('code' seg)      =('runs' seg)     =('repos' seg)
      =('data' seg)      =('cache' seg)    =('desks' seg)
      =('ui' seg)        =('tiles' seg)    =('sync' seg)
      =('permit' seg)    =('ai-apps' seg)  =('requests' seg)
      =('blobs' seg)     =('files' seg)    =('mail' seg)
      =('messages' seg)  =('events' seg)   =('pages' seg)
      =('memories' seg)
  ==
::  +find-desk-tools-nexuses: shallow-walk desk-installed app nexuses at
::  /apps/shell/desks/<desk>/desk/data/<nexus> (plus /desk/tools) so
::  desk-installed apps' [/ %tools] nexuses are discovered without ever
::  deep-peeking large data directories.
::
++  find-desk-tools-nexuses
  |=  own=path
  =/  m  (fiber:fiber:nexus ,(list path))
  ^-  form:m
  ;<  dv=(unit view:nexus)  bind:m  (peek-shallow-soft [%& %| /apps/shell/desks])
  ?.  ?=([~ %ball *] dv)  (pure:m ~)
  =/  desks=(list @ta)  (sort ~(tap in ~(key by dir.ball.u.dv)) aor)
  =|  found=(list path)
  |-  ^-  form:m
  ?~  desks  (pure:m (flop found))
  =/  d=@ta  i.desks
  ::  Check direct /desk/tools if a desk exposes tools at root
  =/  dtools=path  /apps/shell/desks/[d]/desk/tools
  ;<  dtv=(unit view:nexus)  bind:m  (peek-shallow-soft [%& %| dtools])
  =?  found
      ?&  ?=([~ %ball *] dtv)
          ?=(^ fil.ball.u.dtv)
          =(`[/ %tools] neck.u.fil.ball.u.dtv)
          !=(dtools own)
      ==
    [dtools found]
  ::  Shallow-list /apps/shell/desks/<desk>/desk/data/<nexus>
  ;<  sv=(unit view:nexus)  bind:m
    (peek-shallow-soft [%& %| /apps/shell/desks/[d]/desk/data])
  ?.  ?=([~ %ball *] sv)  $(desks t.desks)
  =/  subs=(list @ta)  (sort ~(tap in ~(key by dir.ball.u.sv)) aor)
  |-  ^-  form:m
  ?~  subs  ^$(desks t.desks)
  =/  root=path  /apps/shell/desks/[d]/desk/data/[i.subs]
  ;<  rv=(unit view:nexus)  bind:m  (peek-shallow-soft [%& %| root])
  ?:  ?&  ?=([~ %ball *] rv)
          ?=(^ fil.ball.u.rv)
          =(`[/ %tools] neck.u.fil.ball.u.rv)
          !=(root own)
      ==
    $(subs t.subs, found [root found])
  =/  tpath=path  (snoc root %tools)
  ;<  tv=(unit view:nexus)  bind:m  (peek-shallow-soft [%& %| tpath])
  =?  found
      ?&  ?=([~ %ball *] tv)
          ?=(^ fil.ball.u.tv)
          =(`[/ %tools] neck.u.fil.ball.u.tv)
          !=(tpath own)
      ==
    [tpath found]
  $(subs t.subs)
::  +find-tools-nexuses: the path of every tools nexus we can see under /apps
::  (excluding .own), combining a depth-3 shallow walk of /apps with a
::  shallow walk of desk-installed apps under /apps/shell/desks/*/desk/data/*.
::
++  find-tools-nexuses
  |=  own=path
  =/  m  (fiber:fiber:nexus ,(list path))
  ^-  form:m
  =/  queue=(list [at=path depth=@ud])  ~[[/apps 0]]
  =|  found=(list path)
  |-  ^-  form:m
  ?~  queue
    ;<  desk-found=(list path)  bind:m  (find-desk-tools-nexuses own)
    =/  seen=(set path)  (silt found)
    =/  merged=(list path)
      %+  weld  (flop found)
      (skip desk-found |=(p=path (~(has in seen) p)))
    (pure:m merged)
  =/  [at=path depth=@ud]  i.queue
  ;<  got=(unit view:nexus)  bind:m  (peek-shallow-soft [%& %| at])
  ?.  ?=([~ %ball *] got)  $(queue t.queue)
  =/  bal=ball:tarball  ball.u.got
  ?:  ?&(?=(^ fil.bal) =(`[/ %tools] neck.u.fil.bal))
    ?:  =(at own)  $(queue t.queue)
    $(queue t.queue, found [at found])
  ?:  (gte depth 3)  $(queue t.queue)
  =/  kids=(list @ta)
    %+  skip  (sort ~(tap in ~(key by dir.bal)) aor)
    skip-scan-dir
  =/  next=(list [path @ud])
    (turn kids |=(k=@ta [(snoc at k) +(depth)]))
  $(queue (weld next t.queue))
::  +gather-all-tools: what /grubbery/tools/all and Grubbery AI list.
::  Our own tools by their names, and every other visible [/ %tools]
::  nexus's as <nexus>/<name> (each runs under its own nexus's weir).
::
++  gather-all-tools
  |=  [=rail:tarball own=path]
  =/  m  (fiber:fiber:nexus ,(map @t tool:tools))
  ^-  form:m
  ;<  acc=(map @t tool:tools)  bind:m  (get-dynamic-tools rail)
  ;<  others=(list path)  bind:m  (find-tools-nexuses own)
  =/  names=(list [@t path])  ~(tap by (nexus-names others))
  |-
  ?~  names  (pure:m acc)
  =/  [short=@t at=path]  i.names
  ;<  found=(map @t tool:tools)  bind:m
    (scan-namespace (welp at /code/lib/tools))
  =/  named=(list [@t tool:tools])
    %+  turn  ~(tap by found)
    |=([nm=@t t=tool:tools] [(rap 3 ~[short '/' nm]) t])
  $(names t.names, acc (~(gas by acc) named))
::  +nexus-names: a short name for each tools nexus, unique among them.
::  A nexus is named for the dir it serves, its path less a last /tools,
::  each segment cut at its first dot (wallet.wallet_app is wallet), by
::  the fewest trailing segments no other dir shares at the same length.
::
++  nexus-names
  |=  ats=(list path)
  ^-  (map @t path)
  =/  hosts=(list [at=path host=path rev=path])
    %+  turn  ats
    |=  at=path
    =/  rev=path  (flop at)
    =/  host=path  (flop ?:(?=([%tools ^] rev) t.rev rev))
    [at host (turn (flop host) undot)]
  %-  ~(gas by *(map @t path))
  %+  turn  hosts
  |=  [at=path host=path rev=path]
  =/  k=@ud  1
  |-  ^-  [@t path]
  =/  mine=path  (scag k rev)
  =/  alone=?
    %+  levy  hosts
    |=([a=path * r=path] |(=(a at) !=(mine (scag k r))))
  ?:  alone  [(rap 3 (join '/' `(list @t)`(flop mine))) at]
  ?:  (lth k (lent rev))  $(k +(k))
  [(rap 3 (join '/' `(list @t)`host)) at]
::  +undot: a dir name up to its first dot, or whole if it starts with one
::
++  undot
  |=  seg=@ta
  ^-  @ta
  =/  i=(unit @ud)  (find "." (trip seg))
  ?:  |(?=(~ i) =(0 u.i))  seg
  (end [3 u.i] seg)
::  +split-name: a tool name as the nexus name and the tool's own name,
::  split at the last /. Tool names hold no /, so one with none is ours.
::
++  split-name
  |=  nm=@t
  ^-  [nexus=(unit @t) tool=@t]
  =/  txt=tape  (trip nm)
  =/  cut=(list @ud)  (fand "/" txt)
  ?~  cut  [~ nm]
  =/  i=@ud  (rear cut)
  [`(crip (scag i txt)) (crip (slag +(i) txt))]
::  +keep-or-veto: +keep:io that says whether it took. A weir that
::  refuses the subscription is %.n, not a crash.
::
++  keep-or-veto
  |=  [=wire =road:tarball]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ~  bind:m  (send-dart:io %node wire road %keep ~)
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
  ::
      [~ %veto *]
    ?.  ?=([%node *] dart.u.in)  [%skip ~]
    ?.  =(wire wire.dart.u.in)  [%skip ~]
    [%done %.n]
  ::
      [~ %news * *]
    ?.  =(wire wire.u.in)  [%skip ~]
    [%done %.y]
  ==
::  +ball-code-files: every file in a ball, with its subpath
::
++  ball-code-files
  |=  [sub=path bal=ball:tarball]
  ^-  (list [path @ta])
  =/  here=(list [path @ta])
    ?~  fil.bal  ~
    (turn ~(tap by contents.u.fil.bal) |=([n=@ta *] [sub n]))
  %+  roll  ~(tap by dir.bal)
  |=  [[nam=@ta kid=ball:tarball] acc=_here]
  (weld acc (ball-code-files (snoc sub nam) kid))
::  +invoke-tool: execute any MCP tool by name (shell's own or another
::  visible [/ %tools] nexus as <nexus>/<tool>). Every external tool runs
::  strictly inside its own [/ %tools] nexus under its own weir.
::  Returns [%ok text], [%unknown msg], or [%error msg].
::
++  invoke-tool
  |=  [=rail:tarball own=path tid=@ta tool-name=@t arguments=json span=(unit @dr)]
  =/  m  (fiber:fiber:nexus ,$%([%ok text=@t] [%unknown msg=@t] [%error msg=@t]))
  ^-  form:m
  =/  split  (split-name tool-name)
  ;<  at=(unit path)  bind:m
    =/  n  (fiber:fiber:nexus ,(unit path))
    ?~  nexus.split  (pure:n ~)
    ::  Pin shell's own notifications tools nexus strictly (fail closed if missing)
    ?:  &(=('notifications' u.nexus.split) ?=(^ own))
      =/  notif-path=path  (welp (snip `path`own) /notifications/tools)
      ;<  ok=?  bind:n  (peek-exists:io [%& %| notif-path])
      ?:(ok (pure:n `notif-path) (pure:n ~))
    ;<  others=(list path)  bind:n  (find-tools-nexuses own)
    (pure:n (~(get by (nexus-names others)) u.nexus.split))
  ?:  &(?=(^ nexus.split) ?=(~ at))
    (pure:m [%unknown (cat 3 'Unknown tool: ' tool-name)])
  =/  run-road=road:tarball
    ?~  at  (nex-road:io rail [%& /tools/runs tid])
    [%& %& (snoc u.at %runs) tid]
  =/  call-road=road:tarball
    ?~  at  (nex-road:io rail [%& /tools %'main.sig'])
    [%& %& u.at %'main.sig']
  =/  call-body=json
    %-  pairs:enjs:format
    :~  ['cmd' s+'call']
        ['id' s+tid]
        ['name' s+tool.split]
        ['arguments' arguments]
    ==
  ;<  kept=?  bind:m  (keep-or-veto /watch run-road)
  ?.  kept
    (pure:m [%error (cat 3 'Not allowed to reach the tools nexus of ' tool-name)])
  ;<  exists=?  bind:m  (peek-exists:io run-road)
  ;<  err=(unit tang)  bind:m
    ?:  exists  (pure:(fiber:fiber:nexus ,(unit tang)) ~)
    (poke-soft:io call-road [[/ %json] call-body])
  ?^  err
    ;<  ~  bind:m  (drop:io /watch run-road)
    (pure:m [%error (cat 3 'The tools nexus refused the call to ' tool-name)])
  ;<  mupd=(unit json)  bind:m
    ?~  span
      ;<  u=json  bind:(fiber:fiber:nexus ,(unit json))
        (await-done:mcp-await run-road /watch)
      (pure:(fiber:fiber:nexus ,(unit json)) `u)
    (await-done-timed:mcp-await run-road /watch u.span)
  ;<  ~  bind:m  (drop:io /watch run-road)
  ;<  *  bind:m
    %+  poke-soft:io  call-road
    [[/ %json] (pairs:enjs:format ~[['cmd' s+'cull'] ['id' s+tid]])]
  ?~  mupd
    (pure:m [%error (cat 3 'Tool execution timed out: ' tool-name)])
  =/  upd=json  u.mupd
  =/  result-type=(unit json)  (~(get jo:json-utils upd) /type)
  ?:  ?=([~ %s %'error'] result-type)
    =/  msg=@t
      (fall (mole |.((~(dog jo:json-utils upd) /message so:dejs:format))) 'tool error')
    (pure:m [%error msg])
  ?:  ?=([~ %s %'mime'] result-type)
    =/  mt=@t
      (fall (mole |.((~(dog jo:json-utils upd) /'media_type' so:dejs:format))) 'application/octet-stream')
    (pure:m [%ok (cat 3 'Binary/media tool result: ' mt)])
  =/  txt=@t
    (fall (mole |.((~(dog jo:json-utils upd) /text so:dejs:format))) '')
  (pure:m [%ok txt])
::  +run-sandbox-tool: execute one allowlisted sandbox_* tool through
::  this shell's own /tools nexus under the Option A security boundary.
::  Validates tool name and every path/file argument BEFORE spawning a
::  run grub, enforces a 30s timeout, scrubs secrets from output, and
::  always culls the finished run grub.
::
++  run-sandbox-tool
  |=  [=rail:tarball run-id=@ta tool-name=@t args=(map @t json)]
  =/  m  (fiber:fiber:nexus ,(each [text=@t slug=(unit @ta)] @t))
  ^-  form:m
  =/  checked=(each (unit @ta) @t)  (validate-tool-args:sfs tool-name args)
  ?:  ?=(%| -.checked)
    (pure:m [%| p.checked])
  =/  run-road=road:tarball   (nex-road:io rail [%& /tools/runs run-id])
  =/  call-road=road:tarball  (nex-road:io rail [%& /tools %'main.sig'])
  =/  call-body=json
    %-  pairs:enjs:format
    :~  ['cmd' s+'call']
        ['id' s+run-id]
        ['name' s+tool-name]
        ['arguments' [%o args]]
    ==
  ;<  watch-wir=wire  bind:m  (nonce:io /sfs-watch)
  ;<  kept=?  bind:m  (keep-or-veto watch-wir run-road)
  ?.  kept
    (pure:m [%| 'Could not watch sandbox tool execution'])
  ;<  err=(unit tang)  bind:m
    (poke-soft:io call-road [[/ %json] call-body])
  ?^  err
    ;<  ~  bind:m  (drop:io watch-wir run-road)
    (pure:m [%| (cat 3 'Failed to start sandbox tool ' tool-name)])
  ;<  done=(unit json)  bind:m
    ((with-timeout:io ,json) /sfs-timeout ~s30 (await-done:mcp-await run-road watch-wir))
  ;<  ~  bind:m  (drop:io watch-wir run-road)
  ;<  *  bind:m
    %+  poke-soft:io  call-road
    [[/ %json] (pairs:enjs:format ~[['cmd' s+'cull'] ['id' s+run-id]])]
  ?~  done
    (pure:m [%| (cat 3 'Sandbox tool timed out: ' tool-name)])
  =/  rtype=(unit json)  (~(get jo:json-utils u.done) /type)
  ?:  ?=([~ %s %'error'] rtype)
    =/  msg=@t
      (fall (~(deg jo:json-utils u.done) /message so:dejs:format) 'Sandbox tool failed')
    (pure:m [%| (scrub-secrets:sfs msg)])
  =/  txt=@t
    (fall (~(deg jo:json-utils u.done) /text so:dejs:format) '')
  (pure:m [%& (scrub-secrets:sfs txt) p.checked])
::  +serve-request: one HTTP request at /grubbery/tools, from the
::  shell's request grub. GET serves the page and its data routes;
::  POST is JSON-RPC: tools/call runs through the /tools child, the
::  protocol methods are answered inline.
::  POST /grubbery/tools/sandbox (and /grubbery/mcp/sandbox) restricts
::  discovery and execution strictly to the allowlisted sandbox_* tools
::  under /apps/ai-apps (Option A interim security boundary).
::
++  serve-request
  |=  =rail:tarball
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  eyre-id=@ta  name.rail
  ;<  [src=@p req=inbound-request:eyre]  bind:m
    (get-state-as:io ,[src=@p inbound-request:eyre])
  ;<  our=@p  bind:m  get-our:io
  ?.  =(src our)
    (send-simple:http-res:io eyre-id [[403 ~] `(as-octs:mimes:html 'Forbidden')])
  =/  [site=path qargs=quay:eyre]  (parse-url:http-utils url.request.req)
  =/  suffix=path
    %+  skip  (slag (lent `path`/grubbery/tools) site)
    |=(seg=@ta =('' seg))
  ::  our own tools nexus, by absolute path: this request grub sits at
  ::  <shell>/ui/requests/<id>
  ;<  here=rail:tarball  bind:m  get-here-abs:io
  =/  own=path  (welp (scag (sub (lent path.here) 2) path.here) /tools)
  ?:  =('GET' method.request.req)
    ::  MCP Streamable HTTP: a GET that asks for an event stream is a
    ::  client opening the server-initiated channel. There is no such
    ::  channel, and the spec's answer for that is 405 — a client told
    ::  405 stops asking. Answering with the page instead (200,
    ::  text/html) reads to the client as a stream that closed at once,
    ::  so it reconnects, for ever: one ~6.5s request every ~6s per
    ::  connected client, on a ship that runs its events one at a time.
    ::  Browsers ask for text/html and are unaffected; the page's own
    ::  /api/* fetches ask for json.
    =/  accept=tape
      (trip (fall (get-header:http 'accept' header-list.request.req) ''))
    ?:  ?=(^ (find "text/event-stream" accept))
      %+  send-simple:http-res:io  eyre-id
      :-  [405 ~[['allow' 'POST']]]
      `(as-octs:mimes:html 'Method Not Allowed')
    ::  which tools nexus the data routes are about: ?path=<abs>, default
    ::  our own /tools
    =/  at=path
      =/  p=(unit @t)  (quay-get qargs 'path')
      ?~  p  own
      (fall (rush u.p stap) own)
    =/  is-own=?  =(at own)
    ?:  ?=([%api %tools ~] suffix)
      ::  the FULL registry, not the three-tool protocol allowlist
      ::  that tools/list advertises to MCP clients
      ;<  dynamic=(map @t tool:tools)  bind:m  (get-dynamic-tools rail)
      (send-json eyre-id (mcp-tools-list:mcp-rpc dynamic ~))
    ?:  ?=([%api %runs ~] suffix)
      ;<  runs=json  bind:m  (gather-runs at)
      (send-json eyre-id runs)
    ?:  ?=([%api %tools-tree ~] suffix)
      ;<  tree=json  bind:m  (gather-tools-tree rail at is-own)
      ?>  ?=(%o -.tree)
      (send-json eyre-id [%o (~(put by p.tree) 'own' b+is-own)])
    ?:  ?=([%api %src ~] suffix)
      =/  tool-name=(unit @t)  (quay-get qargs 'tool')
      ?~  tool-name
        (send-simple:http-res:io eyre-id [[400 ~] `(as-octs:mimes:html 'tool required')])
      ;<  res=(unit [pax=path txt=@t])  bind:m  (find-tool-src at u.tool-name)
      ?~  res
        (send-simple:http-res:io eyre-id [[404 ~] `(as-octs:mimes:html 'not found')])
      %+  send-json  eyre-id
      (pairs:enjs:format ~[['path' s+(spat pax.u.res)] ['text' s+txt.u.res]])
    ::  a one-segment suffix that names a file of the page is that file;
    ::  any other suffix is a tools-nexus path and gets the page, which
    ::  reads the path back out of its URL
    ;<  fv=view:nexus  bind:m
      ?.  ?=([@ ~] suffix)  (pure:(fiber:fiber:nexus ,view:nexus) [%none ~])
      (peek:io (nex-road:io rail [%& /ui/tools i.suffix]) `[/ %mime])
    ;<  fv=view:nexus  bind:m
      ?:  ?=([%file *] fv)  (pure:(fiber:fiber:nexus ,view:nexus) fv)
      (peek:io (nex-road:io rail [%& /ui/tools %'index.html']) `[/ %mime])
    ?.  ?=([%file *] fv)
      (send-simple:http-res:io eyre-id [[404 ~] `(as-octs:mimes:html 'Not found')])
    =/  =mime  !<(mime (need-vase:tarball sang.fv))
    (send-simple:http-res:io eyre-id (mime-response:http-utils mime))
  ::  Parse JSON body (reject unknown POST suffixes so /sandbox/foo never
  ::  falls through to the unrestricted endpoint)
  ?.  |(?=(~ suffix) ?=([%all ~] suffix) ?=([%sandbox ~] suffix))
    (send-simple:http-res:io eyre-id [[404 ~] `(as-octs:mimes:html 'Not found')])
  =/  bod=(unit octs)  body.request.req
  ?~  bod
    (send-simple:http-res:io eyre-id [[400 ~] `(as-octs:mimes:html 'Missing body')])
  =/  parsed=(unit json)  (de:json:html q.u.bod)
  ?~  parsed
    (send-simple:http-res:io eyre-id [[400 ~] `(as-octs:mimes:html 'Invalid JSON')])
  ::  tools/call: create tool grub, watch for result, respond
  =/  sandbox=?  ?=([%sandbox ~] suffix)
  =/  method=(unit json)  (~(get jo:json-utils u.parsed) /method)
  ::  On /grubbery/tools/sandbox, strictly allow only the documented MCP
  ::  methods so batch arrays or extra methods cannot bypass the allowlist.
  ?:  ?&  sandbox
          ?!  ?|  ?=([~ %s %'initialize'] method)
                  ?=([~ %s %'notifications/initialized'] method)
                  ?=([~ %s %'ping'] method)
                  ?=([~ %s %'tools/list'] method)
                  ?=([~ %s %'tools/call'] method)
              ==
      ==
    =/  id=(unit json)  (~(get jo:json-utils u.parsed) /id)
    %+  send-json  eyre-id
    (rpc-error:mcp-rpc rpc-method-not-found:mcp-rpc 'Method not permitted on sandbox MCP endpoint' id)
  ?:  &(sandbox ?=([~ %s %'ping'] method))
    =/  id=(unit json)  (~(get jo:json-utils u.parsed) /id)
    (send-json eyre-id (rpc-result:mcp-rpc [%o ~] id))
  ?:  ?=([~ %s %'tools/call'] method)
    =/  id=(unit json)  (~(get jo:json-utils u.parsed) /id)
    =/  params=(unit json)  (~(get jo:json-utils u.parsed) /params)
    ?~  params
      (send-simple:http-res:io eyre-id [[400 ~] `(as-octs:mimes:html 'Missing params')])
    =/  tool-name=(unit json)  (~(get jo:json-utils u.params) /name)
    =/  arguments=(unit json)  (~(get jo:json-utils u.params) /arguments)
    ?~  tool-name
      (send-simple:http-res:io eyre-id [[400 ~] `(as-octs:mimes:html 'Missing tool name')])
    ?.  ?=([%s *] u.tool-name)
      (send-simple:http-res:io eyre-id [[400 ~] `(as-octs:mimes:html 'Invalid tool name')])
    ::  Option A sandbox endpoint: enforce strict tool allowlist + path boundary
    ::  before dispatching to /tools (defense-in-depth with each tool handler).
    ?:  sandbox
      =/  arg-map=(map @t json)
        ?:  ?=([~ %o *] arguments)  p.u.arguments
        ~
      =/  checked=(each (unit @ta) @t)
        (validate-tool-args:sfs p.u.tool-name arg-map)
      ?:  ?=(%| -.checked)
        %+  send-json  eyre-id
        (rpc-error:mcp-rpc rpc-invalid-params:mcp-rpc p.checked id)
      ;<  sres=(each [text=@t slug=(unit @ta)] @t)  bind:m
        (run-sandbox-tool rail eyre-id p.u.tool-name arg-map)
      ?:  ?=(%| -.sres)
        ::  MCP execution failures return isError:true tool result so models
        ::  can read the message and recover, while validation failures stay -32602.
        %+  send-json  eyre-id
        %-  rpc-result:mcp-rpc
        :_  id
        %-  pairs:enjs:format
        :~  ['isError' b+&]
            :-  'content'
            [%a ~[(pairs:enjs:format ~[['type' s+'text'] ['text' s+p.sres]])]]
        ==
      (send-json eyre-id (mcp-text-result:mcp-rpc text.p.sres id))
    ;<  out=$%([%ok text=@t] [%unknown msg=@t] [%error msg=@t])  bind:m
      (invoke-tool rail own eyre-id p.u.tool-name (fall arguments [%o ~]) ~)
    =/  rpc-result=json
      ?-  -.out
        %ok       (mcp-text-result:mcp-rpc text.out id)
        %unknown  (rpc-error:mcp-rpc rpc-invalid-params:mcp-rpc msg.out id)
        %error    (rpc-error:mcp-rpc rpc-internal-error:mcp-rpc msg.out id)
      ==
    =/  json-bytes=octs
      (as-octs:mimes:html (en:json:html rpc-result))
    %-  send-simple:http-res:io
    [eyre-id [[200 ~[['content-type' 'application/json']]] `json-bytes]]
  ::  Protocol methods (initialize, tools/list, etc.): handle inline.
  ::  Only tools/list reads the dynamic tools; building them is one code
  ::  fetch per tool, so initialize and its notification skip it.
  ::  A POST to /grubbery/tools/all lists every tool, not the three.
  ::  A POST to /grubbery/tools/sandbox lists ONLY the allowlisted sandbox_*
  ::  filesystem tools scoped to /apps/ai-apps.
  =/  all=?  ?=([%all ~] suffix)
  ;<  dynamic=(map @t tool:tools)  bind:m
    ?.  ?=([~ %s %'tools/list'] method)
      (pure:(fiber:fiber:nexus ,(map @t tool:tools)) ~)
    ?:  sandbox
      =/  sot=json  sandbox-openai-tools:sfs
      =/  items=(list json)  ?:(?=([%a *] sot) p.sot ~)
      =/  smap=(map @t tool:tools)
        %-  ~(gas by *(map @t tool:tools))
        %+  murn  items
        |=  item=json
        ^-  (unit [@t tool:tools])
        ?.  ?=([%o *] item)  ~
        =/  fn=(unit json)  (~(get by p.item) 'function')
        ?.  ?=([~ %o *] fn)  ~
        =/  nm=@t  (get-str 'name' u.fn)
        ?.  (is-sandbox-tool:sfs nm)  ~
        =/  params-obj=(unit json)  (~(get by p.u.fn) 'parameters')
        =/  props=(unit json)
          ?.  ?=([~ %o *] params-obj)  ~
          (~(get by p.u.params-obj) 'properties')
        =/  reqd=(unit json)
          ?.  ?=([~ %o *] params-obj)  ~
          (~(get by p.u.params-obj) 'required')
        =/  desc=@t  (get-str 'description' u.fn)
        =/  t=tool:tools
          |%
          ++  name         nm
          ++  description  desc
          ++  parameters   (parse-params props)
          ++  required     (parse-reqd reqd)
          ++  handler      *tool-handler:tools
          --
        `[nm t]
      (pure:(fiber:fiber:nexus ,(map @t tool:tools)) smap)
    ?:  all  (gather-all-tools rail own)
    (get-dynamic-tools rail)
  ;<  response=(unit json)  bind:m
    (handle-request:mcp-rpc u.parsed dynamic |(all sandbox))
  ?~  response
    (send-simple:http-res:io eyre-id [[202 ~] ~])
  =/  json-bytes=octs  (as-octs:mimes:html (en:json:html u.response))
  %-  send-simple:http-res:io
  [eyre-id [[200 ~[['content-type' 'application/json']]] `json-bytes]]
--
