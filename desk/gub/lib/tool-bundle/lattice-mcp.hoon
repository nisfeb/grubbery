::  lattice-mcp: shared helpers for the lattice knowledge-store MCP tools
::  (lib/mcp/lattice-*.hoon). The tools run inside the mcp nexus's fibers, so
::  every road here is ABSOLUTE (/apps/lattice.lattice_app/...) and writes poke
::  the lattice writer directly: in-ship, no HTTP hop, no session cookie,
::  nothing to go stale. Reads mirror the nexus's own vault walk. JSON shapes
::  are compact mirrors of the know-* HTTP responses.
/<  lk  /lib/lattice-know.hoon
|%
::  +base: where the lattice instance lives.
::
::    This moves with the release that makes lattice a stock desk, and it has to
::    move in the SAME release: once lattice's code leaves the ball, the old
::    instance at /apps/lattice.lattice_app keeps its data but loses its marks,
::    so every typed grub there reads as a boom. +walk skips booms, which means
::    pointing at the old path after the move reports an EMPTY vault rather than
::    an error - memory that answers "nothing remembered", forever, quietly.
::
::    Between the release landing and the user granting the new instance's
::    roads, this path has no data yet and the tools report an empty vault for
::    the same reason. That window is the upgrade prompt's length and is
::    accepted; the permanent version of it is not.
::
::    The shell itself moved, from /apps/shell.shell to /apps/shell, and this
::    follows it for the same reason.
++  base
  `path`/apps/shell/desks/'lattice.desk'/desk/data/'lattice.lattice_app'
::  +read-vault: every live knowledge entry, keyed by its path-like key.
::
++  read-vault
  =/  m  (fiber:fiber:nexus ,(map path know-entry:lk))
  ^-  form:m
  ;<  seen=view:nexus  bind:m  (peek:io [%& %| (weld base /know/vault)] ~)
  ?.  ?=([%ball *] seen)  (pure:m ~)
  (pure:m (walk ~ ball.seen))
::  +read-cache: lattice's term cache (+term-cache:lk), ~ when it is absent
::  (an older lattice) or unreadable. Soft, and optional: search checks each
::  row and tokenizes whatever the cache does not cover.
::
++  read-cache
  =/  m  (fiber:fiber:nexus ,term-cache:lk)
  ^-  form:m
  ;<  v=(unit view:nexus)  bind:m  (peek-soft:io [%& %& (weld base /know) %terms] ~)
  ?.  ?=([~ %file *] v)  (pure:m ~)
  ::  the noun, clammed: the cache is big enough to be stored jammed, and
  ::  a vase of a jammed grub needs lattice's mark, which this nexus lacks
  (pure:m (fall (mole |.(;;(term-cache:lk (sang-noun:tarball sang.u.v)))) ~))
::  +walk: collect entry leaves under each key-directory (booms skipped).
::
++  walk
  |=  [at=path b=ball:tarball]
  ^-  (map path know-entry:lk)
  =/  acc=(map path know-entry:lk)
    ?~  fil.b  ~
    =/  got  (~(get by contents.u.fil.b) entry-leaf:lk)
    ?~  got  ~
    ?:  (is-boom:tarball sang.u.got)  ~
    =/  res  (mule |.(!<(know-entry:lk (need-vase:tarball sang.u.got))))
    ?:  ?=(%| -.res)  ~
    (my [at p.res] ~)
  =/  kids=(list [seg=@ta kid=ball:tarball])  ~(tap by dir.b)
  |-
  ?~  kids  acc
  =.  acc  (~(uni by acc) (walk (snoc at seg.i.kids) kid.i.kids))
  $(kids t.kids)
