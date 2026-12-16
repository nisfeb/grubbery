::  lib/shell/helper: pure logic for the shell's Armillary-backed system
::  helper (configuration/funding check, balance formatting, model choice,
::  system prompt assembly, OpenAI-compatible request/response codec).
::
::  Import-free so the offline suite can verify every rule with no ship.
::
|%
+$  armillary-state
  $:  ready=?
      configured=?
      funded=?
      free=?
      closed=?
      balance=@sd
      balance-text=@t
      mode=@t
      vendor=@t
      base-url=@t
      key=@t
      model=@t
  ==
::
+$  chat-turn  [role=@t content=@t]
::
+$  ship-tile
  $:  title=@t
      info=@t
      href=@t
      kind=@t
      suspended=?
      pending=?
  ==
::
+$  ship-context
  $:  our=@p
      brand=@t
      tiles=(list ship-tile)
      pending-apps=(list @t)
      groups=(list @t)
      desks=(list [@t @t])
      update-window=@t
      arm=armillary-state
  ==
::  JSON field helpers (defensive: never crash on missing or wrong types)
::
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
  ?.  ?=([%s *] v)  ''
  p.v
::
++  gb
  |=  [j=json k=@t]
  ^-  ?
  =/  v=json  (gj j k)
  ?.  ?=([%b *] v)  |
  p.v
::
++  ga
  |=  [j=json k=@t]
  ^-  (list json)
  =/  v=json  (gj j k)
  ?.  ?=([%a *] v)  ~
  p.v
::  +parse-sd: parse a JSON number (signed integer, dropping any decimal
::  tail) into @sd. Returns ~ if not a valid numeric representation.
::
++  parse-sd
  |=  j=json
  ^-  (unit @sd)
  ?.  ?=([%n *] j)  ~
  =/  t=tape  (trip p.j)
  ?~  t  ~
  =/  neg=?  =('-' i.t)
  =/  rest=tape  ?:(neg t.t t)
  ?~  rest  ~
  =/  dot=(unit @ud)  (find "." `tape`rest)
  =/  whole=tape  ?~(dot `tape`rest (scag u.dot `tape`rest))
  ?~  whole  ~
  =/  num=(unit @ud)  (rush (crip whole) dem)
  ?~  num  ~
  ?:  =(0 u.num)  `--0
  `?:(neg (new:si | u.num) (sun:si u.num))
::  +pad2: zero-pad a 0..99 integer to two ASCII digits
::
++  pad2
  |=  n=@ud
  ^-  tape
  ?:  (lth n 10)  ['0' (a-co:co n)]
  (a-co:co n)
::  +format-usd: format signed microdollars (1 USD = 1,000,000) into a
::  compact display string. Free self-hosted ships report that instead.
::
++  format-usd
  |=  [bal=@sd free=?]
  ^-  @t
  ?:  free  'Free (self-hosted)'
  ?:  =(--0 bal)  '$0.00'
  =/  neg=?  !(syn:si bal)
  =/  mag=@ud  (abs:si bal)
  ::  positive sub-cent balance still funds calls: show <$0.01 instead of $0.00
  ?:  (lth mag 10.000)
    (crip ?:(neg "-<$0.01" "<$0.01"))
  ::  round half-up to nearest cent (10,000 microdollars)
  =/  cents=@ud  (div (add mag 5.000) 10.000)
  =/  dollars=@ud  (div cents 100)
  =/  rem=@ud  (mod cents 100)
  =/  body=tape  (weld "$" (weld (a-co:co dollars) (weld "." (pad2 rem))))
  (crip ?:(neg ['-' body] body))
::  +is-transcription-row: whether a catalog row is tagged transcription
::
++  is-transcription-row
  |=  j=json
  ^-  ?
  %+  lien  (ga j 'tags')
  |=(t=json &(?=([%s *] t) =('transcription' p.t)))
