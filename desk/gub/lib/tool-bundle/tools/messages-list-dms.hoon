/<  tools  /lib/tools.hoon
/<  msg    /lib/messaging-mcp.hoon
!:
^-  tool:tools
|%
++  name  'messages_list_dms'
++  description
  ^~  %-  crip
  ;:  weld
    "List direct message (DM) conversations and optionally read recent DM messages "
    "from the ship's %chat agent. Pass peer (e.g. \"~sampel-palnet\") to read "
    "messages with a specific ship, or include_messages=true to read recent DMs."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['peer' [%string 'Optional peer @p to filter DM messages (e.g. "~sampel-palnet")']]
      ['include_messages' [%boolean 'If true (or when peer is set), include recent DM messages']]
      ['hours' [%number 'Lookback window in hours for messages (default 72, max 720)']]
      ['limit' [%number 'Maximum messages to return (default 30, max 100)']]
  ==
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  raw-peer=@t  (gs:msg [%o args.st] 'peer')
  =/  peer=@t  ?:(=('' raw-peer) '' (ship-key:msg raw-peer))
  ?:  &(!=('' peer) ?=(~ (slaw %p peer)))
    (pure:m [%error (cat 3 'Invalid peer @p: ' raw-peer)])
  =/  want-msgs=?  |(!=('' peer) (gb:msg [%o args.st] 'include_messages'))
  =/  hrs=@ud
    =/  h=@ud  (fall (gn:msg [%o args.st] 'hours') 72)
    ?:(=(0 h) 72 (min 720 h))
  =/  lim=@ud
    =/  l=@ud  (fall (gn:msg [%o args.st] 'limit') 30)
    ?:(=(0 l) 30 (min 100 l))
  ;<  live=(unit ?)  bind:m  (scry-loob:msg /gu/chat/$)
  ?~  live
    (pure:m [%error 'Messaging unavailable: /sys/scry permission is refused'])
  ?.  u.live
    (pure:m [%error 'Direct messaging (%chat / groups desk) is not installed on this ship'])
  ;<  dms=(each json @t)  bind:m  (scry-json:msg /gx/chat/dm/json)
  ?:  ?=(%| -.dms)
    (pure:m [%error (cat 3 'Could not list DMs: ' p.dms)])
  ;<  has-book=(unit ?)  bind:m  (scry-loob:msg /gu/contacts/$)
  ;<  book=(each json @t)  bind:m
    ?.  (fall has-book %.n)
      (pure:(fiber:fiber:nexus ,(each json @t)) [%| 'no contacts'])
    (scry-json:msg /gx/contacts/v1/book/json)
  ::  If contacts scry timed out, abort before issuing another %json scry so a
  ::  late contacts reply can never be consumed as chat changes.
  ?:  &(?=(%| -.book) =('scry timed out after 15 seconds' p.book))
    (pure:m [%error 'Contacts scry timed out; please retry listing DMs'])
  =/  nick
    |=  s=@t
    ^-  @t
    ?.  ?=(%& -.book)  ''
    =/  page=json  (gj:msg p.book s)
    ?.  ?=([%a * * ~] page)  ''
    =/  mod=@t  (gs:msg (gj:msg i.t.p.page 'nickname') 'value')
    ?:(!=('' mod) mod (gs:msg (gj:msg i.p.page 'nickname') 'value'))
  =/  ships=(list @t)
    %+  sort
      %+  murn  ?.(?=([%a *] p.dms) ~ p.p.dms)
      |=(j=json ?:(?=([%s *] j) `(ship-key:msg p.j) ~))
    aor
  =/  conv-json=(list json)
    %+  turn  ships
    |=  s=@t
    (pairs:enjs:format ~[['peer' s+s] ['nickname' s+(nick s)]])
  ;<  msg-res=[msgs=(list json) warn=@t]  bind:m
    =/  mn  (fiber:fiber:nexus ,[msgs=(list json) warn=@t])
    ?.  want-msgs  (pure:mn [~ ''])
    ;<  now=@da  bind:mn  get-time:io
    =/  since=@da  (sub now (mul ~h1 hrs))
    ;<  ch=(each json @t)  bind:mn
      (scry-json:msg /gx/chat/v4/changes/(scot %da since)/json)
    ?.  ?=(%& -.ch)  (pure:mn [~ (cat 3 'Could not read DM messages: ' p.ch)])
    (pure:mn [(extract-messages:msg p.ch peer lim) ''])
  =/  fields=(list [@t json])
    :~  ['conversations' a+conv-json]
        ['conversation_count' (numb:enjs:format (lent conv-json))]
    ==
  =?  fields  want-msgs
    (weld fields `(list [@t json])`~[['messages' a+msgs.msg-res] ['message_count' (numb:enjs:format (lent msgs.msg-res))] ['hours' (numb:enjs:format hrs)]])
  =?  fields  !=('' warn.msg-res)
    (snoc fields ['messages_warning' s+warn.msg-res])
  (pure:m [%text (en:json:html (pairs:enjs:format fields))])
--
