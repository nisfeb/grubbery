::  lib/shell/tiles: launcher tile classification helpers.
::
::    Separates primary user apps from foundational infrastructure and
::    system utilities ("Utilities") so normal users only see primary
::    apps on the main dashboard.
::
|%
::  +utility-desks: foundational infrastructure and system-utility
::  desk/app slugs that belong in Utilities rather than Apps
::
++  utility-desks
  ^-  (set @ta)
  %-  sy
  :~  %trunk
      %gevolut
      %nebula
      %nebulot
      %nebulote
      %gabulote
      %gabulot
      %webterm
      %terminal
      %gw-btc
      %groundwire
      %node
      %bitcoin
      %docket
      %garden
      %docs
      %silo
      %forge
      %github
      %tools
      %explorer
      %mcp
  ==
::  +bare-slug: extract the bare app or desk slug from a tile name
::
::    Strips any leading '<desk>/' path prefix and any trailing '.ext'
::    suffix (such as '.json' or '.nexus').
::
++  bare-slug
  |=  name=@ta
  ^-  @ta
  =/  raw=tape  (trip name)
  =/  last=tape
    =/  slash=(unit @ud)  (find "/" (flop raw))
    ?~  slash  raw
    (slag (sub (lent raw) u.slash) raw)
  =/  dot=(unit @ud)  (find "." last)
  ?~  dot  `@ta`(crip last)
  `@ta`(crip (scag u.dot last))
::  +normalize-kind: map a tile's name and declared kind to a launcher
::  section ('app' or 'utility')
::
::    Infrastructure kinds ('utility', 'infra', 'infrastructure',
::    'system') and known foundational desks in +utility-desks go to
::    'utility' (Utilities). Undeclared or 'other' tiles default to
::    'app' so primary apps that predate the kind field stay on the
::    main dashboard.
::
++  normalize-kind
  |=  [name=@ta raw=@t]
  ^-  @t
  ?:  ?=(?(%'utility' %'boiler-room' %'infra' %'infrastructure' %'system') raw)
    'utility'
  ?:  (~(has in utility-desks) (bare-slug name))
    'utility'
  ?:  |(=('' raw) =('other' raw))
    'app'
  raw
::  +tile-vis: user visibility overrides for launcher tiles.
::    hide: explicitly hidden by user
::    show: explicitly unhidden by user (overrides default-hidden on suspended apps)
::
+$  tile-vis  [hide=(set @t) show=(set @t)]
::
++  json-str-set
  |=  items=(list json)
  ^-  (set @t)
  %-  silt
  (murn items |=(j=json ?:(?=([%s *] j) `p.j ~)))
::  +parse-tile-vis: read legacy array ["a","b"] or {"hide":[...],"show":[...]}
::
++  parse-tile-vis
  |=  hv=(unit json)
  ^-  tile-vis
  ?~  hv  [~ ~]
  ?:  ?=([%a *] u.hv)
    [(json-str-set p.u.hv) ~]
  ?.  ?=([%o *] u.hv)  [~ ~]
  =/  h=(unit json)  (~(get by p.u.hv) 'hide')
  =/  s=(unit json)  (~(get by p.u.hv) 'show')
  :-  ?:(?=([~ %a *] h) (json-str-set p.u.h) ~)
  ?:(?=([~ %a *] s) (json-str-set p.u.s) ~)
::  +encode-tile-vis: serialize overrides (legacy array when show is empty)
::
++  encode-tile-vis
  |=  vis=tile-vis
  ^-  json
  ?:  =(~ show.vis)
    [%a (turn ~(tap in hide.vis) |=(n=@t s+n))]
  %-  pairs:enjs:format
  :~  hide+[%a (turn ~(tap in hide.vis) |=(n=@t s+n))]
      show+[%a (turn ~(tap in show.vis) |=(n=@t s+n))]
  ==
::  +set-tile-vis: apply a user Hide/Unhide toggle
::
++  set-tile-vis
  |=  [vis=tile-vis name=@t hide=?]
  ^-  tile-vis
  ?:  hide
    [(~(put in hide.vis) name) (~(del in show.vis) name)]
  [(~(del in hide.vis) name) (~(put in show.vis) name)]
::  +is-tile-hidden: effective tile visibility
::    explicit hide > explicit show > default-hidden when suspended
::
++  is-tile-hidden
  |=  [vis=tile-vis name=@t suspended=?]
  ^-  ?
  ?:  (~(has in hide.vis) name)  %.y
  ?:  (~(has in show.vis) name)  %.n
  suspended
::  +suspended-from-pikes: extract non-%live desks from /gx/hood/kiln/pikes/noun
::
++  suspended-from-pikes
  |=  raw=*
  ^-  (set desk)
  =/  got=(each (map desk [(unit [ship desk]) @uv zest:clay (set weft)]) tang)
    (mule |.(;;((map desk [(unit [ship desk]) @uv zest:clay (set weft)]) raw)))
  ?:  ?=(%| -.got)  ~
  %-  silt
  %+  murn  ~(tap by p.got)
  |=  [dk=desk * * z=zest:clay *]
  ?:(=(%live z) ~ `dk)
--
