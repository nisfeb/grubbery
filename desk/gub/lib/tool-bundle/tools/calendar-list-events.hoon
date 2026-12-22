/<  tools  /lib/tools.hoon
/<  cm     /lib/calendar-mcp.hoon
!:
^-  tool:tools
|%
++  name  'calendar_list_events'
++  description
  ^~  %-  crip
  ;:  weld
    "Retrieve calendars and calendar events from the Calendar app. "
    "Supports optional filtering by calendar id, category (timed, allday, date, todo), "
    "substring query (matching name, note, location), initial start/due timestamp window (from_iso/to_iso; "
    "note recurring events starting before from_iso are not expanded and cat=\"date\" events always pass), and limit."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['calendar' [%string 'Optional calendar id filter (e.g. "default")']]
      ['cat' [%string 'Optional category filter: "timed", "allday", "date", or "todo"']]
      ['query' [%string 'Optional case-insensitive substring search in event name, note, or location']]
      ['from_iso' [%string 'Optional window start in ISO-8601 UTC (e.g. "2026-12-21T00:00:00Z" or "2026-12-21")']]
      ['to_iso' [%string 'Optional window end in ISO-8601 UTC (e.g. "2026-12-28T23:59:59Z" or "2026-12-28")']]
      ['limit' [%number 'Maximum events to return (default 50, max 200)']]
  ==
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  store=(each json @t)  bind:m  read-calendar-json:cm
  ?:  ?=(%| -.store)  (pure:m [%error p.store])
  =/  cal-f=@t   (gs:cm [%o args.st] 'calendar')
  =/  cat-f=@t   (gs:cm [%o args.st] 'cat')
  =/  query=@t   (gs:cm [%o args.st] 'query')
  =/  from-iso=@t  (gs:cm [%o args.st] 'from_iso')
  =/  to-iso=@t    (gs:cm [%o args.st] 'to_iso')
  =/  from-ms=(unit @ud)  ?:(=('' from-iso) ~ (parse-iso-ms:cm from-iso))
  =/  to-ms=(unit @ud)    ?:(=('' to-iso) ~ (parse-iso-ms:cm to-iso))
  ?:  &(!=('' from-iso) ?=(~ from-ms))
    (pure:m [%error (cat 3 'Invalid from_iso datetime: ' from-iso)])
  ?:  &(!=('' to-iso) ?=(~ to-ms))
    (pure:m [%error (cat 3 'Invalid to_iso datetime: ' to-iso)])
  =/  lim=@ud
    =/  n=@ud  (fall (gn:cm [%o args.st] 'limit') 50)
    ?:(=(0 n) 50 (min 200 n))
  =/  all-evs=(list json)  (ga:cm p.store 'events')
  =/  matched=(list json)
    %+  skim  all-evs
    |=  ev=json
    =/  home=@t  (gs:cm ev 'home')
    =/  cat=@t   (gs:cm ev 'cat')
    =/  meta=json  (gj:cm ev 'meta')
    =/  nm=@t    (gs:cm meta 'name')
    =/  note=@t  (gs:cm meta 'note')
    =/  loc=@t   (gs:cm meta 'location')
    =/  start=(unit @ud)
      =/  s=(unit @ud)  (gn:cm ev 'start_ms')
      ?^(s s (gn:cm ev 'due_ms'))
    =/  cal-ok=?  |(=('' cal-f) =(cal-f home))
    =/  cat-ok=?  |(=('' cat-f) =(cat-f cat))
    =/  q-ok=?
      ?|  =('' query)
          (has-sub:cm query nm)
          (has-sub:cm query note)
          (has-sub:cm query loc)
      ==
    =/  from-ok=?
      |(?=(~ from-ms) ?=(~ start) (gte u.start u.from-ms))
    =/  to-ok=?
      |(?=(~ to-ms) ?=(~ start) (lte u.start u.to-ms))
    ?&(cal-ok cat-ok q-ok from-ok to-ok)
  =/  out=json
    %-  pairs:enjs:format
    :~  ['title' s+(gs:cm p.store 'title')]
        ['zone' (gj:cm p.store 'zone')]
        ['calendars' a+(ga:cm p.store 'calendars')]
        ['total_events' (numb:enjs:format (lent all-evs))]
        ['matched_events' (numb:enjs:format (lent matched))]
        ['events' a+(scag lim matched)]
    ==
  (pure:m [%text (en:json:html out)])
--
