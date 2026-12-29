/+  *test, nexus, migrations
::  +sweep-hist rebuilds a history whose tree is damaged instead of
::  crashing: a %7 ship's root fold history held a node with an atom
::  tail, and every load from %7 failed in +tap on it.
::
=>
|%
++  hon  hon-12:migrations
+$  hist  hist-12:migrations
++  entry
  |=  n=@ud
  ^-  [cass:clay entry-12:migrations]
  [[n (add ~2026.1.1 (mul n ~s1))] [[%firm [~ `@uvI`n]] ~]]
++  five  (gas:hon *hist (turn (gulf 1 5) entry))
++  tomb
  |=  n=@ud
  ^-  [cass:clay entry-12:migrations]
  [[n (add ~2026.1.1 (mul n ~s1))] [[%tomb ~] ~]]
::  a %7 hot file: every write but the last tombed
++  hot
  |=  n=@ud
  ^-  hist
  (gas:hon *hist (snoc (turn (gulf 1 (dec n)) tomb) (entry n)))
::  the same tree with the root's left child cut down to [n 0], a node
::  whose tail is an atom
++  damaged
  ^-  hist
  =/  raw=*  five
  ?>  ?=([* [* * *] *] raw)
  =/  bad=*  [-.raw [[-.+<.raw 0] +>.raw]]
  !<(hist [-:!>(*hist) bad])
--
|%
++  test-tap-crashes-on-the-damaged-tree
  (expect-fail |.((tap:hon damaged)))
::
++  test-sweep-hist-keeps-a-healthy-history
  %+  expect-eq
    !>((tap:hon five))
  !>((tap:hon (sweep-hist:migrations / five)))
::
++  test-sweep-hist-rebuilds-a-damaged-history
  =/  out=hist  (sweep-hist:migrations / damaged)
  =/  keys=(list @ud)  (turn (tap:hon out) |=([k=cass:clay *] ud.k))
  ;:  weld
    ::  the result walks
    (expect-eq !>(%.y) !>(?=(^ keys)))
    ::  the top version survives, and nothing is invented
    (expect-eq !>(5) !>((rear keys)))
    (expect-eq !>(%.y) !>((levy keys |=(k=@ud &((gte k 1) (lte k 5))))))
    ::  only what hung below the damaged node is lost
    (expect-eq !>(%.y) !>((gth (lent keys) 1)))
  ==
::
++  test-sweep-hist-drops-tombs-keeps-top
  =/  h=hist  (gas:hon *hist ~[(entry 1) (tomb 2) (entry 3) (tomb 4)])
  %+  expect-eq
    !>(`(list @ud)`~[1 3 4])
  !>((turn (tap:hon (sweep-hist:migrations / h)) |=([k=cass:clay *] ud.k)))
::
++  test-sweep-hist-a-hot-history
  ::  200.000 writes, all but the last tombed: one entry survives
  =/  out=hist  (sweep-hist:migrations /sys/behn (hot 200.000))
  %+  expect-eq
    !>(`(list @ud)`~[200.000])
  !>((turn (tap:hon out) |=([k=cass:clay *] ud.k)))
::
::  the %18 -> %19 re-key: a state whose jects sit under stale keys
::
::  a key that is not (sham ject), as %16 -> %17 left them
++  stale
  |=  n=@ud
  ^-  jobe:nexus
  `@uvI`(sham [%stale n])
++  noun-a  `nobe:nexus`(sham 'noun-a')
++  noun-b  `nobe:nexus`(sham 'noun-b')
++  leaf-a  ^-  ject:nexus  [%leaf noun-a [/ %txt] %.n ~]
++  leaf-b  ^-  ject:nexus  [%leaf noun-b [/ %txt] %.n ~]
++  mk-tree
  |=  [fil=(map @ta jobe:nexus) dir=(map @ta [jobe:nexus (unit weir:nexus)])]
  ^-  ject:nexus
  [%tree ~ %.n ~ fil dir]