::  +first-non-empty: first non-empty @t in a list
::
++  first-non-empty
  |=  xs=(list @t)
  ^-  @t
  ?~  xs  ''
  ?.  =('' i.xs)  i.xs
  $(xs t.xs)
::  +pick-model: select the best chat model from Armillary's inference
::  document, falling back to lease models or enabled catalog rows.
::
++  pick-model
  |=  [inf=json lease=(unit json) cat=(unit json)]
  ^-  @t
  =/  sug=json  (gj inf 'suggested')
  =/  mods=json  (gj sug 'models')
  =/  tiers=json  (gj sug 'tiers')
  =/  direct=@t
    %-  first-non-empty
    :~  (gs mods 'assistant')
        (gs mods 'default')
        (gs tiers 'frontier')
        (gs tiers 'zdr')
        (gs tiers 'private')
    ==
  ?.  =('' direct)  direct
  =/  from-lease=@t
    ?~  lease  ''
    =/  lm=(list json)  (ga u.lease 'models')
    |-  ?~  lm  ''
    ?:  &(?=([%s *] i.lm) !=('' p.i.lm))  p.i.lm
    $(lm t.lm)
  ?.  =('' from-lease)  from-lease
  ?~  cat  ''
  ?.  ?=([%a *] u.cat)  ''
  =/  rows=(list json)  p.u.cat
  |-  ?~  rows  ''
  =/  id=@t  (gs i.rows 'id')
  =/  has-en=?  &(?=([%o *] i.rows) (~(has by p.i.rows) 'enabled'))
  =/  en=?  ?:(has-en (gb i.rows 'enabled') &)
  ?:  &(en !=('' id) !(is-transcription-row i.rows))  id
  $(rows t.rows)
::  +eval-armillary: determine whether Armillary is configured and funded,
::  and extract the live balance, model, and request target.
::
++  eval-armillary
  |=  $:  inf=json
          view=json
          vendor-doc=json
          acct=(unit json)
          lease=(unit json)
          cat=(unit json)
      ==
  ^-  armillary-state
  =/  mode=@t  (gs inf 'mode')
  =/  base-url=@t  (gs inf 'base_url')
  =/  key=@t  (gs inf 'key')
  =/  free=?  (gb inf 'free')
  =/  closed=?  |((gb view 'closed') ?~(acct | (gb u.acct 'closed')))
  =/  vendor=@t
    (first-non-empty ~[(gs vendor-doc 'ship') (gs view 'vendor')])
  =/  acct-bal=(unit @sd)
    ?~  acct  ~
    (parse-sd (gj u.acct 'balance'))
  =/  view-bal=(unit @sd)  (parse-sd (gj view 'balance'))
  =/  has-bal=?  |(?=(^ acct-bal) ?=(^ view-bal))
  =/  bal=@sd
    ?^  acct-bal  u.acct-bal
    (fall view-bal --0)
  =/  model=@t  (pick-model inf lease cat)
  =/  mode-ok=?  |(=('proxy' mode) =('lease' mode))
  =/  configured=?
    &(mode-ok !=('' base-url) !=('' key) !=('' model))
  =/  funded=?
    ?&  !closed
        ?|  free
            &(has-bal (syn:si bal) !=(--0 bal))
        ==
    ==
  =/  ready=?  &(configured funded)
  =/  btxt=@t
    ?:  |(free has-bal)  (format-usd bal free)
    ''
  :*  ready
      configured
      funded
      free
      closed
      bal
      btxt
      ?:(=('' mode) 'none' mode)
      vendor
      base-url
      key
      model
  ==
::  +en-sd: encode signed integer as JSON number
::
++  en-sd
  |=  n=@sd
  ^-  json
  =/  mag=tape  (a-co:co (abs:si n))
  [%n (crip ?:((syn:si n) mag ['-' mag]))]
