::  armillary-mcp: shared helpers for Armillary MCP tools.
::
::  Reads Armillary's local state files softly and strictly omits all
::  secrets (inference keys, provider API keys, lease keys, host-billing
::  tokens, wallet seeds).
::
|%
++  base
  `path`/apps/shell/desks/'armillary.desk'/desk/data/'armillary.armillary_app'
::
++  gj
  |=  [j=json k=@t]
  ^-  json
  ?.  ?=([%o *] j)  ~
  (fall (~(get by p.j) k) ~)
::
++  gs
  |=  [j=json k=@t]
  ^-  @t
  =/  v=json  (gj j k)
  ?.(?=([%s *] v) '' p.v)
::
++  gb
  |=  [j=json k=@t]
  ^-  ?
  =/  v=json  (gj j k)
  ?.(?=([%b *] v) %.n p.v)
::
++  ga
  |=  [j=json k=@t]
  ^-  (list json)
  =/  v=json  (gj j k)
  ?.(?=([%a *] v) ~ p.v)
::
++  gn
  |=  [j=json k=@t]
  ^-  (unit @ud)
  =/  v=json  (gj j k)
  ?.(?=([%n *] v) ~ (rush p.v dem))
::
++  parse-sd
  |=  j=json
  ^-  (unit @sd)
  ?.  ?=([%n *] j)  ~
  =/  t=tape  (trip p.j)
  ?~  t  ~
  =/  neg=?  =('-' i.t)
  =/  rest=tape  ?:(neg t.t t)
  ?~  rest  ~
  =/  dot=(unit @ud)  (find "." `tape`rest)
  =/  whole=tape  ?~(dot `tape`rest (scag u.dot `tape`rest))
  ?~  whole  ~
  =/  num=(unit @ud)  (rush (crip whole) dem)
  ?~  num  ~
  ?:  =(0 u.num)  `--0
  `?:(neg (new:si | u.num) (sun:si u.num))
::
++  pad2
  |=  n=@ud
  ^-  tape
  ?:((lth n 10) ['0' (a-co:co n)] (a-co:co n))
::
++  format-usd
  |=  [bal=@sd free=?]
  ^-  @t
  ?:  free  'Free (self-hosted)'
  ?:  =(--0 bal)  '$0.00'
  =/  neg=?  !(syn:si bal)
  =/  mag=@ud  (abs:si bal)
  ?:  (lth mag 10.000)
    (crip ?:(neg "-<$0.01" "<$0.01"))
  =/  cents=@ud  (div (add mag 5.000) 10.000)
  =/  dollars=@ud  (div cents 100)
  =/  rem=@ud  (mod cents 100)
  =/  body=tape  (weld "$" (weld (a-co:co dollars) (weld "." (pad2 rem))))
  (crip ?:(neg ['-' body] body))
::
++  en-sd
  |=  n=@sd
  ^-  json
  =/  mag=tape  (a-co:co (abs:si n))
  [%n (crip ?:((syn:si n) mag ['-' mag]))]
::
++  peek-json
  |=  [dir=path fname=@ta]
  =/  m  (fiber:fiber:nexus ,(unit json))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m
    (peek-soft:io [%& %& dir fname] ~)
  ?.  ?=([~ %file *] vw)  (pure:m ~)
  ?:  (is-boom:tarball sang.u.vw)  (pure:m ~)
  (pure:m (mole |.(!<(json (need-vase:tarball sang.u.vw)))))
