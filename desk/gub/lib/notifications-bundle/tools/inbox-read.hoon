/<  tools  /lib/tools.hoon
::  inbox-read: read notifications from the ship's Grubbery Inbox.
::
::  Runs inside /apps/shell/notifications/tools/runs/<id>, so [%| 2 ...]
::  reaches /notifications/inbox.inbox directly under the notifications
::  service's own boundary. Uses the inbox mark's json grow.
::
=>  |%
    ++  gj
      |=  [j=json k=@t]
      ^-  json
      ?.  ?=([%o *] j)  ~
      (fall (~(get by p.j) k) ~)
    ++  gs
      |=  [j=json k=@t]
      ^-  @t
      =/  v=json  (gj j k)
      ?.(?=([%s *] v) '' p.v)
    ++  has-sub
      |=  [needle=@t hay=@t]
      ^-  ?
      ?:  =('' needle)  %.y
      ?~((find (cass (trip needle)) (cass (trip hay))) %.n %.y)
    --
!:
^-  tool:tools
|%
++  name  'inbox_read'
++  description
  ^~  %-  crip
  ;:  weld
    "Read recent notifications from the ship's Grubbery Inbox (including app alerts, "
    "permission requests, and system notices). Filter by app name, unread_only, "
    "search query, and limit."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['app' [%string 'Optional app name filter (exact case-insensitive match, e.g. "calendar", "permissions")']]
      ['unread_only' [%boolean 'If true, return only unacknowledged notifications (default false)']]
      ['query' [%string 'Optional case-insensitive substring search over app, title, and body']]
      ['limit' [%number 'Maximum notifications to return (default 20, max 100)']]
  ==
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  app-filter=@t
    (crip (cass (trip (gs [%o args.st] 'app'))))
  =/  query=@t  (gs [%o args.st] 'query')
  =/  unread-only=?
    =/  v=json  (gj [%o args.st] 'unread_only')
    ?:(?=([%b *] v) p.v %.n)
  =/  lim=@ud
    =/  v=json  (gj [%o args.st] 'limit')
    =/  raw=(unit @ud)  ?.(?=([%n *] v) ~ (rush p.v dem))
    =/  n=@ud  (fall raw 20)
    ?:(=(0 n) 20 (min 100 n))
  ;<  vw=(unit view:nexus)  bind:m
    (peek-soft:io [%| 2 [%& / %'inbox.inbox']] `[/ %json])
  ?.  ?=([~ %file *] vw)
    (pure:m [%error 'Inbox could not be read (permission refused or unavailable)'])
  ?:  (is-boom:tarball sang.u.vw)
    (pure:m [%error 'Inbox state could not be decoded'])
  =/  got=(each json tang)
    (mule |.(!<(json (need-vase:tarball sang.u.vw))))
  ?:  ?=(%| -.got)
    (pure:m [%error 'Inbox JSON conversion failed'])
  =/  all=(list json)  ?.(?=([%a *] p.got) ~ p.p.got)
  =/  unread-total=@ud
    (lent (skim all |=(n=json =(~ (gj n 'mack')))))
  =/  matched=(list json)
    %+  skim  all
    |=  n=json
    =/  n-app=@t  (gs n 'app')
    =/  acked=?   !=(~ (gj n 'mack'))
    =/  md=json   (gj n 'metadata')
    =/  title=@t  (gs md 'title')
    =/  body=@t   (gs md 'body')
    =/  app-ok=?
      |(=('' app-filter) =(app-filter (crip (cass (trip n-app)))))
    =/  read-ok=?  |(!unread-only !acked)
    =/  q-ok=?
      ?|  =('' query)
          (has-sub query n-app)
          (has-sub query title)
          (has-sub query body)
      ==
    &(app-ok read-ok q-ok)
  =/  shown=(list json)
    %+  turn  (scag lim matched)
    |=  n=json
    =/  md=json  (gj n 'metadata')
    =/  raw-body=@t  (gs md 'body')
    =/  capped-body=@t
      ?:  (lte (met 3 raw-body) 600)  raw-body
      =/  cs=(each (list @c) tang)  (mule |.((tuba (trip raw-body))))
      ?:  ?=(%| -.cs)  (cat 3 (end [3 600] raw-body) '...')
      ?:  (lte (lent p.cs) 600)  raw-body
      (cat 3 (crip (tufa (scag 600 p.cs))) '...')
    %-  pairs:enjs:format
    :~  ['id' s+(gs n 'id')]
        ['app' s+(gs n 'app')]
        ['created_ms' (gj n 'created_ms')]
        ['acked' b+!=(~ (gj n 'mack'))]
        ['title' s+(gs md 'title')]
        ['body' s+capped-body]
        ['url' s+(gs md 'url')]
    ==
  =/  out=json
    %-  pairs:enjs:format
    :~  ['total' (numb:enjs:format (lent all))]
        ['unread' (numb:enjs:format unread-total)]
        ['matched' (numb:enjs:format (lent matched))]
        ['notifications' a+shown]
    ==
  (pure:m [%text (en:json:html out)])
--
