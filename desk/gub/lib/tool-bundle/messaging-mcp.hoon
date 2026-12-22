::  messaging-mcp: shared helpers for Urbit messaging MCP tools
::  (%chat DMs, %channels group messages, %groups metadata, %contacts).
::
::  Uses soft /sys/scry peeks and typed /sys/gall pokes (%chat-dm-action-2
::  and %channel-action-2) so missing desks or refused weirs return clean
::  tool errors instead of crashing fibers.
::
|%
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
++  gb
  |=  [j=json k=@t]
  ^-  ?
  =/  v=json  (gj j k)
  ?.(?=([%b *] v) %.n p.v)
::
++  ga
  |=  [j=json k=@t]
  ^-  (list json)
  =/  v=json  (gj j k)
  ?.(?=([%a *] v) ~ p.v)
::
++  dequote
  |=  t=@t
  ^-  @t
  =/  tp=tape  (trip t)
  ?~  tp  t
  ?.  &(=('"' i.tp) ?=(^ t.tp) =('"' (rear tp)))  t
  (crip (snip `tape`t.tp))
::
++  num-cord
  |=  j=json
  ^-  @t
  ?:  ?=([%s *] j)  p.j
  ?:  ?=([%n *] j)  p.j
  ''
::
++  ship-key
  |=  raw=@t
  ^-  @t
  =/  t=tape  (trip (dequote raw))
  ?~  t  ''
  ?:  =('~' i.t)  (crip t)
  (crip ['~' t])
::
++  split-char
  |=  [sep=@ src=tape]
  ^-  (list tape)
  =|  cur=tape
  =|  acc=(list tape)
  |-
  ?~  src  (flop [(flop cur) acc])
  ?:  =(sep i.src)
    $(src t.src, acc [(flop cur) acc], cur ~)
  $(src t.src, cur [i.src cur])
::  +story-text: extract plain text from a Tlon essay content story array
::
++  story-text
  |=  c=json
  ^-  @t
  ?:  ?=([%s *] c)  p.c
  ?.  ?=([%a *] c)  ''
  =/  parts=(list @t)
    %+  murn  p.c
    |=  v=json
    ^-  (unit @t)
    ?.  ?=([%o *] v)  ~
    =/  inl=json  (gj v 'inline')
    ?:  ?=([%a *] inl)
      =/  bits=(list @t)
        %+  murn  p.inl
        |=  el=json
        ^-  (unit @t)
        ?:  ?=([%s *] el)  `p.el
        ?.  ?=([%o *] el)  ~
        =/  ship=@t  (gs el 'ship')
        ?.  =('' ship)  `ship
        ?:  (~(has by p.el) 'break')  ``@t`10
        =/  lnk=json  (gj el 'link')
        ?:  ?=([%o *] lnk)
          =/  show=@t  (gs lnk 'content')
          =/  href=@t  (gs lnk 'href')
          ?:(!=('' show) `show ?:(!=('' href) `href ~))
        =/  cod=@t  (gs el 'inline-code')
        ?.  =('' cod)  `cod
        =/  blk=@t  (gs el 'code')
        ?.  =('' blk)  `blk
        ~
      ?:  =(~ bits)  ~
      `(rap 3 bits)
    =/  blk=json  (gj v 'block')
    ?:  ?=([%o *] blk)
      =/  img=json  (gj blk 'image')
      ?:  ?=([%o *] img)
        =/  alt=@t  (gs img 'alt')
        `?:(=('' alt) '[image]' (rap 3 '[image: ' alt ']' ~))
      ~
    ~
  ?~  parts  ''
  (rap 3 (join `@t`10 `(list @t)`parts))
::  +essay-of: Tlon essay payload for %chat-dm-action-2 / %channel-action-2
::
++  essay-of
  |=  [text=@t our=@p now=@da]
  ^-  *
  =/  lines=(list tape)  (split-char 10 (trip text))
  =/  story=*
    %+  turn  lines
    |=(l=tape [%inline ~[(crip l)]])
  [[story our now] /chat ~ ~]
::  +extract-messages: parse /gx/chat/v4/changes or /gx/channels/v6/changes
::  JSON into a flat sorted list of compact message JSON objects.
::
++  extract-messages
  |=  [changes=json target=@t limit=@ud]
  ^-  (list json)
  ?.  ?=([%o *] changes)  ~
  =/  rows=(list [sent=@ud row=json])
    %-  zing
    %+  turn  ~(tap by p.changes)
    |=  [whom=@t bag=json]
    ^-  (list [sent=@ud row=json])
    ?:  &(!=('' target) !=(target whom))  ~
    ?.  ?=([%o *] bag)  ~
    %-  zing
    %+  turn  ~(tap by p.bag)
    |=  [k=@t w=json]
    ^-  (list [sent=@ud row=json])
    =/  one
      |=  [obj=json ekey=@t reply=?]
      ^-  (unit [sent=@ud row=json])
      =/  essay=json  (gj obj ekey)
      ?.  ?=([%o *] essay)  ~
      =/  sent=@ud  (fall (gn essay 'sent') 0)
      =/  a=json  (gj essay 'author')
      =/  author=@t
        (ship-key (num-cord ?:(?=([%o *] a) (gj a 'ship') a)))
      =/  mid=@t  (dequote (num-cord (gj (gj obj 'seal') 'id')))
      =/  txt=@t  (story-text (gj essay 'content'))
      ?:  =('' txt)  ~
      =/  j=json
        %-  pairs:enjs:format
        :~  ['conversation' s+whom]
            ['id' s+mid]
            ['author' s+author]
            ['sent_ms' (numb:enjs:format sent)]
            ['reply' b+reply]
            ['text' s+txt]
        ==
      `[sent j]
    =/  top=(list [sent=@ud row=json])
      =/  t=(unit [sent=@ud row=json])  (one w 'essay' %.n)
      ?~(t ~ ~[u.t])
    =/  replies=json  (gj (gj w 'seal') 'replies')
    ?.  ?=([%o *] replies)  top
    %+  weld  top
    %+  murn  ~(tap by p.replies)
    |=([* r=json] (one r 'reply-essay' %.y))
  =/  sorted=(list [sent=@ud row=json])
    (sort rows |=([a=[sent=@ud *] b=[sent=@ud *]] (gth sent.a sent.b)))
  (turn (scag limit sorted) |=([* r=json] r))
::  +scry-soft: soft /sys/scry call; distinguishes refusal vs 15s timeout so
::  callers never follow a timed-out scry with another same-mark scry that
::  could consume the stale late reply.
::
++  scry-soft
  |=  [mark=@tas pax=path]
  =/  m  (fiber:fiber:nexus ,(each vase ?(%refused %timeout)))
  ^-  form:m
  ;<  err=(unit tang)  bind:m
    (poke-soft:io [%& %& /sys/scry %'main.sig'] [[/ %scry-request] [mark pax]])
  ?^  err  (pure:m [%| %refused])
  ;<  now=@da  bind:m  get-time:io
  ;<  tw=wire  bind:m  (nonce:io /msg-scry)
  ;<  ~  bind:m  (set-timer:io tw (add now ~s15))
  ;<  res=(each vase ?(%refused %timeout))  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %poke * *]
      ?:  &(=([/ mark] p.sage.u.in) =(/sys/scry path.q.from.u.in))
        [%done [%& q.sage.u.in]]
      ?.  =([/ %timer-wake] p.sage.u.in)  [%skip ~]
      ?.  =(tw (fall (mole |.(!<(path q.sage.u.in))) /))  [%skip ~]
      [%done [%| %timeout]]
    ==
  ;<  ~  bind:m  (cancel-timer:io tw)
  (pure:m res)
