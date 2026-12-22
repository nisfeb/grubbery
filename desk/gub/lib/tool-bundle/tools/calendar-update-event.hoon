/<  tools  /lib/tools.hoon
/<  cm     /lib/calendar-mcp.hoon
!:
^-  tool:tools
|%
++  name  'calendar_update_event'
++  description
  ^~  %-  crip
  ;:  weld
    "Modify an existing Calendar event by id (from calendar_list_events). "
    "Unspecified fields are preserved from the existing event."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['id' [%string 'Event id/uid to update (required)']]
      ['home' [%string 'Optional source calendar id if the same uid exists in multiple calendars']]
      ['name' [%string 'Updated event title']]
      ['start_iso' [%string 'Updated start time in ISO-8601 UTC (e.g. "2026-12-22T14:00:00Z")']]
      ['start_ms' [%number 'Updated start time in Unix milliseconds']]
      ['dur_min' [%number 'Updated duration in minutes (for timed events, range 1-10080)']]
      ['end_iso' [%string 'Updated end time in ISO-8601 UTC (for single timed events)']]
      ['span_days' [%number 'Updated span in days (for allday events)']]
      ['note' [%string 'Updated note/description']]
      ['location' [%string 'Updated location']]
      ['zone' [%string 'Updated IANA timezone']]
      ['cal' [%string 'Move event to another calendar id']]
  ==