++  hist-of
  |=  paces=(list pace:nexus)
  =|  n=@ud
  =|  h=hist:nexus
  |-  ^-  hist:nexus
  ?~  paces  h
  =.  n  +(n)
  %=  $
    paces  t.paces
    h      (put:hon:hist:nexus h [n (add ~2026.1.1 (mul n ~s1))] [i.paces ~])
  ==
++  silo-of
  |=  [nouns=(list [nobe:nexus @ud]) jects=(list [jobe:nexus @ud ject:nexus])]
  ^-  silo:nexus
  :-  (~(gas by *(map nobe:nexus [refs=@ud =noun])) (turn nouns |=([k=nobe:nexus r=@ud] [k [r k]])))
  (~(gas by *(map jobe:nexus [refs=@ud =ject:nexus])) (turn jects |=([k=jobe:nexus r=@ud j=ject:nexus] [k [r j]])))
++  state-of
  |=  [=born:nexus =silo:nexus =pool:nexus =remo:nexus owed=(qeu take:nexus)]
  ^-  state-18:migrations
  [%18 born *peak:nexus silo *subs:nexus pool *code:nexus *bins:nexus *vale:nexus remo *upki:nexus *last:nexus ~ owed |]
++  proc-of
  |=  =pend:fiber:nexus
  ^-  proc:fiber:nexus
  :+  |+~[leaf+"x"]
    (~(put to *(qeu take:fiber:nexus)) [~ `pend])
  *(qeu take:fiber:nexus)
::  no collisions: la, lb leaves under tree t1 under root; every kind of
::  holder names a stale key
++  stale-state
  ^-  state-18:migrations
  =/  sla=jobe:nexus  (stale 1)
  =/  slb=jobe:nexus  (stale 2)
  =/  st1=jobe:nexus  (stale 3)
  =/  sr=jobe:nexus   (stale 4)
  =/  silo=silo:nexus
    %+  silo-of  ~[[noun-a 1] [noun-b 1]]
    :~  [sla 2 leaf-a]
        [slb 2 leaf-b]
        [st1 3 (mk-tree (my ~[a+sla b+slb]) ~)]
        [sr 3 (mk-tree ~ (my ~[sub+[st1 ~]]))]
    ==
  =/  born=born:nexus
    :-  `[(hist-of ~[[%firm sr] [%temp sr]]) (my ~[a+(hist-of ~[[%firm sla]])])]
    ~
  =/  pool=pool:nexus
    :-  `[~ (my ~[p+(proc-of [%news /w *wave:nexus `[%ball *wave:nexus st1 | /]])])]
    ~
  =/  owed=(qeu take:nexus)
    (~(put to *(qeu take:nexus)) [[/ %x] ~ `[%peek /w [%file [1 ~2026.1.1] slb ~ /]]])
  =/  snaps=snaps:remo:nexus
    (my ~[[[`@uvJ`1 ~zod] [|+/ [(sy ~[sr st1]) ~] ~2026.1.2]]])
  (state-of born silo pool [*peeks:remo:nexus snaps] owed)
::  collisions: t1 and t2 differ only in the stale keys of their leaf,
::  and the leaves differ only in their keys
++  merge-state
  ^-  state-18:migrations
  =/  sla=jobe:nexus  (stale 1)
  =/  sla2=jobe:nexus  (stale 2)
  =/  st1=jobe:nexus  (stale 3)
  =/  st2=jobe:nexus  (stale 4)
  =/  sr=jobe:nexus   (stale 5)
  =/  silo=silo:nexus
    %+  silo-of  ~[[noun-a 2]]
    :~  [sla 1 leaf-a]
        [sla2 1 leaf-a]
        [st1 2 (mk-tree (my ~[a+sla]) ~)]
        [st2 2 (mk-tree (my ~[a+sla2]) ~)]
        [sr 1 (mk-tree ~ (my ~[x+[st1 ~] y+[st2 ~]]))]
    ==
  =/  born=born:nexus  [`[(hist-of ~[[%firm sr]]) ~] ~]
  =/  snaps=snaps:remo:nexus
    (my ~[[[`@uvJ`1 ~zod] [|+/ [(sy ~[st1 st2]) ~] ~2026.1.2]]])
  (state-of born silo *pool:nexus [*peeks:remo:nexus snaps] ~)
::  every lobe a state names, with how often
++  hists-of
  |=  b=born:nexus
  ^-  (list hist:nexus)
  =/  here=(list hist:nexus)
    ?~(fil.b ~ [fold.u.fil.b ~(val by file.u.fil.b)])
  =/  kids=(list born:nexus)  ~(val by dir.b)
  |-  ^-  (list hist:nexus)
  ?~  kids  here
  $(kids t.kids, here (weld here (hists-of i.kids)))
++  cite-lobes
  |=  c=cite:nexus
  ^-  (list jobe:nexus)
  ?.  ?=(?(%file %ball) -.c)  ~
  ~[lobe.c]
++  pend-lobes
  |=  in=(unit pend:fiber:nexus)
  ^-  (list jobe:nexus)
  ?~  in  ~
  ?:  ?=(%peek -.u.in)  (cite-lobes cite.u.in)
  ?.  ?=(%news -.u.in)  ~
  ?~(read.u.in ~ (cite-lobes u.read.u.in))
++  takes-lobes
  |=  q=(qeu take:fiber:nexus)
  ^-  (list jobe:nexus)
  (zing (turn ~(tap to q) |=(t=take:fiber:nexus (pend-lobes in.t))))
++  names
  |=  s=state-19:migrations
  ^-  (list jobe:nexus)
  =/  hists=(list hist:nexus)  (hists-of born.s)
  =/  paces=(list jobe:nexus)
    %-  zing
    %+  turn  hists
    |=  h=hist:nexus
    (turn (tap:hon:hist:nexus h) |=([* e=entry:hist:nexus] lobe.pace.e))
  =/  kids=(list jobe:nexus)
    %-  zing
    %+  turn  ~(val by jects.silo.s)
    |=  [* j=ject:nexus]
    (ject-kids:migrations j)
  =/  queued=(list jobe:nexus)
    (zing (turn ~(tap to owed.s) |=(t=take:nexus (pend-lobes in.t))))
  =/  pooled=(list jobe:nexus)
    ?~  fil.pool.s  ~
    %-  zing
    %+  turn  ~(val by proc.u.fil.pool.s)
    |=(p=proc:fiber:nexus (takes-lobes next.p))
  =/  snapped=(list jobe:nexus)
    (zing (turn ~(val by snaps.remo.s) |=([* r=lobes:nexus *] ~(tap in jects.r))))
  ;:(weld paces kids queued pooled snapped)
++  total-refs
  |=  s=silo:nexus
  ^-  @ud
  (roll ~(val by jects.s) |=([[r=@ud *] a=@ud] (add r a)))
++  hist-count
  |=  b=born:nexus
  ^-  @ud
  =/  here=@ud
    ?~  fil.b  0
    %+  add  (lent (tap:hon:hist:nexus fold.u.fil.b))
    (roll ~(val by file.u.fil.b) |=([h=hist:nexus a=@ud] (add a (lent (tap:hon:hist:nexus h)))))
  %-  add
  :-  here
  %+  roll  ~(val by dir.b)
  |=([c=born:nexus a=@ud] (add a (hist-count c)))

++  keyed
  |=  s=silo:nexus
  ^-  ?
  %+  levy  ~(tap by jects.s)
  |=  [k=jobe:nexus [* j=ject:nexus]]
  =(k `@uvI`(sham j))
++  resolves
  |=  s=state-19:migrations
  ^-  ?
  (levy (names s) |=(k=jobe:nexus (~(has by jects.silo.s) k)))
++  test-rekey-state-is-keyed-and-resolves
  =/  old=state-18:migrations  stale-state
  =/  out=state-19:migrations  (state-18-to-19:migrations stale-state)
  ;:  weld
    (expect-eq !>(%.n) !>((keyed silo.old)))
    (expect-eq !>(%.y) !>((keyed silo.out)))
    (expect-eq !>(%.y) !>((resolves out)))
    ::  nothing is merged or lost
    (expect-eq !>(4) !>(~(wyt by jects.silo.out)))
  ==
++  test-rekey-keeps-refcounts-and-history
  =/  old=state-18:migrations  stale-state
  =/  out=state-19:migrations  (state-18-to-19:migrations stale-state)
  ;:  weld
    (expect-eq !>((total-refs silo.old)) !>((total-refs silo.out)))
    (expect-eq !>(~(wyt by jects.silo.old)) !>(~(wyt by jects.silo.out)))
    (expect-eq !>((hist-count born.old)) !>((hist-count born.out)))
    (expect-eq !>(3) !>((hist-count born.out)))
    (expect-eq !>(nouns.silo.old) !>(nouns.silo.out))
    (expect-eq !>(1) !>(~(wyt by snaps.remo.out)))
    (expect-eq !>(~[2 2 3 3]) !>(`(list @ud)`(sort (turn ~(val by jects.silo.out) |=([r=@ud *] r)) lth)))
  ==
++  test-rekey-twice-changes-nothing
  =/  once=state-19:migrations  (state-18-to-19:migrations stale-state)
  =/  twice=state-19:migrations  (state-18-to-19:migrations [%18 +.once])
  (expect-eq !>(once) !>(twice))
++  test-rekey-merges-colliding-jects
  =/  out=state-19:migrations  (state-18-to-19:migrations merge-state)
  =/  la=jobe:nexus  `@uvI`(sham leaf-a)
  =/  tr=jobe:nexus  `@uvI`(sham (mk-tree (my ~[a+la]) ~))
  =/  root=jobe:nexus
    `@uvI`(sham (mk-tree ~ (my ~[x+[tr ~] y+[tr ~]])))
  ;:  weld
    (expect-eq !>(%.y) !>((keyed silo.out)))
    (expect-eq !>(%.y) !>((resolves out)))
    ::  five stored jects are three
    (expect-eq !>(3) !>(~(wyt by jects.silo.out)))
    ::  the leaf is held once, by the one tree
    (expect-eq !>(1) !>(refs:(~(got by jects.silo.out) la)))
    (expect-eq !>(1) !>(refs:(~(got by jects.silo.out) root)))
    (expect-eq !>(1) !>(refs:(~(got by nouns.silo.out) noun-a)))
    ::  the tree: held twice by root and once by the snap, which held both
    ::  of them and now holds one name
    (expect-eq !>(3) !>(refs:(~(got by jects.silo.out) tr)))
    (expect-eq !>(1) !>((hist-count born.out)))
  ==
++  test-rekey-merge-is-stable
  =/  once=state-19:migrations  (state-18-to-19:migrations merge-state)
  (expect-eq !>(once) !>((state-18-to-19:migrations [%18 +.once])))
::
::  a richer %18 state, built by one set of builders from either the stale
::  keys or the keys they must become, so the expected state is never read
::  off the migration. Nested born and pool, a non-empty weir, tagged
::  versions, two queued takes, a skip entry, a %peep, a staged peek.
::
++  rich-weir
  ^-  (unit weir:nexus)
  =/  w=weir:nexus  *weir:nexus
  :-  ~
  %=  w
    make  (~(put in make.w) [%& %& /a %b])
    peek  (~(put in peek.w) [%| 1 %| /x])
  ==
++  rich-leaf-b  ^-  ject:nexus  leaf-b
++  rich-tree
  |=  [a=jobe:nexus b=jobe:nexus]
  ^-  ject:nexus
  (mk-tree (my ~[a+a b+b]) ~)
++  rich-root
  |=  t=jobe:nexus
  ^-  ject:nexus
  (mk-tree ~ (my ~[sub+[t rich-weir]]))
::  every key of a state, stale or fresh: [a b t r]
::
+$  keys  [a=jobe:nexus b=jobe:nexus t=jobe:nexus r=jobe:nexus]
++  stale-keys  ^-  keys  [(stale 1) (stale 2) (stale 3) (stale 4)]
++  fresh-keys
  ^-  keys
  =/  a=jobe:nexus  `@uvI`(sham leaf-a)
  =/  b=jobe:nexus  `@uvI`(sham leaf-b)
  =/  t=jobe:nexus  `@uvI`(sham (rich-tree a b))
  [a b t `@uvI`(sham (rich-root t))]
++  tagged
  |=  paces=(list pace:nexus)
  =|  n=@ud
  =|  h=hist:nexus
  |-  ^-  hist:nexus
  ?~  paces  h
  =.  n  +(n)
  %=  $
    paces  t.paces
    h      (put:hon:hist:nexus h [n (add ~2026.1.1 (mul n ~s1))] [i.paces (sy ~['keep' (crip (scow %ud n))])])
  ==
++  rich-silo
  |=  k=keys
  ^-  silo:nexus
  %+  silo-of  ~[[noun-a 1] [noun-b 1]]
  :~  [a.k 2 leaf-a]
      [b.k 2 leaf-b]
      [t.k 3 (rich-tree a.k b.k)]
      [r.k 3 (rich-root t.k)]
  ==
++  rich-born
  |=  k=keys
  ^-  born:nexus
  =/  deep=born:nexus  [`[(tagged ~[[%firm a.k]]) ~] ~]
  =/  mid=born:nexus
    [`[(hist-of ~[[%firm b.k]]) (my ~[x+(tagged ~[[%temp t.k] [%firm a.k]])])] (my ~[e+deep])]
  :-  `[(tagged ~[[%firm r.k] [%temp r.k]]) (my ~[a+(hist-of ~[[%firm a.k]])])]
  (my ~[d+mid])
++  rich-takes
  |=  k=keys
  ^-  [next=(qeu take:fiber:nexus) skip=(qeu take:fiber:nexus)]
  =/  i1=take:fiber:nexus  [~ `[%peek /w [%file [1 ~2026.1.1] b.k ~ /]]]
  =/  i2=take:fiber:nexus
    [~ `[%peep /p %& ~[[[2 ~2026.1.2] a.k] [[3 ~2026.1.3] t.k]]]]
  =/  i3=take:fiber:nexus
    [~ `[%news /w *wave:nexus `[%ball *wave:nexus t.k | /]]]
  =/  i4=take:fiber:nexus  [~ `[%peek /v [%file [4 ~2026.1.4] a.k ~ /]]]
  :-  (~(put to (~(put to *(qeu take:fiber:nexus)) i1)) i2)
  (~(put to (~(put to *(qeu take:fiber:nexus)) i3)) i4)
++  rich-pool
  |=  k=keys
  ^-  pool:nexus
  =/  [n=(qeu take:fiber:nexus) s=(qeu take:fiber:nexus)]  (rich-takes k)
  =/  pr=proc:fiber:nexus  [|+~[leaf+"x"] n s]
  =/  low=pool:nexus  [`[~ (my ~[q+pr])] ~]
  :-  `[~ (my ~[p+pr])]
  (my ~[d+[`[~ (my ~[p+pr])] (my ~[e+low])]])
++  rich-peeks
  |=  k=keys
  ^-  peeks:remo:nexus
  %-  my
  :~  :-  [[/ %f] /w]
      [~zod |+/ | ~ `[[1 ~2026.1.1] [%firm a.k] [(sy ~[t.k b.k]) (sy ~[noun-a])]] `@uvJ`7]
  ==
++  rich-owed
  |=  k=keys
  ^-  (qeu take:nexus)
  =/  [n=(qeu take:fiber:nexus) *]  (rich-takes k)
  %-  ~(gas to *(qeu take:nexus))
  (turn ~(tap to n) |=(t=take:fiber:nexus [[/ %x] t]))
++  rich-state
  |=  k=keys
  ^-  state-18:migrations
  (state-of (rich-born k) (rich-silo k) (rich-pool k) [(rich-peeks k) *snaps:remo:nexus] (rich-owed k))
++  rich-out  ^-  state-19:migrations  (state-18-to-19:migrations (rich-state stale-keys))
++  rich-want  ^-  state-18:migrations  (rich-state fresh-keys)
++  test-rich-fixture-is-stale
  (expect-eq !>(%.n) !>((keyed (rich-silo stale-keys))))
++  test-rich-fixture-wants-fresh-keys
  (expect-eq !>(%.y) !>((keyed (rich-silo fresh-keys))))
++  test-rich-silo-exact
  =/  out=state-19:migrations  rich-out
  =/  want=state-18:migrations  rich-want
  ;:  weld
    (expect-eq !>(jects.silo.want) !>(jects.silo.out))
    (expect-eq !>(nouns.silo.want) !>(nouns.silo.out))
  ==
++  test-rich-weir-survives
  =/  out=state-19:migrations  rich-out
  =/  want=state-18:migrations  rich-want
  =/  r=jobe:nexus  r:fresh-keys
  =/  j=ject:nexus  ject:(~(got by jects.silo.out) r)
  ?>  ?=(%tree -.j)
  (expect-eq !>(`(map @ta [jobe:nexus (unit weir:nexus)])`(my ~[sub+[t:fresh-keys rich-weir]])) !>(dir.tree.j))
++  test-rich-born-exact
  =/  out=state-19:migrations  rich-out
  =/  want=state-18:migrations  rich-want
  ;:  weld
    (expect-eq !>(born.want) !>(born.out))
    ::  the tags, the nested directories and the nested files
    (expect-eq !>(2) !>((lent (tap:hon:hist:nexus fold:(need fil.born.out)))))
    (expect-eq !>(~[(sy ~['keep' '1']) (sy ~['keep' '2'])]) !>((turn (tap:hon:hist:nexus fold:(need fil.born.out)) |=([* e=entry:hist:nexus] tags.e))))
    (expect-eq !>(7) !>((hist-count born.out)))
  ==
++  test-rich-pool-exact
  =/  out=state-19:migrations  rich-out
  =/  want=state-18:migrations  rich-want
  (expect-eq !>(pool.want) !>(pool.out))
++  test-rich-queues-exact
  =/  out=state-19:migrations  rich-out
  =/  want=state-18:migrations  rich-want
  =/  [n=(qeu take:fiber:nexus) s=(qeu take:fiber:nexus)]  (rich-takes fresh-keys)
  =/  po=pool:nexus  pool.out
  =/  p=proc:fiber:nexus  (~(got by proc:(need fil.po)) %p)
  ;:  weld
    (expect-eq !>(~(tap to n)) !>(~(tap to next.p)))
    (expect-eq !>(~(tap to s)) !>(~(tap to skip.p)))
    (expect-eq !>(2) !>(~(wyt in (sy ~(tap to next.p)))))
  ==
++  test-rich-owed-exact
  =/  out=state-19:migrations  rich-out
  =/  want=state-18:migrations  rich-want
  (expect-eq !>(owed.want) !>(owed.out))
++  test-rich-peeks-exact
  =/  out=state-19:migrations  rich-out
  =/  want=state-18:migrations  rich-want
  (expect-eq !>(peeks.remo.want) !>(peeks.remo.out))
++  test-rich-twice-changes-nothing
  =/  out=state-19:migrations  rich-out
  =/  want=state-18:migrations  rich-want
  (expect-eq !>(out) !>((state-18-to-19:migrations [%18 +.out])))
--
