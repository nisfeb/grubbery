/<  tools  /lib/tools.hoon
/<  msg    /lib/messaging-mcp.hoon
!:
^-  tool:tools
|%
++  name  'messages_send_dm'
++  description
  ^~  %-  crip
  ;:  weld
    "Compose and send a direct message (DM) to another Urbit ship (@p) via the "
    "%chat agent. Requires explicit user confirmation in Grubbery AI before sending."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['to' [%string 'Recipient Urbit ship @p (e.g. "~sampel-palnet")']]
      ['text' [%string 'Message text to send (max 4000 bytes)']]
  ==
++  required  ~['to' 'text']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  raw-to=@t  (gs:msg [%o args.st] 'to')
  =/  text=@t    (gs:msg [%o args.st] 'text')
  ?:  =('' raw-to)  (pure:m [%error 'Missing required argument: to'])
  ?:  =('' text)    (pure:m [%error 'Missing required argument: text'])
  ?:  (gth (met 3 text) 4.000)
    (pure:m [%error 'Message text exceeds 4000-byte limit'])
  =/  to-txt=@t  (ship-key:msg raw-to)
  =/  to=(unit @p)  (slaw %p to-txt)
  ?~  to  (pure:m [%error (cat 3 'Invalid recipient @p: ' raw-to)])
  ;<  live=(unit ?)  bind:m  (scry-loob:msg /gu/chat/$)
  ?~  live
    (pure:m [%error 'Messaging unavailable: /sys/scry permission is refused'])
  ?.  u.live
    (pure:m [%error 'Direct messaging (%chat / groups desk) is not installed on this ship'])
  ;<  now=@da  bind:m  get-time:io
  ;<  our=@p   bind:m  get-our:io
  ?:  =(u.to our)
    (pure:m [%error 'Cannot send a direct message to your own ship'])
  =/  action=*  [u.to [[our now] [%add (essay-of:msg text our now) ~]]]
  ;<  err=(unit @t)  bind:m
    (gall-poke-wait:msg our %chat %chat-dm-action-2 action)
  ?^  err  (pure:m [%error (cat 3 'Failed to send DM: ' u.err)])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['ok' b+%.y]
        ['to' s+(scot %p u.to)]
        ['sent_at' s+(scot %da now)]
        ['bytes' (numb:enjs:format (met 3 text))]
    ==
  (pure:m [%text (en:json:html out)])
--
