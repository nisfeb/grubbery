/<  tools  /lib/tools.hoon
/<  cm     /lib/calendar-mcp.hoon
!:
^-  tool:tools
|%
++  name  'calendar_create_event'
++  description
  ^~  %-  crip
  ;:  weld
    "Create a new event or task in the Calendar app. "
    "Supports timed events (cat=\"timed\" with start_iso or start_ms and dur_min or end_iso), "
    "all-day events (cat=\"allday\" with start_iso and span_days), recurring dates (cat=\"date\" with month and day), "
    "and tasks (cat=\"todo\" with optional due_iso)."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['name' [%string 'Event title (required)']]
      ['cat' [%string 'Category: "timed" (default), "allday", "date", or "todo"']]
      ['start_iso' [%string 'Start time in ISO-8601 (e.g. "2026-12-22T14:00:00Z" or "2026-12-22")']]
      ['start_ms' [%number 'Start time in Unix milliseconds (alternative to start_iso)']]
      ['dur_min' [%number 'Duration in minutes for timed events (default 60)']]
      ['end_iso' [%string 'Optional end time in ISO-8601 for single timed events']]
      ['span_days' [%number 'Number of days for allday events (default 1)']]
      ['month' [%number 'Month (1-12) for cat="date"']]
      ['day' [%number 'Day (1-31) for cat="date"']]
      ['due_iso' [%string 'Optional due datetime in ISO-8601 for cat="todo"']]
      ['note' [%string 'Optional notes/description']]
      ['location' [%string 'Optional location']]
      ['zone' [%string 'Optional IANA timezone (e.g. "America/New_York"). Defaults to calendar timezone.']]
      ['cal' [%string 'Target calendar id (default "default")']]
      ['rrule' [%string 'Optional RFC 5545 RRULE string (e.g. "FREQ=WEEKLY;BYDAY=MO,WE") for recurring events']]
  ==
++  required  ~['name']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  a=json  [%o args.st]
  =/  nm=@t   (gs:cm a 'name')
  ?:  =('' nm)  (pure:m [%error 'Missing required argument: name'])
  =/  cat=@t  (gs:cm a 'cat')
  =?  cat  =('' cat)  'timed'
  ?.  |(=('timed' cat) =('allday' cat) =('date' cat) =('todo' cat))
    (pure:m [%error 'cat must be "timed", "allday", "date", or "todo"'])
  =/  meta-list=(list [@t json])  ~[['name' s+nm]]
  =/  note=@t  (gs:cm a 'note')
  =?  meta-list  !=('' note)  (snoc meta-list ['note' s+note])
  =/  loc=@t  (gs:cm a 'location')
  =?  meta-list  !=('' loc)  (snoc meta-list ['location' s+loc])
  ;<  eny=@uvJ  bind:m  get-entropy:io
  ;<  our=@p    bind:m  get-our:io
  =/  eid=@t  (crip "{(scow %uv (end [3 8] eny))}@{(scow %p our)}")
  =/  cal-id=@t  (gs:cm a 'cal')
  =?  cal-id  =('' cal-id)  'default'
  =/  fields=(list [@t json])
    :~  ['action' s+'add-event']
        ['id' s+eid]
        ['cal' s+cal-id]
        ['cat' s+cat]
        ['meta' (pairs:enjs:format meta-list)]
    ==
  =/  err-msg=@t  ''
  =?  fields  =('date' cat)
    =/  mo=(unit @ud)  (gn:cm a 'month')
    =/  dy=(unit @ud)  (gn:cm a 'day')
    ?.  &(?=(^ mo) ?=(^ dy))  fields
    (weld fields ~[['month' (numb:enjs:format u.mo)] ['day' (numb:enjs:format u.dy)]])
  =?  err-msg  &(=('date' cat) |(?=(~ (gn:cm a 'month')) ?=(~ (gn:cm a 'day'))))
    'month and day are required for cat="date"'
  =/  due-iso=@t  (gs:cm a 'due_iso')
  =/  due-ms=(unit @ud)  ?:(=('' due-iso) ~ (parse-iso-ms:cm due-iso))
  ?:  &(=('todo' cat) !=('' due-iso) ?=(~ due-ms))
    (pure:m [%error (cat 3 'Invalid due_iso datetime: ' due-iso)])
  =?  fields  &(=('todo' cat) ?=(^ due-ms))
    (snoc fields ['due_ms' (numb:enjs:format (need due-ms))])
  =/  needs-start=?  |(=('timed' cat) =('allday' cat))
  =/  start-ms=(unit @ud)
    =/  direct=(unit @ud)  (gn:cm a 'start_ms')
    ?^  direct  direct
    =/  iso-s=@t  (gs:cm a 'start_iso')
    ?:(=('' iso-s) ~ (parse-iso-ms:cm iso-s))
  =?  err-msg  &(needs-start ?=(~ start-ms))
    'Valid start_iso or start_ms is required for timed and allday events'
  =/  end-iso=@t  (gs:cm a 'end_iso')
  =/  end-ms=(unit @ud)  ?:(=('' end-iso) ~ (parse-iso-ms:cm end-iso))
  =?  err-msg  &(=('timed' cat) !=('' end-iso) ?=(~ end-ms))
    (cat 3 'Invalid end_iso datetime: ' end-iso)
  =?  err-msg  &(=('timed' cat) ?=(^ end-ms) ?=(^ start-ms) (lth u.end-ms u.start-ms))
    'end_iso must not be earlier than start'
  ?.  =('' err-msg)  (pure:m [%error err-msg])
  =?  fields  needs-start
    =/  rrule=@t  (gs:cm a 'rrule')
    =/  rec=(list [@t json])
      ?:  =('' rrule)
        ~[['kind' s+'once'] ['args' [%o ~]] ['start_ms' (numb:enjs:format (need start-ms))]]
      ~[['kind' s+'rrule'] ['args' (pairs:enjs:format ~[['rrule' s+rrule]])] ['start_ms' (numb:enjs:format (need start-ms))]]
    (weld fields rec)
  =?  fields  =('allday' cat)
    =/  sd=@ud  (max 1 (fall (gn:cm a 'span_days') 1))
    (snoc fields ['span_days' (numb:enjs:format sd)])
  =?  fields  =('timed' cat)
    =/  zone=@t  (gs:cm a 'zone')
    =/  fin-list=(list [@t json])
      ?^  end-ms
        ~[['fin' s+'to'] ['end_ms' (numb:enjs:format u.end-ms)]]
      ~[['fin' s+'dur'] ['dur_min' (numb:enjs:format (fall (gn:cm a 'dur_min') 60))]]
    =/  with-z=(list [@t json])
      ?:(=('' zone) fin-list [['zone' s+zone] fin-list])
    (weld fields with-z)
  ;<  perr=(unit tang)  bind:m  (poke-calendar:cm (pairs:enjs:format fields))
  ?^  perr
    (pure:m [%error (cat 3 'Calendar refused add-event: ' (render-tang:build u.perr))])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['ok' b+%.y]
        ['created' b+%.y]
        ['id' s+eid]
        ['cal' s+cal-id]
        ['cat' s+cat]
        ['name' s+nm]
        ['url' s+'/apps/calendar']
    ==
  (pure:m [%text (en:json:html out)])
--