::
++  scry-loob
  |=  pax=path
  =/  m  (fiber:fiber:nexus ,(unit ?))
  ^-  form:m
  ;<  v=(each vase ?(%refused %timeout))  bind:m  (scry-soft %loob pax)
  ?:  ?=(%| -.v)  (pure:m ~)
  (pure:m (mole |.(!<(?(%.y %.n) p.v))))
::
++  scry-json
  |=  pax=path
  =/  m  (fiber:fiber:nexus ,(each json @t))
  ^-  form:m
  ;<  v=(each vase ?(%refused %timeout))  bind:m  (scry-soft %json pax)
  ?:  ?=(%| -.v)
    ?:  =(%timeout p.v)
      (pure:m [%| 'scry timed out after 15 seconds'])
    (pure:m [%| 'scry unavailable or refused by permissions'])
  =/  j=(unit json)  (mole |.(!<(json p.v)))
  ?~  j  (pure:m [%| 'scry returned non-JSON data'])
  ?~  u.j  (pure:m [%| 'agent returned empty result for this scry'])
  (pure:m [%& u.j])
::  +gall-poke-wait: poke a local Gall agent via /sys/gall, waiting up to 20s
::  for ack/nack/veto. Returns ~ on ack, or error message on failure.
::
++  gall-poke-wait
  |=  [our=@p agent=@tas mark=@tas noun=*]
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  w=wire   bind:m  (nonce:io /msg-poke)
  ;<  tw=wire  bind:m  (nonce:io /msg-poke-t)
  ;<  ~  bind:m
    %-  send-dart:io
    [%node w &+&+[/sys/gall %'main.sig'] %poke [[/ %gall-poke] [[our agent] [mark noun]]]]
  ;<  ~  bind:m  (set-timer:io tw (add now ~s20))
  ;<  err=(unit @t)  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %veto %node * * *]
      ?.  =(w wire.dart.u.in)  [%skip ~]
      [%done `'permission refused for /sys/gall']
        [~ %pack * *]
      ?.  =(w wire.u.in)  [%skip ~]
      ?~  err.u.in  [%done ~]
      [%done `'gall agent rejected the poke (nack)']
        [~ %poke * *]
      ?.  =([/ %timer-wake] p.sage.u.in)  [%skip ~]
      ?.  =(tw (fall (mole |.(!<(path q.sage.u.in))) /))  [%skip ~]
      [%done `'Timed out waiting 20s for gall agent acknowledgement; delivery status is unknown (check messages before retrying)']
    ==
  ;<  ~  bind:m  (cancel-timer:io tw)
  (pure:m err)
--
