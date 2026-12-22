::  lib/shell/mcp-await: wait for a tool run to finish, and say what it said.
::
::  A tool that rejects its arguments finishes INSIDE the poke that starts
::  it, so its %done is written before a watcher armed afterwards is
::  listening. Nothing wakes that watcher again, so waiting first answers a
::  slow run and never answers a fast one — which is every "missing
::  required argument" in every tool, arriving as a timeout instead of a
::  sentence.
::
::  So: read the run, and only wait when it is genuinely unfinished.
::
::  It hands back the update itself rather than the state holding it. The
::  caller wants the json; taking the state would make it prove all over
::  again that the update is there, and that proof is exactly what a bind
::  does not carry.
::
/<  tools  /lib/tools.hoon
|%
::  +await-done: the finished run's update. Loops until the grub says
::  %done and carries one, or until it bangs: a handler that crashed
::  never writes %done, so its tang is the answer, as an error update.
::
++  await-done
  |=  [=road:tarball wire=path]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  |-
  ;<  =view:nexus  bind:m  (peek:io road ~)
  =/  st=tool-state:tools
    ?.  ?=([%file *] view)  *tool-state:tools
    =/  got  (mole |.(!<(tool-state:tools (need-vase:tarball sang.view))))
    ?~(got *tool-state:tools u.got)
  ::  each test stays a bare one on the face: that is what proves the
  ::  update is there by the time it is read
  ?:  =(%done step.st)
    ?^  update.st  (pure:m u.update.st)
    ;<  nw=news-or-wake:io  bind:m  (take-news-or-wake:io wire)
    $
  =/  bang=(unit tang)  ?.(?=([%file *] view) ~ bang.view)
  ?~  bang
    ;<  nw=news-or-wake:io  bind:m  (take-news-or-wake:io wire)
    $
  %-  pure:m
  %-  pairs:enjs:format
  :~  ['type' s+'error']
      ['message' s+(cat 3 'the tool crashed:\0a' (render-tang:build u.bang))]
  ==
::  +await-done-timed: like +await-done, but bounded by a deadline timer so a
::  hung third-party tool cannot pin an AI fiber indefinitely. Returns ~ on timeout.
::
++  await-done-timed
  |=  [=road:tarball watch=path span=@dr]
  =/  m  (fiber:fiber:nexus ,(unit json))
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  dead-wir=wire  bind:m  (nonce:io /mcp-deadline)
  ;<  ~  bind:m  (set-timer:io dead-wir (add now span))
  |-
  ;<  =view:nexus  bind:m  (peek:io road ~)
  =/  st=tool-state:tools
    ?.  ?=([%file *] view)  *tool-state:tools
    =/  got  (mole |.(!<(tool-state:tools (need-vase:tarball sang.view))))
    ?~(got *tool-state:tools u.got)
  ?:  =(%done step.st)
    ?^  update.st
      ;<  ~  bind:m  (cancel-timer:io dead-wir)
      (pure:m `u.update.st)
    ;<  nw=news-or-wake:io  bind:m  (take-news-or-wake-on:io watch dead-wir)
    ?:  ?=(%wake -.nw)  (pure:m ~)
    $
  =/  bang=(unit tang)  ?.(?=([%file *] view) ~ bang.view)
  ?~  bang
    ;<  nw=news-or-wake:io  bind:m  (take-news-or-wake-on:io watch dead-wir)
    ?:  ?=(%wake -.nw)  (pure:m ~)
    $
  ;<  ~  bind:m  (cancel-timer:io dead-wir)
  %-  pure:m
  :-  ~
  %-  pairs:enjs:format
  :~  ['type' s+'error']
      ['message' s+(cat 3 'the tool crashed:\0a' (render-tang:build u.bang))]
  ==
--