::  +status-json: browser-safe Armillary status (never includes the key)
::
++  status-json
  |=  a=armillary-state
  ^-  json
  %-  pairs:enjs:format
  :~  ['ready' b+ready.a]
      ['configured' b+configured.a]
      ['funded' b+funded.a]
      ['free' b+free.a]
      ['balance_micro' (en-sd balance.a)]
      ['balance_text' s+balance-text.a]
      ['mode' s+mode.a]
      ['vendor' s+vendor.a]
      ['model' s+model.a]
  ==
::  +chat-url: join Armillary's base_url with /chat/completions cleanly
::
++  chat-url
  |=  base=@t
  ^-  @t
  =/  b=tape  (trip base)
  =/  trimmed=tape
    ?:  &(?=(^ b) =('/' (rear `tape`b)))  (snip `tape`b)
    b
  (crip (weld trimmed "/chat/completions"))
::  +ship-class: human-readable Urbit ship class from @p
::
++  ship-class
  |=  who=@p
  ^-  @t
  ?-  (clan:title who)
    %czar  'galaxy'
    %king  'star'
    %duke  'planet'
    %earl  'moon'
    %pawn  'comet'
  ==
::  +join-lines: join cords with newlines
::
++  join-lines
  |=  xs=(list @t)
  ^-  @t
  ?~  xs  ''
  ?~  t.xs  i.xs
  (rap 3 (join `@t`10 `(list @t)`xs))
::  +join-comma: join cords with ", "
::
++  join-comma
  |=  xs=(list @t)
  ^-  @t
  ?~  xs  ''
  ?~  t.xs  i.xs
  (rap 3 (join `@t`', ' `(list @t)`xs))
::  +format-tile-line: one bullet line describing an installed tile
::
++  format-tile-line
  |=  t=ship-tile
  ^-  @t
  =/  flags=(list @t)
    ;:  weld
      `(list @t)`?:(=('utility' kind.t) ~['utility'] ~['app'])
      `(list @t)`?:(suspended.t ~['suspended'] ~)
      `(list @t)`?:(pending.t ~['needs permission approval'] ~)
    ==
  =/  ftxt=@t  (join-comma flags)
  =/  link=@t
    ?:  =('' href.t)  title.t
    (rap 3 '[' title.t '](' href.t ')' ~)
  =/  desc=@t
    ?:  =('' info.t)  ''
    (rap 3 ': ' info.t ~)
  (rap 3 '- ' link ' (' ftxt ')' desc ~)
::  +build-system-prompt: append the live Current Ship Snapshot to the
::  base system prompt so the helper answers accurately for THIS ship.
::
++  build-system-prompt
  |=  [base=@t ctx=ship-context]
  ^-  @t
  =/  ship-line=@t
    (rap 3 '- Ship: `' (scot %p our.ctx) '` (' (ship-class our.ctx) ', branding: ' brand.ctx ')' ~)
  =/  arm-line=@t
    =/  v=@t  ?:(=('' vendor.arm.ctx) 'none' vendor.arm.ctx)
    (rap 3 '- Armillary: mode `' mode.arm.ctx '`, vendor `' v '`, model `' model.arm.ctx '`, balance `' balance-text.arm.ctx '`' ~)
  =/  win-line=@t
    (rap 3 '- Software Update Window: ' update-window.ctx ~)
  =/  grp-line=@t
    =/  g=@t  ?:(?=(~ groups.ctx) 'none' (join-comma groups.ctx))
    (rap 3 '- Usergroups: ' g ~)
  =/  pend-line=@t
    =/  p=@t  ?:(?=(~ pending-apps.ctx) 'none' (join-comma pending-apps.ctx))
    (rap 3 '- Apps waiting for permission approval: ' p ~)
  =/  desk-lines=(list @t)
    ?~  desks.ctx  ~['- Installed desks: none']
    :-  '- Installed desks:'
    %+  turn  desks.ctx
    |=  [name=@t share=@t]
    (rap 3 '  - `' name '` (' share ')' ~)
  =/  tile-lines=(list @t)
    ?~  tiles.ctx  ~['- Apps and utilities: none']
    :-  '### Installed apps and utilities on this ship'
    (turn tiles.ctx format-tile-line)
  =/  snap=(list @t)
    ;:  weld
      ^-  (list @t)
      :~  ''
          '## Current Ship Snapshot'
          ''
          ship-line
          arm-line
          win-line
          grp-line
          pend-line
      ==
      desk-lines
      `(list @t)`~['']
      tile-lines
    ==
  (rap 3 base `@t`10 (join-lines snap) ~)