::  +read-state: read Armillary public/safe state (never returns secret keys)
::
++  read-state
  =/  m
    %-  fiber:fiber:nexus
    %-  unit
    $:  vendor=@t
        mode=@t
        configured=?
        funded=?
        free=?
        closed=?
        low-balance=?
        balance=@sd
        balance-text=@t
        model=@t
        plans=(list json)
        suggested=json
        search-offered=?
    ==
  ^-  form:m
  ;<  has=?  bind:m  (peek-exists:io [%& %| base])
  ?.  has  (pure:m ~)
  ;<  inf=(unit json)     bind:m  (peek-json base %'app-inference.json')
  ;<  view=(unit json)    bind:m  (peek-json base %'view.json')
  ;<  vend=(unit json)    bind:m  (peek-json base %'vendor.json')
  ;<  our=@p              bind:m  get-our:io
  =/  our-txt=@ta  (scot %p our)
  =/  inf-j=json   (fall inf ~)
  =/  view-j=json  (fall view ~)
  =/  vend-j=json  (fall vend ~)
  =/  vendor=@t
    =/  a=@t  (gs vend-j 'ship')
    ?:(!=('' a) a (gs view-j 'vendor'))
  ;<  acct=(unit json)  bind:m
    ?.  =(our-txt vendor)  (pure:(fiber:fiber:nexus ,(unit json)) ~)
    (peek-json (weld base /accounts/[our-txt]) %'account.json')
  ;<  settings=(unit json)  bind:m
    ?.  =(our-txt vendor)  (pure:(fiber:fiber:nexus ,(unit json)) ~)
    (peek-json base %'settings.json')
  =/  free=?
    ?~  settings  (gb inf-j 'free')
    =/  v=json  (gj u.settings 'own_free')
    ?:(?=([%b *] v) p.v (gb inf-j 'free'))
  =/  closed=?  |((gb view-j 'closed') ?~(acct %.n (gb u.acct 'closed')))
  =/  acct-bal=(unit @sd)  ?~(acct ~ (parse-sd (gj u.acct 'balance')))
  =/  view-bal=(unit @sd)  (parse-sd (gj view-j 'balance'))
  =/  has-bal=?  |(?=(^ acct-bal) ?=(^ view-bal))
  =/  bal=@sd  ?^(acct-bal u.acct-bal (fall view-bal --0))
  =/  mode=@t
    =/  m0=@t  (gs inf-j 'mode')
    ?:(=('' m0) 'none' m0)
  =/  sug-raw=json  (gj inf-j 'suggested')
  =/  str-map
    |=  j=json
    ^-  json
    ?.  ?=([%o *] j)  [%o ~]
    :-  %o
    %-  ~(gas by *(map @t json))
    %+  murn  ~(tap by p.j)
    |=  [k=@t v=json]
    ?.(?=([%s *] v) ~ `[k v])
  =/  sug=json
    %-  pairs:enjs:format
    :~  ['models' (str-map (gj sug-raw 'models'))]
        ['tiers' (str-map (gj sug-raw 'tiers'))]
    ==
  =/  mods=json  (gj sug 'models')
  =/  model=@t
    =/  a=@t  (gs mods 'assistant')
    ?:(!=('' a) a (gs mods 'default'))
  =/  configured=?
    &(|(=('proxy' mode) =('lease' mode)) !=('' (gs inf-j 'base_url')) !=('' (gs inf-j 'key')))
  =/  funded=?
    &(!closed |(free &(has-bal (syn:si bal) !=(--0 bal))))
  =/  low-bal=?
    ?:  |(free !configured)  %.n
    ?.  (syn:si bal)  %.y
    (lth (abs:si bal) 1.000.000)
  =/  plans=(list json)
    %+  murn  (ga view-j 'plans')
    |=  p=json
    ^-  (unit json)
    ?.  ?=([%o *] p)  ~
    :-  ~
    %-  pairs:enjs:format
    :~  ['id' s+(gs p 'id')]
        ['name' s+(gs p 'name')]
        ['kind' s+(gs p 'kind')]
        ['price_micro' (gj p 'price')]
    ==
  =/  btxt=@t  ?:(|(free has-bal) (format-usd bal free) '')
  %-  pure:m
  `[vendor mode configured funded free closed low-bal bal btxt model plans sug (gb view-j 'search_offered')]
--