::  +poke-writer: one serialized mutation through lattice's action writer,
::  the same path every other lattice client takes, so index maintenance and
::  the change beacon fire identically.
::
++  poke-writer
  |=  act=know-action:lk
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  (poke:io [%& %& base %'main.sig'] [[/lattice %know-action] act])
::  +parse-key: 'user/ai-models' -> /user/ai-models. Rejects the empty key.
::
++  parse-key
  |=  k=@t
  ^-  (unit path)
  =/  t=tape  (trip k)
  =/  full=tape  ?:(?=([%'/' *] t) t ['/' t])
  =/  res  (mule |.((stab (crip full))))
  ?:(?=(%& -.res) ?~(p.res ~ `p.res) ~)
::  +arg: one required string argument out of a tool's args. ~ when it is
::  absent or not a string. The mule guard is what turns a wrong-typed
::  argument into a tool %error instead of a crashed fiber, so every tool
::  draws it from here rather than carrying its own copy of the prologue.
::
++  arg
  |=  [args=(map @t json) pax=path]
  ^-  (unit @t)
  =/  res=(each @t tang)
    %-  mule  |.
    (~(dog jo:json-utils [%o args]) pax so:dejs:format)
  ?:(?=(%| -.res) ~ `p.res)
::  +num / +flag: an optional number or boolean argument, else a default.
::  A string where a number belongs reads as the default, not an error.
::
++  num
  |=  [args=(map @t json) pax=path def=@ud]
  ^-  @ud
  =/  res  (mule |.((~(dog jo:json-utils [%o args]) pax ni:dejs:format)))
  ?:(?=(%& -.res) p.res def)
++  flag
  |=  [args=(map @t json) pax=path]
  ^-  ?
  =/  res  (mule |.((~(dog jo:json-utils [%o args]) pax bo:dejs:format)))
  ?:(?=(%& -.res) p.res |)
::  +opt: an optional string argument, '' when absent.
::
++  opt
  |=  [args=(map @t json) pax=path]
  ^-  @t
  (fall (arg args pax) '')
::  +entry-road: where one live entry's grub sits.
::
++  entry-road
  |=  kp=path
  ^-  road:tarball
  [%& %& (weld base (weld /know/vault kp)) entry-leaf:lk]
::  +backlinks: the keys whose bodies link to kp.
::
++  backlinks
  |=  [es=(map path know-entry:lk) kp=path]
  ^-  (list path)
  %+  sort
    %+  murn  ~(tap by es)
    |=  [k=path e=know-entry:lk]
    ?.((lien (links:lk body.e) |=(t=path =(t kp))) ~ `k)
  aor
::  +full-json: one entry as an agent reads it. The body without its front
::  matter; provenance, age, links and backlinks as fields; and where it was
::  superseded, the key that replaced it.
::
++  full-json
  |=  [es=(map path know-entry:lk) kp=path e=know-entry:lk now=@da]
  ^-  json
  =/  f  (front:lk body.e)
  =/  mg  |=(k=@t ^-(json =/(v (meta-get:lk meta.f k) ?~(v ~ s+u.v))))
  =/  c=@da  (checked:lk e)
  =/  sup=(unit @t)  (superseded:lk e)
  %-  pairs:enjs:format
  :~  ['key' s+(spat kp)]
      ['body' s+rest.f]
      ['updated' s+(scot %da updated.e)]
      (tags-json tags.e)
      ['created' (mg 'created')]
      ['author' (mg 'author')]
      ['source' (mg 'source')]
      ['verified' (mg 'verified')]
      ['verified_by' (mg 'verified-by')]
      ['checked_days_ago' (numb:enjs:format ?:((gth now c) (div (sub now c) ~d1) 0))]
      ['superseded_by' ?~(sup ~ s+u.sup)]
      :-  'links'
      :-  %a
      %+  turn  (links:lk body.e)
      |=(t=path (pairs:enjs:format ~[['key' s+(spat t)] ['exists' b+(~(has by es) t)]]))
      ['backlinks' a+(turn (backlinks es kp) |=(k=path s+(spat k)))]
  ==
::  +low: case-fold a cord for substring matching.
::
++  low  |=(t=@t (crip (cass (trip t))))
::  +has-sub: case-insensitive substring test.
::
++  has-sub
  |=  [needle=@t hay=@t]
  ^-  ?
  ?~((find (cass (trip needle)) (cass (trip hay))) | &)
::  ── JSON renderers ──
::
++  tags-json
  |=  tags=(set @t)
  ^-  [@t json]
  ['tags' %a (turn ~(tap in tags) |=(t=@t s+t))]
++  list-json
  |=  es=(map path know-entry:lk)
  ^-  json
  %-  pairs:enjs:format
  :~  ['count' (numb:enjs:format ~(wyt by es))]
      :-  'keys'
      :-  %a
      %+  turn  ~(tap by es)
      |=  [kp=path e=know-entry:lk]
      %-  pairs:enjs:format
      :~  ['key' s+(spat kp)]
          ['updated' s+(scot %da updated.e)]
          ['bytes' (numb:enjs:format (met 3 body.e))]
          (tags-json tags.e)
      ==
  ==
++  entry-json
  |=  [kp=path e=know-entry:lk]
  ^-  json
  %-  pairs:enjs:format
  :~  ['key' s+(spat kp)]
      ['body' s+body.e]
      ['updated' s+(scot %da updated.e)]
      (tags-json tags.e)
  ==
::  ── Wiki Document (/page) helpers ──
::
++  page-env-pre
  "|=  [cmd=(unit @t) dat=(unit *) now=@da deps=(list [path *])]  ^-  result  ("
::
++  hex-dig
  |=  n=@ud
  ^-  @tD
  ?:((lth n 10) (add '0' n) (add 'a' (sub n 10)))
::
++  de-hex
  |=  c=@tD
  ^-  (unit @ud)
  ?:  &((gte c '0') (lte c '9'))  `(sub c '0')
  ?:  &((gte c 'a') (lte c 'f'))  `(add 10 (sub c 'a'))
  ?:  &((gte c 'A') (lte c 'F'))  `(add 10 (sub c 'A'))
  ~
::  +esc-page: escape a document body identically to Lattice's +wrap-content
::
++  esc-page
  |=  body=@t
  ^-  @t
  =/  src=tape  (trip body)
  =|  out=tape
  |-
  ?~  src  (crip (flop out))
  =/  c=@tD  i.src
  ?:  =('\\' c)  $(src t.src, out ['\\' '\\' out])
  ?:  =('\'' c)  $(src t.src, out ['\'' '\\' out])
  ?:  |((lth c 32) =(127 c))
    $(src t.src, out [(hex-dig (mod c 16)) (hex-dig (div c 16)) '\\' out])
  $(src t.src, out [c out])
::  +wrap-page: wrap prose into Lattice's content-page Hoon shell
::
++  wrap-page
  |=  [builder=@tas body=@t]
  ^-  @t
  (rap 3 ~[(crip page-env-pre) builder ' \'' (esc-page body) '\')'])
::  +unesc-page: inverse of +esc-page
::
++  unesc-page
  |=  ec=tape
  ^-  (unit @t)
  =|  acc=(list @t)
  |-  ^-  (unit @t)
  =/  k=(unit @ud)  (find "\\" ec)
  ?~  k
    ?:  ?=(^ (find "'" ec))  ~
    `(rap 3 (flop [(crip ec) acc]))
  =/  chunk=tape  (scag u.k ec)
  ?:  ?=(^ (find "'" chunk))  ~
  =/  run=@t  (crip chunk)
  =/  es=tape  (slag +(u.k) ec)
  ?~  es  ~
  ?:  =('\\' i.es)  $(ec t.es, acc ['\\' run acc])
  ?:  =('\'' i.es)  $(ec t.es, acc ['\'' run acc])
  ?~  t.es  ~
  =/  h1=(unit @ud)  (de-hex i.es)
  =/  h2=(unit @ud)  (de-hex i.t.es)
  ?~  h1  ~
  ?~  h2  ~
  $(ec t.t.es, acc [(add (mul 16 u.h1) u.h2) run acc])
::  +unwrap-page: decode a Lattice content-page source into [builder body]
::
++  unwrap-page
  |=  src=@t
  ^-  (unit [builder=@tas body=@t])
  =/  s=tape  (trip src)
  =/  pre=tape  page-env-pre
  =/  plen=@ud  (lent pre)
  ?.  &((gte (lent s) plen) =(pre (scag plen s)))  ~
  =/  aft=tape  (slag plen s)
  =/  sp=(unit @ud)  (find " '" aft)
  ?~  sp  ~
  =/  builder=tape  (scag u.sp aft)
  =/  rest=tape  (slag (add u.sp 2) aft)
  =/  ls=@ud  (lent rest)
  ?.  (gte ls 2)  ~
  ?.  =("')" (slag (sub ls 2) rest))  ~
  =/  mid=tape  (scag (sub ls 2) rest)
  =/  dec=(unit @t)  (unesc-page mid)
  ?~  dec  ~
  `[`@tas`(crip builder) u.dec]
::  +walk-pages: list every wiki page path under /page (entries with a `code` grub)
::
++  walk-pages
  |=  [at=path b=ball:tarball]
  ^-  (list [pax=path bytes=@ud])
  =/  here=(list [pax=path bytes=@ud])
    ?~  fil.b  ~
    =/  got  (~(get by contents.u.fil.b) %code)
    ?~  got  ~
    ?:  (is-boom:tarball sang.u.got)  ~
    =/  txt=(unit @t)  (mole |.(;;(@t (sang-noun:tarball sang.u.got))))
    ?~  txt  ~
    ?:  =(~ at)  ~
    ~[[at (met 3 u.txt)]]
  =/  kids=(list [seg=@ta kid=ball:tarball])  ~(tap by dir.b)
  |-
  ?~  kids  here
  =.  here  (weld here (walk-pages (snoc at seg.i.kids) kid.i.kids))
  $(kids t.kids)
::  +read-page-head: read one Lattice wiki page's revision and raw source
::
++  read-page-head
  |=  rel=path
  =/  m  (fiber:fiber:nexus ,(unit [rev=@ud src=@t]))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m
    (peek-soft:io [%& %& (weld base (weld /page rel)) %code] ~)
  ?.  ?=([~ %file *] vw)  (pure:m ~)
  ?:  (is-boom:tarball sang.u.vw)  (pure:m ~)
  =/  txt=(unit @t)  (mole |.(;;(@t (sang-noun:tarball sang.u.vw))))
  ?~  txt  (pure:m ~)
  (pure:m `[ud.cass.u.vw u.txt])
::  +poke-eval: send a %eval-action to Lattice's writer (main.sig) softly
::
++  poke-eval
  |=  act=*
  =/  m  (fiber:fiber:nexus ,(unit tang))
  ^-  form:m
  (poke-soft:io [%& %& base %'main.sig'] [[/lattice %eval-action] act])
--