::  +parse-history: extract up to 8 valid prior turns from request JSON
::
++  parse-history
  |=  j=json
  ^-  (list chat-turn)
  =/  raw=(list json)  (ga j 'history')
  =/  clean=(list chat-turn)
    %+  murn  raw
    |=  item=json
    ^-  (unit chat-turn)
    =/  role=@t  (gs item 'role')
    =/  content=@t  (gs item 'content')
    ?.  &(|(=('user' role) =('assistant' role)) !=('' content))  ~
    ::  cap each history turn to 2000 bytes to keep prompt size bounded
    =/  capped=@t
      ?:  (lte (met 3 content) 2.000)  content
      (end [3 2.000] content)
    `[role capped]
  =/  len=@ud  (lent clean)
  ?:  (lte len 8)  clean
  (slag (sub len 8) clean)
::  +build-chat-body: OpenAI-compatible /chat/completions request body.
::  Always sets stream=false because Armillary's proxy rejects streaming.
::
++  build-chat-body
  |=  [model=@t system=@t history=(list chat-turn) prompt=@t]
  ^-  json
  =/  capped-prompt=@t
    ?:  (lte (met 3 prompt) 2.000)  prompt
    (end [3 2.000] prompt)
  =/  msg
    |=  [r=@t c=@t]
    ^-  json
    (pairs:enjs:format ~[['role' s+r] ['content' s+c]])
  =/  msgs=(list json)
    ;:  weld
      ~[(msg 'system' system)]
      (turn history |=(t=chat-turn (msg role.t content.t)))
      ~[(msg 'user' capped-prompt)]
    ==
  %-  pairs:enjs:format
  :~  ['model' s+model]
      ['messages' a+msgs]
      ['max_tokens' (numb:enjs:format 1.024)]
      ['temperature' n+'0.3']
      ['stream' b+|]
  ==
::  +content-text: extract text from OpenAI message.content (string or
::  list of {type:"text", text:"..."} blocks).
::
++  content-text
  |=  c=json
  ^-  @t
  ?:  ?=([%s *] c)  p.c
  ?.  ?=([%a *] c)  ''
  =/  parts=(list @t)
    %+  murn  p.c
    |=  el=json
    ^-  (unit @t)
    =/  t=@t  (gs el 'text')
    ?:(=('' t) ~ `t)
  (join-lines parts)
::  +parse-chat-reply: parse OpenAI chat completion response body.
::  Returns %& [answer model] on success, or %| error-message on failure.
::
++  parse-chat-reply
  |=  raw=@t
  ^-  (each [answer=@t model=@t] @t)
  =/  parsed=(unit json)  (de:json:html raw)
  ?~  parsed  [%| 'invalid response from inference provider']
  =/  err-obj=json  (gj u.parsed 'error')
  =/  err-msg=@t
    ?:  ?=([%s *] err-obj)  p.err-obj
    (gs err-obj 'message')
  ?.  =('' err-msg)  [%| err-msg]
  =/  choices=(list json)  (ga u.parsed 'choices')
  ?~  choices  [%| 'provider returned no choices']
  =/  msg=json  (gj i.choices 'message')
  =/  text=@t  (content-text (gj msg 'content'))
  ?:  =('' text)  [%| 'provider returned an empty answer']
  [%& text (gs u.parsed 'model')]
--
