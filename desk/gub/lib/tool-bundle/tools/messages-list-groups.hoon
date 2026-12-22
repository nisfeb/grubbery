/<  tools  /lib/tools.hoon
/<  msg    /lib/messaging-mcp.hoon
!:
^-  tool:tools
|%
++  name  'messages_list_groups'
++  description
  ^~  %-  crip
  ;:  weld
    "List joined Urbit groups and channels (%groups) and optionally read recent "
    "messages from a group channel (%channels). Pass nest (e.g. \"chat/~host/general\") "
    "to read messages from a specific channel."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['nest' [%string 'Optional channel nest (e.g. "chat/~host/channel") to read messages from']]
      ['include_messages' [%boolean 'If true (or when nest is set), include recent channel messages']]
      ['hours' [%number 'Lookback window in hours for messages (default 72, max 720)']]
      ['limit' [%number 'Maximum messages to return (default 30, max 100)']]
  ==
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  nest=@t  (gs:msg [%o args.st] 'nest')
  =/  want-msgs=?  |(!=('' nest) (gb:msg [%o args.st] 'include_messages'))
  =/  hrs=@ud
    =/  h=@ud  (fall (gn:msg [%o args.st] 'hours') 72)
    ?:(=(0 h) 72 (min 720 h))
  =/  lim=@ud
    =/  l=@ud  (fall (gn:msg [%o args.st] 'limit') 30)
    ?:(=(0 l) 30 (min 100 l))
  ;<  live-g=(unit ?)  bind:m  (scry-loob:msg /gu/groups/$)
  ?~  live-g
    (pure:m [%error 'Group messaging unavailable: /sys/scry permission is refused'])
  ?.  u.live-g
    (pure:m [%error 'Group messaging (%groups desk) is not installed on this ship'])
  ;<  groups=(each json @t)  bind:m  (scry-json:msg /gx/groups/v2/light/groups/json)
  ?:  ?=(%| -.groups)
    (pure:m [%error (cat 3 'Could not list groups: ' p.groups)])
  =/  chans=(list [nest=@t group=@t channel=@t])
    ?.  ?=([%o *] p.groups)  ~
    %-  zing
    %+  turn  ~(tap by p.p.groups)
    |=  [flag=@t g=json]
    ^-  (list [nest=@t group=@t channel=@t])
    =/  gt=@t  (gs:msg (gj:msg g 'meta') 'title')
    =/  cs=json  (gj:msg g 'channels')
    ?.  ?=([%o *] cs)  ~
    %+  turn  ~(tap by p.cs)
    |=  [nst=@t c=json]
    [nst gt (gs:msg (gj:msg c 'meta') 'title')]
  =/  sorted-chans=(list [nest=@t group=@t channel=@t])
    (sort chans |=([a=[nest=@t *] b=[nest=@t *]] (aor nest.a nest.b)))
  =/  chan-json=(list json)
    %+  turn  sorted-chans
    |=  [nst=@t grp=@t ch=@t]
    (pairs:enjs:format ~[['nest' s+nst] ['group' s+grp] ['channel' s+ch]])
  ;<  msg-res=[msgs=(list json) warn=@t]  bind:m
    =/  mn  (fiber:fiber:nexus ,[msgs=(list json) warn=@t])
    ?.  want-msgs  (pure:mn [~ ''])
    ;<  live-c=(unit ?)  bind:mn  (scry-loob:msg /gu/channels/$)
    ?.  (fall live-c %.n)
      (pure:mn [~ 'Group message history unavailable (%channels agent is not running or scry was refused)'])
    ;<  now=@da  bind:mn  get-time:io
    =/  since=@da  (sub now (mul ~h1 hrs))
    ;<  ch=(each json @t)  bind:mn
      (scry-json:msg /gx/channels/v6/changes/(scot %da since)/json)
    ?.  ?=(%& -.ch)  (pure:mn [~ (cat 3 'Could not read channel messages: ' p.ch)])
    (pure:mn [(extract-messages:msg p.ch nest lim) ''])
  =/  fields=(list [@t json])
    :~  ['channels' a+chan-json]
        ['channel_count' (numb:enjs:format (lent chan-json))]
    ==
  =?  fields  want-msgs
    (weld fields `(list [@t json])`~[['messages' a+msgs.msg-res] ['message_count' (numb:enjs:format (lent msgs.msg-res))] ['hours' (numb:enjs:format hrs)]])
  =?  fields  !=('' warn.msg-res)
    (snoc fields ['messages_warning' s+warn.msg-res])
  (pure:m [%text (en:json:html (pairs:enjs:format fields))])
--