++  required  ~['id']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  a=json    [%o args.st]
  =/  eid=@t    (gs:cm a 'id')
  =/  home=@t   (gs:cm a 'home')
  ?:  =('' eid)  (pure:m [%error 'Missing required argument: id'])
  ;<  store=(each json @t)  bind:m  read-calendar-json:cm
  ?:  ?=(%| -.store)  (pure:m [%error p.store])
  =/  hits=(list json)
    %+  skim  (ga:cm p.store 'events')
    |=  e=json
    &(=(eid (gs:cm e 'id')) |(=('' home) =(home (gs:cm e 'home'))))
  ?~  hits
    (pure:m [%error (cat 3 'Calendar event not found: ' eid)])
  ?:  &(=('' home) (gth (lent hits) 1))
    (pure:m [%error (cat 3 'Ambiguous event id across multiple calendars; specify home calendar for: ' eid)])
  =/  cur=json  i.hits
  =/  cur-home=@t  (gs:cm cur 'home')
  =/  kind=@t  (gs:cm cur 'cat')
  =/  cur-meta=(map @t json)
    =/  mj=json  (gj:cm cur 'meta')
    ?.(?=([%o *] mj) ~ p.mj)
  =/  nm=@t  (gs:cm a 'name')
  =?  cur-meta  !=('' nm)  (~(put by cur-meta) 'name' s+nm)
  =/  note=@t  (gs:cm a 'note')
  =?  cur-meta  (~(has by args.st) 'note')  (~(put by cur-meta) 'note' s+note)
  =/  loc=@t  (gs:cm a 'location')
  =?  cur-meta  (~(has by args.st) 'location')  (~(put by cur-meta) 'location' s+loc)
  =/  target-cal=@t  (gs:cm a 'cal')
  =?  target-cal  =('' target-cal)  cur-home
  =/  fields=(list [@t json])
    :~  ['action' s+'edit-event']
        ['id' s+eid]
        ['home' s+cur-home]
        ['cal' s+target-cal]
        ['cat' s+kind]
        ['meta' [%o cur-meta]]
    ==
  =?  fields  =('date' kind)
    (weld fields ~[['month' (gj:cm cur 'month')] ['day' (gj:cm cur 'day')]])
  =?  fields  =('todo' kind)
    =/  d=json  (gj:cm cur 'due_ms')
    ?:(=(~ d) fields (snoc fields ['due_ms' d]))
  =/  needs-recur=?  |(=('timed' kind) =('allday' kind))
  =/  start-iso=@t  (gs:cm a 'start_iso')
  =/  start-parsed=(unit @ud)  ?:(=('' start-iso) ~ (parse-iso-ms:cm start-iso))
  ?:  &(!=('' start-iso) ?=(~ start-parsed))
    (pure:m [%error (cat 3 'Invalid start_iso datetime: ' start-iso)])
  =/  end-iso=@t  (gs:cm a 'end_iso')
  =/  end-ms=(unit @ud)  ?:(=('' end-iso) ~ (parse-iso-ms:cm end-iso))
  ?:  &(!=('' end-iso) ?=(~ end-ms))
    (pure:m [%error (cat 3 'Invalid end_iso datetime: ' end-iso)])
  =/  new-start=(unit @ud)
    =/  d=(unit @ud)  (gn:cm a 'start_ms')
    ?^(d d start-parsed)
  =/  eff-start=(unit @ud)
    ?^(new-start new-start (gn:cm cur 'start_ms'))
  ?:  &(=('timed' kind) ?=(^ end-ms) ?=(^ eff-start) (lth u.end-ms u.eff-start))
    (pure:m [%error 'end_iso must not be earlier than start'])
  =/  dur=(unit @ud)  (gn:cm a 'dur_min')
  ?:  &(=('timed' kind) ?=(^ dur) |(=(0 u.dur) (gth u.dur 10.080)))
    (pure:m [%error 'dur_min must be between 1 and 10080 minutes'])
  =?  fields  needs-recur
    =/  start-j=json
      ?^(new-start (numb:enjs:format u.new-start) (gj:cm cur 'start_ms'))
    =/  kind-j=json  (gj:cm cur 'kind')
    =/  args-j=json  (gj:cm cur 'args')
    (weld fields ~[['kind' kind-j] ['args' args-j] ['start_ms' start-j]])
  =?  fields  =('allday' kind)
    =/  sd=(unit @ud)  (gn:cm a 'span_days')
    (snoc fields ['span_days' ?^(sd (numb:enjs:format (min 365 (max 1 u.sd))) (gj:cm cur 'span_days'))])
  =?  fields  =('timed' kind)
    =/  z=@t  (gs:cm a 'zone')
    =/  z-j=json  ?:(=('' z) (gj:cm cur 'zone') s+z)
    =/  fin-list=(list [@t json])
      ?^  end-ms  ~[['fin' s+'to'] ['end_ms' (numb:enjs:format u.end-ms)]]
      ?^  dur     ~[['fin' s+'dur'] ['dur_min' (numb:enjs:format u.dur)]]
      ?:  =('to' (gs:cm cur 'fin'))
        =/  old-start=(unit @ud)  (gn:cm cur 'start_ms')
        =/  old-end=(unit @ud)    (gn:cm cur 'end_ms')
        ::  When start moves on a fin="to" event without a new end_iso/dur_min,
        ::  shift end_ms by the preserved duration so end is never earlier than start.
        ?:  &(?=(^ new-start) ?=(^ old-start) ?=(^ old-end) (gte u.old-end u.old-start))
          ~[['fin' s+'to'] ['end_ms' (numb:enjs:format (add u.new-start (sub u.old-end u.old-start)))]]
        ?:  &(?=(^ new-start) ?=(^ old-end) (lth u.old-end u.new-start))
          ~[['fin' s+'to'] ['end_ms' (numb:enjs:format u.new-start)]]
        ~[['fin' s+'to'] ['end_ms' (gj:cm cur 'end_ms')]]
      ~[['fin' s+'dur'] ['dur_min' (gj:cm cur 'dur_min')]]
    (weld fields [['zone' z-j] fin-list])
  ;<  perr=(unit tang)  bind:m  (poke-calendar:cm (pairs:enjs:format fields))
  ?^  perr
    (pure:m [%error (cat 3 'Calendar refused edit-event: ' (render-tang:build u.perr))])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['ok' b+%.y]
        ['updated' b+%.y]
        ['id' s+eid]
        ['cal' s+target-cal]
        ['name' s+(gs:cm [%o cur-meta] 'name')]
    ==
  (pure:m [%text (en:json:html out)])
--
