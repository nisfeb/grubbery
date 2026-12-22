/<  tools  /lib/tools.hoon
/<  cm     /lib/calendar-mcp.hoon
!:
^-  tool:tools
|%
++  name  'calendar_delete_event'
++  description
  ^~  %-  crip
  ;:  weld
    "Delete an existing event from the Calendar app by id (from calendar_list_events). "
    "Destructive action: requires explicit user confirmation in Grubbery AI."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['id' [%string 'Event id/uid to delete (required)']]
      ['home' [%string 'Optional calendar id if the same uid exists in multiple calendars']]
  ==
++  required  ~['id']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  a=json   [%o args.st]
  =/  eid=@t   (gs:cm a 'id')
  =/  home=@t  (gs:cm a 'home')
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
  =/  cur-home=@t  (gs:cm i.hits 'home')
  =/  ev-name=@t   (gs:cm (gj:cm i.hits 'meta') 'name')
  =/  cmd=json
    %-  pairs:enjs:format
    :~  ['action' s+'del-event']
        ['id' s+eid]
        ['home' s+cur-home]
    ==
  ;<  perr=(unit tang)  bind:m  (poke-calendar:cm cmd)
  ?^  perr
    (pure:m [%error (cat 3 'Calendar refused del-event: ' (render-tang:build u.perr))])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['ok' b+%.y]
        ['deleted' b+%.y]
        ['id' s+eid]
        ['home' s+cur-home]
        ['name' s+ev-name]
    ==
  (pure:m [%text (en:json:html out)])
--
