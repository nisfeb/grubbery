::  calendar-mcp: shared helpers for Calendar MCP tools.
::
::  Reads Calendar's store via Calendar's own mar/calendar JSON grow
::  (zero duplicated Calendar types, zero drift) and mutates events via
::  JSON pokes to calendar.calendar (add-event, edit-event, del-event).
::
/<  iso  /lib/iso-8601.hoon
|%
++  base
  `path`/apps/shell/desks/'calendar.desk'/desk/data/'calendar.calendar_app'
::
++  code-root
  `path`/apps/shell/desks/'calendar.desk'/desk/code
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
++  gn
  |=  [j=json k=@t]
  ^-  (unit @ud)
  =/  v=json  (gj j k)
  ?.(?=([%n *] v) ~ (rush p.v dem))
::
++  ga
  |=  [j=json k=@t]
  ^-  (list json)
  =/  v=json  (gj j k)
  ?.(?=([%a *] v) ~ p.v)
::
++  has-sub
  |=  [needle=@t hay=@t]
  ^-  ?
  ?:  =('' needle)  %.y
  ?~((find (cass (trip needle)) (cass (trip hay))) %.n %.y)
::  +da-to-ms: @da -> Unix epoch milliseconds
::
++  da-to-ms
  |=  d=@da
  ^-  @ud
  ?:((lth d ~1970.1.1) 0 (div (mul (sub d ~1970.1.1) 1.000) ~s1))
::  +parse-iso-ms: parse YYYY-MM-DDTHH:MM[:SS][Z] or YYYY-MM-DD into Unix ms
::
++  parse-iso-ms
  |=  raw=@t
  ^-  (unit @ud)
  =/  t=tape  (trip raw)
  ?~  t  ~
  ::  strip trailing Z or timezone offset if simple Z
  =/  trimmed=tape
    ?:  =('Z' (rear `tape`t))  (snip `tape`t)
    ?:  =('z' (rear `tape`t))  (snip `tape`t)
    t
  =/  dt=(unit @da)  (de-soft:datetime-local:iso (crip trimmed))
  ?^  dt  `(da-to-ms u.dt)
  =/  d=(unit [[a=? y=@ud] m=@ud d=@ud])
    (de-soft:date-input:iso (crip trimmed))
  ?~  d  ~
  `(da-to-ms (year [a.u.d y.u.d] m.u.d d.u.d 0 0 0 ~))
::  +code-soft: soft %code lookup so a weir veto returns ~ instead of crashing
::
++  code-soft
  |=  road=road:tarball
  =/  m  (fiber:fiber:nexus ,(unit vase))
  ^-  form:m
  ;<  w=wire  bind:m  (nonce:io /cal-code)
  ;<  ~  bind:m  (send-dart:io %node w road %code ~)
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
      [~ %veto %node * * *]
    ?.(=(w wire.dart.u.in) [%skip ~] [%done ~])
      [~ %code * *]
    ?.  =(w wire.u.in)  [%skip ~]
    ?.  ?=(%| -.res.u.in)  [%done ~]
    ?:  ?=(%vase -.p.res.u.in)
      [%done `vase.p.res.u.in]
    [%done ~]
  ==
::  +read-calendar-json: read calendar.calendar and grow to JSON via its own mark
::
++  read-calendar-json
  =/  m  (fiber:fiber:nexus ,(each json @t))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m
    (peek-soft:io [%& %& base %'calendar.calendar'] ~)
  ?.  ?=([~ %file *] vw)
    (pure:m [%| 'Calendar is not installed or permission to read calendar.calendar was refused'])
  ?:  (is-boom:tarball sang.u.vw)
    (pure:m [%| 'Calendar store could not be decoded'])
  ;<  mv=(unit vase)  bind:m
    (code-soft [%& %& (weld code-root /mar) %calendar])
  ?~  mv
    (pure:m [%| 'Calendar mark could not be compiled'])
  =/  mc=(unit marc:tarball)  (mole |.(!<(marc:tarball u.mv)))
  ?~  mc
    (pure:m [%| 'Calendar mark did not match expected type'])
  =/  jon=(unit json)
    (mole |.(!<(json ((grow:u.mc [/ %json]) (vale:u.mc (sang-noun:tarball sang.u.vw))))))
  ?~  jon
    (pure:m [%| 'Calendar JSON conversion failed'])
  (pure:m [%& u.jon])
::  +poke-calendar: send a JSON action poke to calendar.calendar softly
::
++  poke-calendar
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,(unit tang))
  ^-  form:m
  (poke-soft:io [%& %& base %'calendar.calendar'] [[/ %json] jon])
--
