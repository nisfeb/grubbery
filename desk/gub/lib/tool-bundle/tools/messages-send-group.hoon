/<  tools  /lib/tools.hoon
/<  msg    /lib/messaging-mcp.hoon
!:
^-  tool:tools
|%
++  name  'messages_send_group'
++  description
  ^~  %-  crip
  ;:  weld
    "Compose and send a message to a group channel (e.g. \"chat/~host/general\") "
    "via the %channels agent. Requires explicit user confirmation in Grubbery AI before sending."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['nest' [%string 'Target chat channel nest in form "chat/~host/name"']]
      ['text' [%string 'Message text to post (max 4000 bytes)']]
  ==
++  required  ~['nest' 'text']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  nest=@t  (gs:msg [%o args.st] 'nest')
  =/  text=@t  (gs:msg [%o args.st] 'text')
  ?:  =('' nest)  (pure:m [%error 'Missing required argument: nest'])
  ?:  =('' text)  (pure:m [%error 'Missing required argument: text'])
  ?:  (gth (met 3 text) 4.000)
    (pure:m [%error 'Message text exceeds 4000-byte limit'])
  =/  parts=(list @t)  (turn (split-char:msg '/' (trip nest)) crip)
  ?.  ?=([@ @ @ ~] parts)
    (pure:m [%error (cat 3 'Invalid channel nest (expected chat/~host/name): ' nest)])
  ?.  =('chat' i.parts)
    (pure:m [%error (cat 3 'Only chat/ channels are supported for posting: ' nest)])
  =/  host=(unit @p)  (slaw %p i.t.parts)
  ?.  &(?=(^ host) ((sane %tas) i.t.t.parts))
    (pure:m [%error (cat 3 'Invalid channel nest: ' nest)])
  =/  cname=@tas  `@tas`i.t.t.parts
  ;<  live=(unit ?)  bind:m  (scry-loob:msg /gu/channels/$)
  ?~  live
    (pure:m [%error 'Group messaging unavailable: /sys/scry permission is refused'])
  ?.  u.live
    (pure:m [%error 'Group messaging (%channels / groups desk) is not installed on this ship'])
  ;<  now=@da  bind:m  get-time:io
  ;<  our=@p   bind:m  get-our:io
  =/  action=*  [%channel [%chat u.host cname] [%post [%add (essay-of:msg text our now)]]]
  ;<  err=(unit @t)  bind:m
    (gall-poke-wait:msg our %channels %channel-action-2 action)
  ?^  err  (pure:m [%error (cat 3 'Failed to send group message: ' u.err)])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['ok' b+%.y]
        ['nest' s+nest]
        ['sent_at' s+(scot %da now)]
        ['bytes' (numb:enjs:format (met 3 text))]
    ==
  (pure:m [%text (en:json:html out)])
--
